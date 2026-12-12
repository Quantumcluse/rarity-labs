"""Curated knowledge pools (animals, food, objects, ...) built with the shared validation framework.

A pool lives in pipeline/pools/<id>/:
  pool.toml        display metadata and pool-specific overrides of generator.toml
  properties.csv   the clue vocabulary: id, family, label, short, yes/no phrases, definition
  entities.psv     one curated record per entity: id|name|enwiki article|aliases|tags
                   tags: present = true, "?tag" = uncertain (VOID for that clue), absent = false
  decoys.csv       wrong-category answers that cost time (optional)
  policy.csv       answers that are not in the pool but are never penalised (optional)
  familiarity.csv  fetched public familiarity signals (committed snapshot, see fetch_familiarity)

Nothing in build_pool touches the network. The countries pool keeps its own richer pipeline
(build.py) but shares the generator, simulation, scoring and resolver code with every pool.
"""

from __future__ import annotations

import copy
import csv
import hashlib
import json
import re
import statistics
import time
import tomllib
import urllib.parse
from collections import Counter
from dataclasses import dataclass, field

from . import resolver_ref, scoring_ref
from .conditions import Reagent
from .generator import assign_difficulty, generate, select
from .kb import Entity, Fact
from .normalize import damerau_levenshtein, fuzzy_budget, normalize
from .paths import CONFIG, CONTENT, DOCS, FIXTURES, PIPELINE
from .rarity import RARE_PLUS, percentiles, tier_for

POOLS_DIR = PIPELINE / "pools"
SCHEMA = 2


class PoolError(RuntimeError):
    pass


@dataclass
class PoolDef:
    id: str
    meta: dict
    overrides: dict
    properties: list[dict]
    rows: list[dict]
    decoys: list[dict] = field(default_factory=list)
    policy: list[dict] = field(default_factory=list)


def pool_ids() -> list[str]:
    return sorted(p.name for p in POOLS_DIR.iterdir() if (p / "pool.toml").exists())


def _csv(path) -> list[dict]:
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def load_pool(pid: str) -> PoolDef:
    d = POOLS_DIR / pid
    with open(d / "pool.toml", "rb") as f:
        toml = tomllib.load(f)
    props = _csv(d / "properties.csv")
    for p in props:
        if None in p or any(v is None for v in p.values()):
            raise PoolError(f"{pid} properties.csv: malformed row for '{p.get('id')}' (quote fields that contain commas)")
    prop_ids = {p["id"] for p in props}
    rows = []
    seen = set()
    for n, line in enumerate((d / "entities.psv").read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip() or line.startswith("#"):
            continue
        parts = line.split("|")
        if len(parts) != 5:
            raise PoolError(f"{pid} entities.psv line {n}: expected 5 fields, got {len(parts)}")
        eid, name, article, aliases, tags = (p.strip() for p in parts)
        if eid in seen:
            raise PoolError(f"{pid}: duplicate entity id '{eid}'")
        seen.add(eid)
        true, unknown = set(), set()
        for t in tags.split():
            (unknown if t.startswith("?") else true).add(t.lstrip("?"))
        bad = (true | unknown) - prop_ids
        if bad:
            raise PoolError(f"{pid}: entity '{eid}' uses undefined tags {sorted(bad)}")
        if true & unknown:
            raise PoolError(f"{pid}: entity '{eid}' marks {sorted(true & unknown)} both true and uncertain")
        rows.append(
            {
                "id": eid,
                "name": name,
                "article": article,
                "aliases": [a.strip() for a in aliases.split(";") if a.strip()],
                "true": true,
                "unknown": unknown,
            }
        )
    meta = toml["pool"]
    overrides = {k: v for k, v in toml.items() if k != "pool"}
    return PoolDef(pid, meta, overrides, props, rows, _csv(d / "decoys.csv"), _csv(d / "policy.csv"))


def pool_config(pool: PoolDef) -> dict:
    with open(CONFIG, "rb") as f:
        cfg = tomllib.load(f)
    cfg = copy.deepcopy(cfg)
    cfg["selection"].pop("approved", None)
    cfg["selection"].pop("difficulty_scale", None)  # approval lists belong to the countries pool
    for section, values in pool.overrides.items():
        cfg.setdefault(section, {}).update(values)
    return cfg


# --------------------------------------------------------------------------- derived facts

def _letters(s: str) -> str:
    return re.sub(r"[^a-z]", "", normalize(s))


def hides_another(name: str, all_names: list[str]) -> bool:
    """True when the name contains another single-word pool name inside a longer word,
    e.g. eleph-ANT or mon-GOOSE. A whole word does not count (a sea otter does not hide an otter)."""
    words = set(normalize(name).split())
    compact = _letters(name)
    for other in all_names:
        o = normalize(other)
        if " " in o or len(o) < 3 or o == normalize(name) or o in words:
            continue
        if o in compact:
            return True
    return False


DERIVED = {
    # property id -> function(name, all pool names) -> bool. Derived facts are computed, never curated.
    "short": lambda name, names: len(_letters(name)) <= 4,
    "hidden": hides_another,
}


def reagents_for(pool: PoolDef) -> list[Reagent]:
    return [
        Reagent(p["id"], p["family"], p["label"], p["short"], "bool", p["id"], "==", True, detail=p["detail"],
                yes=p["yes"], no=p["no"])
        for p in pool.properties
    ]


def entities_for(pool: PoolDef) -> list[Entity]:
    out = []
    all_names = [r["name"] for r in pool.rows]
    for r in pool.rows:
        e = Entity(iso3=r["id"], name=r["name"], status="curated", qid="")
        for p in pool.properties:
            pid = p["id"]
            if pid in DERIVED:
                e.facts[pid] = Fact(DERIVED[pid](r["name"], all_names), "derived from the display name")
            elif pid in r["unknown"]:
                e.facts[pid] = Fact(None, f"pipeline/pools/{pool.id}/entities.psv", note="marked uncertain")
            else:
                e.facts[pid] = Fact(pid in r["true"], f"pipeline/pools/{pool.id}/entities.psv")
        e.article = r["article"]
        out.append(e)
    return out


# --------------------------------------------------------------------------- aliases and light NLP

_IRREGULAR_PLURAL = {"mouse": "mice", "goose": "geese", "ox": "oxen", "tooth": "teeth", "foot": "feet",
                     "child": "children", "person": "people", "leaf": "leaves", "knife": "knives", "loaf": "loaves"}


def plurals(word: str) -> set[str]:
    """English plural forms of the last word of a name (deterministic rules; the curated aliases
    cover anything irregular). Used so that 'tomatoes', 'cherries' or 'knives' resolve."""
    head, _, last = word.rpartition(" ")
    pre = head + " " if head else ""
    out = set()
    if last in _IRREGULAR_PLURAL:
        out.add(pre + _IRREGULAR_PLURAL[last])
    if re.search(r"[^aeiou]y$", last):
        out.add(pre + last[:-1] + "ies")
    elif re.search(r"(s|x|z|ch|sh)$", last):
        out.add(pre + last + "es")
    elif last.endswith("o"):
        out |= {pre + last + "s", pre + last + "es"}
    elif last.endswith("fe"):
        out |= {pre + last[:-2] + "ves", pre + last + "s"}
    elif last.endswith("f") and not last.endswith("ff"):
        out |= {pre + last[:-1] + "ves", pre + last + "s"}
    else:
        out.add(pre + last + "s")
    return out


def build_keys(pool: PoolDef) -> tuple[dict[str, list[str]], dict[str, list[str]], list[str]]:
    """Normalised lookup keys -> entity ids, per-entity keys, and notes on dropped keys."""
    per_entity: dict[str, set[str]] = {}
    display = {}
    for r in pool.rows:
        name = normalize(r["name"])
        display[name] = r["id"]
        ks = {name} | {normalize(a) for a in r["aliases"]}
        ks |= plurals(name)
        per_entity[r["id"]] = {k for k in ks if k}
    keys: dict[str, list[str]] = {}
    for eid, ks in per_entity.items():
        for k in ks:
            keys.setdefault(k, []).append(eid)
    notes = []
    # a display name always identifies its own entity
    for k, owner in display.items():
        if len(keys.get(k, [])) > 1:
            for eid in keys[k]:
                if eid != owner:
                    per_entity[eid].discard(k)
                    notes.append(f"'{k}' kept only for {owner} (display name)")
            keys[k] = [owner]
    keys = {k: sorted(v) for k, v in sorted(keys.items())}
    return keys, {e: sorted(v) for e, v in per_entity.items()}, notes


def validate_keys(pool: PoolDef, keys: dict[str, list[str]]) -> list[str]:
    errors = []
    pool_keys = [k.replace(" ", "") for k in keys]
    for kind, items in (("decoy", pool.decoys), ("policy", pool.policy)):
        for item in items:
            for raw in item["keys"].split(";"):
                k = normalize(raw)
                if not k:
                    continue
                if k in keys:
                    errors.append(f"{kind} key '{k}' collides with a pool answer {keys[k]}")
                if kind == "decoy":
                    c = k.replace(" ", "")
                    budget = fuzzy_budget(len(c))
                    for pk in pool_keys:
                        if abs(len(pk) - len(c)) <= budget and damerau_levenshtein(c, pk) <= budget:
                            errors.append(f"decoy key '{k}' is within typo distance of pool key '{pk}'")
    return errors


# --------------------------------------------------------------------------- familiarity (estimated)


def familiarity_info(pool: PoolDef, cfg: dict) -> tuple[dict[str, dict], dict]:
    """Estimated familiarity within the pool from two public signals:
    median daily English Wikipedia pageviews and the number of Wikipedia language editions
    (Wikidata sitelinks). Each is turned into a within-pool percentile and the two are averaged,
    then ranked again. A familiarity proxy, not observed player recall."""
    rows = {r["id"]: r for r in _csv(POOLS_DIR / pool.id / "familiarity.csv")}
    missing = [r["id"] for r in pool.rows if r["id"] not in rows or not rows[r["id"]]["median_daily_views"]]
    if missing:
        raise PoolError(f"{pool.id}: familiarity data missing for {missing}; run `python -m rarity_pipeline fetch-pool {pool.id}`")
    views = {i: float(rows[i]["median_daily_views"]) for i in rows if i in {r["id"] for r in pool.rows}}
    links = {i: float(rows[i]["sitelinks"] or 0) for i in views}
    pv, pl = percentiles(views), percentiles(links)
    combined = percentiles({i: (pv[i] + pl[i]) / 2 for i in views})
    info = {i: {"pct": combined[i], "tier": tier_for(combined[i], cfg["rarity"]), "views": views[i], "sitelinks": int(links[i])}
            for i in views}
    return info, rows


def fetch_familiarity(pid: str) -> None:
    """Network step for one pool: resolve each article (following redirects) to its canonical
    title and Wikidata item, count sitelinks, and fetch 12 months of pageviews."""
    import httpx

    from . import sources as S

    pool = load_pool(pid)
    client = httpx.Client(headers={"User-Agent": S.USER_AGENT}, timeout=60, follow_redirects=True)
    api = "https://en.wikipedia.org/w/api.php"
    titles = {r["id"]: r["article"] for r in pool.rows}
    canonical: dict[str, tuple[str, str]] = {}
    problems: list[str] = []
    items = list(titles.items())
    for i in range(0, len(items), 50):
        batch = items[i:i + 50]
        r = client.get(api, params={"action": "query", "format": "json", "redirects": 1, "prop": "pageprops",
                                    "ppprop": "wikibase_item|disambiguation", "titles": "|".join(t for _, t in batch)})
        r.raise_for_status()
        q = r.json()["query"]
        norm = {n["from"]: n["to"] for n in q.get("normalized", [])}
        redir = {n["from"]: n["to"] for n in q.get("redirects", [])}
        pages = {p["title"]: p for p in q["pages"].values()}
        for eid, t in batch:
            t2 = norm.get(t, t)
            t3 = redir.get(t2, t2)
            p = pages.get(t3, {})
            if "missing" in p or not p:
                problems.append(f"article '{t}' for '{eid}' does not exist")
                continue
            if "disambiguation" in p.get("pageprops", {}):
                problems.append(f"article '{t}' for '{eid}' is a disambiguation page")
                continue
            canonical[eid] = (t3, p.get("pageprops", {}).get("wikibase_item", ""))
        time.sleep(0.2)
    by_article: dict[str, list[str]] = {}
    for eid, (art, _) in canonical.items():
        by_article.setdefault(art, []).append(eid)
    problems += [f"entities {ids} all resolve to the article '{a}'" for a, ids in by_article.items() if len(ids) > 1]
    if problems:
        raise PoolError(f"{pid}: " + "; ".join(problems))
    qids = sorted({q for _, q in canonical.values() if q})
    sitelinks: dict[str, int] = {}
    for i in range(0, len(qids), 50):
        r = client.get("https://www.wikidata.org/w/api.php", params={"action": "wbgetentities", "format": "json",
                                                                       "ids": "|".join(qids[i:i + 50]), "props": "sitelinks"})
        r.raise_for_status()
        for q, ent in r.json()["entities"].items():
            sl = ent.get("sitelinks", {})
            # count Wikipedia language editions only (not Commons, Wikiquote, ...)
            sitelinks[q] = sum(1 for k in sl if k.endswith("wiki") and k not in ("commonswiki", "specieswiki", "metawiki",
                                                                                 "wikidatawiki", "mediawikiwiki", "sourceswiki"))
        time.sleep(0.2)
    out = []
    for r_ in pool.rows:
        title, qid = canonical[r_["id"]]
        url = S.PAGEVIEWS.format(title=urllib.parse.quote(title.replace(" ", "_"), safe=""), start=S.PAGEVIEW_START,
                                 end=S.PAGEVIEW_END)
        for attempt in range(5):
            resp = client.get(url)
            if resp.status_code == 429:
                time.sleep(2 ** attempt)
                continue
            break
        views = [it["views"] for it in resp.json().get("items", [])] if resp.status_code == 200 else []
        out.append({"id": r_["id"], "article": title, "qid": qid, "sitelinks": sitelinks.get(qid, 0),
                    "days": len(views), "median_daily_views": statistics.median(views) if views else ""})
        time.sleep(0.12)
    client.close()
    path = POOLS_DIR / pid / "familiarity.csv"
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(out)
    meta = {"pageviews": {"endpoint": S.PAGEVIEWS, "window": [S.PAGEVIEW_START, S.PAGEVIEW_END], "agent": "user"},
            "sitelinks": "https://www.wikidata.org/w/api.php?action=wbgetentities&props=sitelinks",
            "retrieved_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    (POOLS_DIR / pid / "familiarity.meta.json").write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"[fetch-pool] {pid}: {len(out)} entities, {sum(1 for o in out if not o['median_daily_views'])} without pageviews")


# --------------------------------------------------------------------------- build


def _canon(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def multi_sets(chosen) -> dict[str, set[str]]:
    return {c.key: {i for r in ("AB", "AC", "BC", "ABC") for i in c.regions[r]} for c in chosen}


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a | b else 0.0


def build_pool(pid: str, write: bool = True) -> dict:
    pool = load_pool(pid)
    cfg = pool_config(pool)
    entities = entities_for(pool)
    reagents = reagents_for(pool)
    keys, per_entity, key_notes = build_keys(pool)
    errors = validate_keys(pool, keys)
    if errors:
        raise PoolError(f"{pid}: alias validation failed:\n  " + "\n  ".join(errors))
    info, fam_rows = familiarity_info(pool, cfg)

    passed, rejected, reagent_report = generate(entities, info, cfg, reagents)
    chosen = select(passed, cfg)
    # pinned experiments ([selection] approved in pool.toml) set the difficulty scale for new ones
    assign_difficulty(chosen, len(cfg["selection"].get("approved", [])))
    result = {"pool": pool, "cfg": cfg, "entities": entities, "reagents": reagents, "info": info, "keys": keys,
              "per_entity": per_entity, "key_notes": key_notes, "passed": passed, "rejected": rejected,
              "reagent_report": reagent_report, "chosen": chosen}
    if write:
        pack = write_pool_pack(result)
        result["pack"] = pack
        write_pool_review(result)
    return result


def _with_article(kind: str) -> str:
    """'poisonous plant' -> 'a poisonous plant', as the game shows it: 'Foxglove is a poisonous plant'."""
    kind = kind.strip()
    if kind.split(" ", 1)[0].lower() in {"a", "an", "the"}:
        return kind
    return ("an " if kind[:1].lower() in "aeiou" else "a ") + kind


def _decoys(pool: PoolDef) -> list[dict]:
    return [{"label": d["label"], "kind": _with_article(d["kind"]), "keys": sorted({normalize(k) for k in d["keys"].split(";") if k.strip()})}
            for d in pool.decoys]


def _policy(pool: PoolDef) -> list[dict]:
    return [{"label": p["label"], "reason": p["reason"], "keys": sorted({normalize(k) for k in p["keys"].split(";") if k.strip()})}
            for p in pool.policy]


def write_pool_pack(res: dict) -> dict:
    pool, cfg, info = res["pool"], res["cfg"], res["info"]
    entities = sorted(res["entities"], key=lambda e: e.name.lower())
    order = [e.iso3 for e in entities]
    prefix = pool.meta["id_prefix"]
    challenges = []
    for n, c in enumerate(res["chosen"], start=1):
        challenges.append(
            {
                "id": f"{prefix}-{n:02d}",
                "key": c.key,
                "pool": pool.id,
                "collection": "core",
                "title": " · ".join(r.label for r in c.reagents),
                "difficulty": c.stats["difficulty"],
                "reagents": [r.as_json() for r in c.reagents],
                "cells": "".join("v" if c.cells[i] is None else str(c.cells[i]) for i in order),
                "voids": {i: c.voids[i] for i in sorted(c.voids)},
                "certifiedEmpty": c.certified_empty,
                "regionCounts": c.stats["region_counts"],
                "stats": {k: v for k, v in c.stats.items() if k != "region_counts" and not k.startswith("_")},
            }
        )
    pack = {
        "schema": SCHEMA,
        "packId": pool.id,
        "version": pool.meta.get("version", "1.0.0"),
        "pool": {
            "name": pool.meta["name"],
            "noun": pool.meta["noun"],
            "nounPlural": pool.meta["noun_plural"],
            "idPrefix": prefix,
            "accent": pool.meta.get("accent", ""),
            "size": len(entities),
            "definition": pool.meta["definition"],
        },
        "rarity": {
            "basis": ("Estimated familiarity within this pool: the average of two within-pool percentiles, median daily "
                      "English Wikipedia pageviews (1 Dec 2025 - 30 Nov 2026) and the number of Wikipedia language editions "
                      "(Wikidata sitelinks). A familiarity proxy, not a measure of player recall."),
            "thresholds": cfg["rarity"],
        },
        "scoring": cfg["scoring"],
        "entities": [
            {
                "id": e.iso3,
                "name": e.name,
                "keys": res["per_entity"][e.iso3],
                "pct": info[e.iso3]["pct"],
                "tier": info[e.iso3]["tier"],
                "views": info[e.iso3]["views"],
                "facts": {k: f.value for k, f in sorted(e.facts.items())},
            }
            for e in entities
        ],
        "decoys": _decoys(pool),
        "policy": _policy(pool),
        "challenges": challenges,
    }
    pack["hash"] = hashlib.sha256(_canon(pack).encode()).hexdigest()
    (CONTENT / f"{pool.id}.v1.json").write_text(json.dumps(pack, ensure_ascii=False, indent=1) + "\n", encoding="utf-8",
                                                newline="\n")
    return pack


def resolver_cases(pack: dict, pool: PoolDef) -> list[dict]:
    """Golden resolver expectations for the TypeScript engine, from the reference resolver.
    Every display name, every alias, one deterministic typo per entity, and the decoy/policy keys."""
    p = dict(pack)
    p["_index"] = resolver_ref.build_index(pack)
    inputs = []
    for e in pack["entities"]:
        inputs.append(e["name"])
        inputs += [k for k in e["keys"] if k != normalize(e["name"])][:3]
        c = normalize(e["name"]).replace(" ", "")
        if len(c) >= 6:  # swap two inner letters: a typical typing slip
            inputs.append(c[:2] + c[3] + c[2] + c[4:])
    for d in pack["decoys"] + pack["policy"]:
        inputs += d["keys"][:2]
    cases = []
    for text in inputs:
        ref = resolver_ref.resolve(text, p)
        if ref["kind"] == "unresolved_or_phonetic":
            continue
        case = {"input": text, "kind": ref["kind"]}
        for k in ("id", "ids", "label"):
            if k in ref:
                case[k] = ref[k]
        cases.append(case)
    return cases


# --------------------------------------------------------------------------- review document


def write_pool_review(res: dict) -> None:
    pool, cfg, chosen, info = res["pool"], res["cfg"], res["chosen"], res["info"]
    pack = res["pack"]
    names = {e.iso3: e.name for e in res["entities"]}
    k, sel = cfg["constraints"], cfg["selection"]
    reasons = Counter()
    for c in res["rejected"]:
        for f_ in c.failures:
            reasons[re.sub(r"\d+(\.\d+)?%?", "N", f_.split(" (")[0])] += 1
    sets = multi_sets(chosen)
    overlaps = [(jaccard(sets[a.key], sets[b.key]), a.key, b.key) for i, a in enumerate(chosen) for b in chosen[i + 1:]]
    worst = max(overlaps, default=(0.0, "", ""))
    ids = {c.key: ch["id"] for c, ch in zip(chosen, pack["challenges"])}
    tiers = Counter(v["tier"] for v in info.values())
    unknown = sum(1 for e in res["entities"] for f_ in e.facts.values() if f_.value is None)
    lines = [
        f"# Challenge review: {pool.meta['name']} pool",
        "",
        f"Pack `{pool.id}.v1.json` · version {pack['version']} · sha256 `{pack['hash']}`",
        "",
        "Generated by `python -m rarity_pipeline build-pools`. Every count below comes from the curated data.",
        "",
        "## Outcome",
        "",
        f"- Entities: **{len(res['entities'])}** · clue properties: **{len(res['reagents'])}** "
        f"({sum(1 for r in res['reagent_report'] if r['usable'])} usable) · facts marked uncertain (VOID): {unknown}",
        f"- Candidate triples evaluated (three clues from three different families): **{len(res['passed']) + len(res['rejected'])}**",
        f"- Passed every validation check: **{len(res['passed'])}** "
        f"({sum(1 for c in res['passed'] if c.stats['region_counts']['ABC'] > 0)} with a non-empty centre)",
        f"- Shipped after the variety rules: **{len(chosen)}** (target {sel['target']}; the pool is activated in PLAY at 50 or more)",
        f"- Difficulty mix: " + ", ".join(f"{d} {sum(1 for c in chosen if c.stats['difficulty'] == d)}" for d in ("easy", "medium", "hard")),
        f"- Null-centre designs: {sum(1 for c in chosen if c.stats['region_counts']['ABC'] == 0)} (cap {int(sel['max_null_centre_share'] * 100)}%)",
        f"- Largest overlap of two- and three-circle answers between two shipped challenges: **{worst[0]:.2f}** "
        f"({ids.get(worst[1], '-')} / {ids.get(worst[2], '-')}; limit {sel.get('max_answer_overlap', 1.0):.2f})",
        "",
        "## Validation settings (shared framework, pool-specific values)",
        "",
        f"Centre {k['centre_min']}-{k['centre_max']} answers or certified empty · single regions {k['single_min']}-{k['single_max']} · "
        f"two-circle regions {k['double_min']}-{k['double_max']} · at least {k['total_min']} valid answers · at most {k['max_void']} VOID · "
        f"at most {k['max_empty_regions']} empty regions · evenness ≥ {k['evenness_min']} · at least {k['rare_plus_min']} Rare-or-rarer answers "
        f"over {k['rare_plus_regions_min']} regions · clue correlation ≤ {k['mutual_information_max']} bits · farming one overlap < {k['farm_ratio_max']:.0%} "
        f"of the best strategy · a clue is usable only if at most {k['reagent_void_max']} entities are VOID for it.",
        "",
        f"Variety: two shipped challenges share at most {sel['max_shared_reagents']} clue; a clue appears at most {sel['max_reagent_uses']} times; "
        f"a family at most {sel['max_family_uses']} times; high-value answer overlap ≤ {sel.get('max_answer_overlap', 1.0)}.",
        "",
        "## Estimated familiarity",
        "",
        pack["rarity"]["basis"],
        "",
        "Tiers: " + ", ".join(f"{t} {tiers.get(t, 0)}" for t in ("common", "uncommon", "rare", "exotic", "anomaly")) + ".",
        "",
        "## Rejection reasons (a candidate can fail several checks)",
        "",
        "| Check | Candidates failing |",
        "|---|---|",
    ]
    lines += [f"| {r} | {n} |" for r, n in reasons.most_common()]
    lines += ["", "## Clues", "", "| Clue | Family | True | VOID | Usable | Used in shipped challenges |", "|---|---|---|---|---|---|"]
    used = Counter(r.id for c in chosen for r in c.reagents)
    fam = {r.id: r.family for r in res["reagents"]}
    for r in res["reagent_report"]:
        lines.append(f"| {r['label']} | {fam[r['id']]} | {r['true']} | {len(r['void'])}{' (' + ', '.join(names[v] for v in r['void']) + ')' if r['void'] else ''} | "
                     f"{'yes' if r['usable'] else 'no'} | {used.get(r['id'], 0)} |")
    lines += ["", "## Shipped challenges", "",
              "| ID | Clues | Difficulty | A/B/C/AB/AC/BC/ABC | VOID | Certified empty | Evenness | Rare+ | Farm ratio reg/exp | Example centre answers |",
              "|---|---|---|---|---|---|---|---|---|---|"]
    for ch, c in zip(pack["challenges"], chosen):
        rc = c.stats["region_counts"]
        fr = c.stats["simulation"]["farm_ratio"]
        centre = ", ".join(names[i] for i in sorted(c.regions["ABC"], key=lambda i: -info[i]["pct"])[:3]) or "*empty (Null)*"
        lines.append(f"| {ch['id']} | {ch['title']} | {ch['difficulty']} | {'/'.join(str(rc[r]) for r in scoring_ref.REGIONS)} | "
                     f"{c.stats['void_count']} | {', '.join(c.certified_empty) or '-'} | {c.stats['evenness']} | {c.stats['rare_plus']} | "
                     f"{fr['regular']:.2f} / {fr['expert']:.2f} | {centre} |")
    lines += ["", "## Region membership", ""]
    for ch, c in zip(pack["challenges"], chosen):
        lines += [f"### {ch['id']}: {ch['title']}", ""]
        for r in scoring_ref.REGIONS:
            members = sorted(c.regions[r], key=lambda i: names[i])
            cell = ", ".join(f"{names[i]} ({info[i]['tier']})" for i in members) if members else (
                "*certified empty*" if r in c.certified_empty else "*empty*")
            lines.append(f"- **{r}** ({len(members)}): {cell}")
        if c.voids:
            lines.append(f"- VOID: " + "; ".join(f"{names[i]} ({why})" for i, why in sorted(c.voids.items())))
        lines.append("")
    lines += ["## Sources and uncertainty", "",
              f"- Facts: curated records in `pipeline/pools/{pool.id}/entities.psv` against the definitions in `properties.csv`.",
              "  Uncertain or definition-dependent facts are marked `?` and are VOID (never scored, never penalised) in any challenge that uses them.",
              "  Facts are reviewed general knowledge, not a published dataset; players can flag any call from the recap.",
              f"- Familiarity: `pipeline/pools/{pool.id}/familiarity.csv` (Wikimedia pageviews API and Wikidata sitelinks, CC0 / aggregate counts).",
              "- Alias notes: " + ("; ".join(res["key_notes"]) if res["key_notes"] else "none") + ".", ""]
    out = DOCS / "pools"
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{pool.id}.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


def build_all_pools(only: list[str] | None = None) -> dict[str, dict]:
    """Build every pool (or only the named ones; the resolver fixture keeps the other pools' cases)."""
    results = {}
    fx = FIXTURES / "pool_resolver_cases.json"
    cases = json.loads(fx.read_text(encoding="utf-8")) if only and fx.exists() else {}
    cases = {k: v for k, v in cases.items() if k in pool_ids()}
    for pid in (only or pool_ids()):
        res = build_pool(pid)
        results[pid] = res
        cases[pid] = resolver_cases(res["pack"], res["pool"])
        n = len(res["chosen"])
        print(f"[build-pools] {pid}: entities {len(res['entities'])} | candidates {len(res['passed']) + len(res['rejected'])} "
              f"| passed {len(res['passed'])} | shipped {n} | sha256 {res['pack']['hash'][:12]}")
    FIXTURES.mkdir(parents=True, exist_ok=True)
    cases = {k: cases[k] for k in sorted(cases)}
    (FIXTURES / "pool_resolver_cases.json").write_text(json.dumps(cases, ensure_ascii=False, indent=1) + "\n", encoding="utf-8",
                                                       newline="\n")
    return results
