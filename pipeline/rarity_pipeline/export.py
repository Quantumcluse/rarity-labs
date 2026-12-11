"""Write the content pack, the golden fixtures and the human-readable review documents."""

from __future__ import annotations

import csv
import hashlib
import json

from . import resolver_ref, scoring_ref
from .conditions import evaluate
from .normalize import damerau_levenshtein, normalize
from .paths import CONTENT, CURATED, DOCS, FIXTURES, SNAPSHOT

PACK_VERSION = "1.0.0"
REGION_NAMES = {
    "A": "A only", "B": "B only", "C": "C only",
    "AB": "A·B", "AC": "A·C", "BC": "B·C", "ABC": "A·B·C (centre)",
}


def _canon(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def _entity_json(e, info, keys) -> dict:
    f = e.facts
    return {
        "id": e.iso3,
        "name": e.name,
        "keys": keys,
        "pct": info[e.iso3]["pct"],
        "tier": info[e.iso3]["tier"],
        "views": e.median_daily_views,
        "facts": {
            "continent": f["continent"].value,
            "subregion": f["subregion"].value,
            "landlocked": f["landlocked"].value,
            "island": f["island"].value,
            "population": f["population"].value,
            "density": round(f["density"].value, 1),
            "medianAge": round(f["median_age"].value, 1),
            "growth": round(f["growth_rate"].value, 2),
            "capitals": f["capital_lats"].note,
            "capitalLats": f["capital_lats"].value,
            "drivesLeft": f["drives_left"].value,
            "eu": f["eu_member"].value,
            "nato": f["nato_member"].value,
            "commonwealth": f["commonwealth_member"].value,
            "euro": f["uses_euro"].value,
            "reliability": f["population"].reliability,
        },
    }


def write_pack(kb, info, idx, chosen, cfg) -> dict:
    entities = sorted(kb.entities, key=lambda e: e.name)
    order = [e.iso3 for e in entities]
    challenges = []
    for n, c in enumerate(chosen, start=1):
        cells = "".join("v" if c.cells[iso] is None else str(c.cells[iso]) for iso in order)
        challenges.append(
            {
                "id": f"EXP-{n:02d}",
                "key": c.key,
                "title": " · ".join(r.label for r in c.reagents),
                "difficulty": c.stats["difficulty"],
                "reagents": [r.as_json() for r in c.reagents],
                "cells": cells,
                "voids": {iso: c.voids[iso] for iso in sorted(c.voids)},
                "certifiedEmpty": c.certified_empty,
                "regionCounts": c.stats["region_counts"],
                "stats": {
                    k: v for k, v in c.stats.items() if k not in ("region_counts",)
                },
            }
        )
    manifest = json.loads((SNAPSHOT / "MANIFEST.json").read_text(encoding="utf-8"))
    pack = {
        "schema": 1,
        "packId": "countries",
        "version": PACK_VERSION,
        "pool": {
            "name": "Countries",
            "size": len(entities),
            "definition": "The 193 UN member states plus the two UN non-member observer states (Holy See, State of Palestine).",
        },
        "snapshotSha256": hashlib.sha256(_canon(manifest["snapshot_files"]).encode()).hexdigest(),
        "rarity": {
            "basis": "Estimated from the median daily English Wikipedia pageviews, 1 Dec 2025 - 30 Nov 2026, as a percentile within the pool. A familiarity proxy, not a measure of player recall.",
            "thresholds": cfg["rarity"],
        },
        "scoring": cfg["scoring"],
        "entities": [_entity_json(e, info, idx.per_entity[e.iso3]) for e in entities],
        "decoys": idx.decoys,
        "policy": idx.policy,
        "challenges": challenges,
    }
    pack["hash"] = hashlib.sha256(_canon(pack).encode()).hexdigest()
    (CONTENT / "countries.v1.json").write_text(json.dumps(pack, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return pack


# --------------------------------------------------------------------------- fixtures


def _scoring_cases(cfg) -> list[dict]:
    s = cfg["scoring"]
    P = lambda r, t: {"kind": "placed", "region": r, "tier": t}  # noqa: E731
    cases = [
        ("single circle full value then decay from the 4th", [P("A", "common")] * 5, ["A", "B"]),
        ("two-circle decay from the 5th (V1)", [P("AB", "common")] * 6, ["AB"]),
        ("centre never decays", [P("ABC", "rare")] * 4, ["ABC"]),
        ("rounding: uncommon single after decay 7.5 -> 8", [P("A", "uncommon")] * 4, ["A"]),
        ("multipliers", [P("A", "common"), P("B", "uncommon"), P("C", "rare"), P("AB", "exotic"), P("ABC", "anomaly")], []),
        ("full spectrum when every non-empty region is filled",
         [P("A", "common"), P("B", "common"), P("C", "common"), P("AB", "common"), P("ABC", "common")],
         ["A", "B", "C", "AB", "ABC"]),
        ("no full spectrum when a non-empty region is missing", [P("A", "common"), P("B", "common")], ["A", "B", "C"]),
        ("decoy costs time, never points", [{"kind": "decoy"}, {"kind": "decoy"}, P("A", "common")], ["A"]),
        ("free outcomes cost nothing",
         [{"kind": k} for k in ("outside", "void", "policy", "unresolved", "duplicate", "ambiguous")], ["A"]),
        ("null confirmed", [{"kind": "null", "region": "ABC", "verdict": "confirmed"}], ["A"]),
        ("null refuted", [P("A", "common"), {"kind": "null", "region": "AB", "verdict": "refuted"}], ["A", "AB"]),
        ("null inconclusive scores 0", [{"kind": "null", "region": "BC", "verdict": "inconclusive"}], ["A"]),
        ("ten commons spread over three single circles",
         [P(r, "common") for r in ["A", "B", "C"] * 3 + ["A"]], ["A", "B", "C"]),
        ("one rare centre answer", [P("ABC", "rare")], ["A", "B", "C", "ABC"]),
        ("v2 round 5: five C-only commons and a refuted centre claim",
         [P("C", "common")] * 5 + [{"kind": "null", "region": "ABC", "verdict": "refuted"}], ["C", "ABC"]),
    ]
    out = []
    for name, events, regions in cases:
        out.append({"name": name, "events": events, "scoringRegions": regions,
                    "expected": scoring_ref.score_round(events, regions, s)})
    return out


def _example_rounds(pack, chosen) -> list[dict]:
    """Scripted rounds on REAL shipped challenges, generated from data (never hand-counted)."""
    ents = {e["id"]: e for e in pack["entities"]}
    rounds = []
    for ch in pack["challenges"][:3]:
        order = [e["id"] for e in pack["entities"]]
        region_of = {}
        for iso, cell in zip(order, ch["cells"]):
            if cell == "v":
                region_of[iso] = "VOID"
            elif cell == "0":
                region_of[iso] = "OUTSIDE"
            else:
                region_of[iso] = scoring_ref.MASK_TO_REGION[int(cell)]
        inputs = []
        # one member of every non-empty region, typed by display name (lower case)
        for r in scoring_ref.REGIONS:
            members = sorted((i for i, reg in region_of.items() if reg == r), key=lambda i: ents[i]["name"])
            if members:
                inputs.append(ents[members[0]]["name"].lower())
        # a valid pool member outside every circle, and a VOID member if the challenge has one
        outside = sorted((i for i, reg in region_of.items() if reg == "OUTSIDE"), key=lambda i: ents[i]["name"])
        if outside:
            inputs.append(ents[outside[0]]["name"])
        voids = sorted(i for i, reg in region_of.items() if reg == "VOID")
        if voids:
            inputs.append(ents[voids[0]]["name"])
        inputs += ["texas", "kosovo", "wakanda", inputs[0].upper() + "."]
        null_region = ch["certifiedEmpty"][0] if ch["certifiedEmpty"] else "ABC"

        events, expected_inputs, seen = [], [], set()
        for text in inputs:
            res = resolver_ref.resolve(text, pack)
            exp = {"input": text, "kind": res["kind"]}
            if res["kind"] == "entity":
                iso = res["id"]
                exp["id"] = iso
                if iso in seen:
                    exp["outcome"] = "duplicate"
                    events.append({"kind": "duplicate"})
                else:
                    seen.add(iso)
                    reg = region_of[iso]
                    if reg == "VOID":
                        exp["outcome"] = "void"
                        events.append({"kind": "void"})
                    elif reg == "OUTSIDE":
                        exp["outcome"] = "outside"
                        events.append({"kind": "outside"})
                    else:
                        exp["outcome"] = "placed"
                        exp["region"] = reg
                        events.append({"kind": "placed", "region": reg, "tier": ents[iso]["tier"]})
            else:
                exp["outcome"] = {"decoy": "decoy", "policy": "policy"}.get(res["kind"], "unresolved")
                events.append({"kind": exp["outcome"]})
            expected_inputs.append(exp)
        regions = {r: [i for i, reg in region_of.items() if reg == r] for r in scoring_ref.REGIONS}
        verdict = scoring_ref.null_verdict(null_region, ch["certifiedEmpty"], regions)
        events.append({"kind": "null", "region": null_region, "verdict": verdict})
        scoring_regions = [r for r in scoring_ref.REGIONS if regions[r]]
        result = scoring_ref.score_round(events, scoring_regions, pack["scoring"])
        rounds.append(
            {"challenge": ch["id"], "inputs": expected_inputs, "nullClaim": {"region": null_region, "verdict": verdict},
             "expected": result}
        )
    return rounds


def write_fixtures(pack, kb, info, idx, chosen, cfg) -> None:
    norm_inputs = [
        "  The Gambia!", "Côte d'Ivoire", "São Tomé and Príncipe", "U.S.A.", "Bosnia & Herzegovina",
        "Guinea-Bissau", "TÜRKIYE", "the  netherlands ", "Timor–Leste", "St. Kitts", "'Murica", "", "   ",
    ] + [e.name for e in kb.entities]
    normalize_cases = [{"input": s, "expected": normalize(s)} for s in norm_inputs]
    pairs = [("kyrgistan", "kyrgyzstan"), ("botswanna", "botswana"), ("ab", "ba"), ("chekia", "czechia"),
             ("austrlia", "australia"), ("austrlia", "austria"), ("", "abc"), ("abc", ""), ("ca", "abc"),
             ("liberia", "siberia"), ("nigeria", "niger")]
    distance_cases = [{"a": a, "b": b, "d": damerau_levenshtein(a, b)} for a, b in pairs]

    pack_with_index = dict(pack)
    pack_with_index["_index"] = resolver_ref.build_index(pack)
    resolver_cases = []
    with open(CURATED / "resolver_cases.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            ref = resolver_ref.resolve(r["input"], pack_with_index)
            case = {"input": r["input"], "kind": r["kind"], "stage": r["stage"], "note": r["note"]}
            if r["kind"] == "entity":
                case["id"] = r["expected"]
            elif r["kind"] == "ambiguous":
                case["ids"] = r["expected"].split("|")
            elif r["kind"] in ("decoy", "policy"):
                case["label"] = r["expected"]
            # the reference resolver must agree wherever it is definitive
            if ref["kind"] != "unresolved_or_phonetic":
                agree = ref["kind"] == r["kind"] and (
                    ref.get("id") == case.get("id") and ref.get("ids") == case.get("ids") and ref.get("label") == case.get("label")
                )
                if not agree:
                    raise RuntimeError(f"resolver case '{r['input']}' expects {case} but reference gives {ref}")
            elif r["stage"] != "phonetic" and r["kind"] != "unresolved":
                raise RuntimeError(f"resolver case '{r['input']}' needs the phonetic stage but is not marked phonetic")
            resolver_cases.append(case)

    pack_with_index_rounds = _example_rounds(pack_with_index, chosen)
    FIXTURES.mkdir(parents=True, exist_ok=True)
    for name, data in (
        ("normalize_cases.json", normalize_cases),
        ("distance_cases.json", distance_cases),
        ("scoring_cases.json", {"scoring": cfg["scoring"], "cases": _scoring_cases(cfg)}),
        ("resolver_cases.json", resolver_cases),
        ("example_rounds.json", pack_with_index_rounds),
    ):
        (FIXTURES / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


# --------------------------------------------------------------------------- documents


def _fmt_pop(n: float) -> str:
    return f"{n / 1e6:.2f}M" if n >= 1e6 else f"{n / 1e3:.0f}k"


def write_docs(pack, kb, info, idx, chosen, passed, rejected, cfg, pool_report, reagent_report) -> None:
    names = {e.iso3: e.name for e in kb.entities}
    by_iso = kb.by_iso()

    # REGION_REPORT.md --------------------------------------------------------
    lines = [
        "# Region report: countries content pack v1",
        "",
        "Generated by `python -m rarity_pipeline build` from the committed snapshots. Every count below",
        "comes from the data; nothing is hand-entered. A = first reagent, B = second, C = third.",
        "",
    ]
    for ch, c in zip(pack["challenges"], chosen):
        lines += [f"## {ch['id']}: {ch['title']}", "",
                  f"Difficulty: **{ch['difficulty']}** · valid answers: {c.stats['total_valid']} · "
                  f"VOID: {c.stats['void_count']} · certified empty: {', '.join(c.certified_empty) or 'none'}", "",
                  "| Region | Count | Members (estimated rarity) |", "|---|---|---|"]
        for r in scoring_ref.REGIONS:
            members = sorted(c.regions[r], key=lambda i: names[i])
            label = REGION_NAMES[r]
            cell = ", ".join(f"{names[i]} ({info[i]['tier']})" for i in members) if members else (
                "*certified empty*" if r in c.certified_empty else "*empty*")
            lines.append(f"| {label} | {len(members)} | {cell} |")
        if c.voids:
            lines += ["", "VOID (not scored, no penalty):", ""]
            lines += [f"- {names[i]}: {why}" for i, why in sorted(c.voids.items(), key=lambda kv: names[kv[0]])]
        lines.append("")
    (CONTENT / "REGION_REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

    # CHALLENGE_REVIEW.md ------------------------------------------------------
    from collections import Counter
    import re

    reasons = Counter()
    for c in rejected:
        for f in c.failures:
            reasons[re.sub(r"\d+(\.\d+)?%?", "N", f.split(" (")[0])] += 1
    only_centre_one = sum(1 for c in rejected if c.failures and all(f.startswith("centre holds 1 ") for f in c.failures))
    k = cfg["constraints"]
    lines = [
        "# Challenge review: countries content pack v1",
        "",
        f"Pack version {pack['version']} · sha256 `{pack['hash']}`",
        "",
        "## Outcome",
        "",
        f"- Candidate triples evaluated (three reagents from three different fact families): **{len(passed) + len(rejected)}**",
        f"- Passed every validation check: **{len(passed)}** (of which {sum(1 for c in passed if c.stats['region_counts']['ABC'] > 0)} have a non-empty centre)",
        f"- Shipped after the variety rules: **{len(chosen)}** (target {cfg['selection']['target']})",
        "",
        "### Why fewer than the target of 20",
        "",
        "Validation was not relaxed to reach 20. The binding rule is the approved centre size: the centre must",
        f"hold {k['centre_min']}-{k['centre_max']} answers, or be certified empty (a Null design). Only "
        f"{sum(1 for c in passed if c.stats['region_counts']['ABC'] > 0)} validated candidates have a non-empty centre.",
        "Null-centre designs are capped at "
        f"{int(cfg['selection']['max_null_centre_share'] * 100)}% of the shipped set, because if most centres were empty a blind",
        "Null claim on the centre would have positive expected value (EV = 60 x (2p - 1)) and reward guessing over knowledge.",
        "Together with the variety rules (two shipped challenges share at most one reagent; a reagent is used at most "
        f"{cfg['selection']['max_reagent_uses']} times) this yields {len(chosen)} challenges.",
        "",
        f"Diagnostic only (not applied): {only_centre_one} further candidates fail *only* because their centre holds exactly one",
        "answer. Allowing a one-answer centre would be a design change to the approved 2-8 rule and needs the owner's decision.",
        "",
        "## Rejection reasons (a candidate can fail several checks)",
        "",
        "| Check | Candidates failing |",
        "|---|---|",
    ]
    lines += [f"| {r} | {n} |" for r, n in reasons.most_common()]
    lines += ["", "## Reagents and their data clarity", "",
              f"A reagent is usable only if at most {k['reagent_void_max']} pool entities are VOID for it (its threshold sits where the data is clear).", "",
              "| Reagent | True | VOID | Usable |", "|---|---|---|---|"]
    for r in reagent_report:
        lines.append(f"| {r['label']} | {r['true']} | {len(r['void'])} {('(' + ', '.join(r['void']) + ')') if r['void'] else ''} | {'yes' if r['usable'] else 'no'} |")
    lines += ["", "## Shipped challenges", "",
              "Farming check: the 'farm one' strategy dumps the largest two-circle region, then easy single-circle answers;",
              f"it must earn less than {k['farm_ratio_max']:.0%} of the best strategy for regular and expert player models.", "",
              "| ID | Reagents | Difficulty | Region counts A/B/C/AB/AC/BC/ABC | VOID | Empty (certified) | Evenness | Rare+ | Farm ratio reg/exp |",
              "|---|---|---|---|---|---|---|---|---|"]
    for ch, c in zip(pack["challenges"], chosen):
        rc = c.stats["region_counts"]
        fr = c.stats["simulation"]["farm_ratio"]
        lines.append(
            f"| {ch['id']} | {ch['title']} | {ch['difficulty']} | {'/'.join(str(rc[r]) for r in scoring_ref.REGIONS)} | "
            f"{c.stats['void_count']} | {', '.join(c.certified_empty) or '-'} | {c.stats['evenness']} | {c.stats['rare_plus']} | "
            f"{fr['regular']:.2f} / {fr['expert']:.2f} |"
        )
    lines += ["", "## Simulated average scores (player model, not a prediction)", "",
              "| ID | Skill | single_spam | farm_one | hunter | balanced |", "|---|---|---|---|---|---|"]
    for ch, c in zip(pack["challenges"], chosen):
        sim = c.stats["simulation"]
        for skill in ("novice", "regular", "expert"):
            row = sim[skill]
            lines.append(f"| {ch['id']} | {skill} | {row['single_spam']} | {row['farm_one']} | {row['hunter']} | {row['balanced']} |")
    lines += ["", "## Generator settings used", "", "```toml"]
    lines += [f"[{sec}]\n" + "\n".join(f"{kk} = {vv}" for kk, vv in cfg[sec].items()) for sec in ("constraints", "selection", "margins", "rarity")]
    lines += ["```", "", "## Review", "",
              "Reviewed during the build by the developer for correctness of reagent wording, region membership",
              "(spot-checked against REGION_REPORT.md) and VOID reasons. Owner sign-off: pending.", ""]
    (DOCS / "CHALLENGE_REVIEW.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

    # PROVENANCE.md ------------------------------------------------------------
    manifest = json.loads((SNAPSHOT / "MANIFEST.json").read_text(encoding="utf-8"))
    rep = kb.reports
    lines = [
        "# Provenance: countries content pack v1",
        "",
        f"Pack sha256 `{pack['hash']}` · snapshot set sha256 `{pack['snapshotSha256']}`",
        "",
        "## Sources",
        "",
        "| Source | Used for | Licence / terms | Retrieved | Hash |",
        "|---|---|---|---|---|",
    ]
    src = manifest["sources"]
    lic = {
        "wpp_population": ("UN World Population Prospects 2024: total population and density, 2023 estimate (medium)", "CC BY 3.0 IGO (stated in the WPP 2024 publications); cite: " + "United Nations, DESA, Population Division (2024). World Population Prospects 2024."),
        "wpp_indicators": ("UN WPP 2024: median age and growth rate, 2023", "as above"),
        "un_member_states": ("List of the 193 UN member states (cross-check)", "UN website terms of use; names only"),
        "unsd_census_dates": ("Census dates for the reliability rule", "UN website terms of use; dates only"),
        "wikidata": ("Wikidata IDs, labels, aliases, capitals, driving side, memberships, currency", "CC0"),
        "pageviews": ("Estimated rarity (familiarity proxy)", "Wikimedia Analytics API; aggregate counts"),
    }
    for key, (use, licence) in lic.items():
        s = src.get(key, {})
        lines.append(f"| {s.get('url') or s.get('endpoint', '')} | {use} | {licence} | {s.get('retrieved_at', '')} | `{(s.get('sha256') or '')[:16]}` |")
    lines += ["", "Committed snapshot files (sha256):", ""]
    lines += [f"- `{n}` `{h}`" for n, h in manifest["snapshot_files"].items()]
    lines += ["", "## Pool (R1)", "",
              f"- {pool_report['members']} UN member states (UN member-state page lists {pool_report['un_page_names']}) and observers {', '.join(pool_report['observers'])}.",
              "- Wikidata records UN membership for every member except Denmark, whose membership sits on the 'Kingdom of Denmark' item; documented, not an error in the pool.",
              "- Kosovo and Taiwan are excluded by pool policy; Scotland, Greenland and others are policy exclusions (no penalty). See `pipeline/curated/policy_exclusions.csv`.",
              "", "## Fact totals checked against official counts", ""]
    lines += [f"- {k_}: {v_}" for k_, v_ in pool_report["official_totals"].items()]
    lines += ["", "## Population reliability (R2, correction 1)", "",
              f"WPP 2024 estimates are *low reliability* when UNSD records no completed census in {kb.reference_year - kb.census_window}-{kb.reference_year}.",
              "Low-reliability numeric facts are VOID within ±50% of a threshold (normal facts: ±10%).", "",
              "| Country | Last completed census up to 2023 |", "|---|---|"]
    lines += [f"| {r['name']} | {r['last_census'] or 'none on record'} |" for r in rep["low_reliability"]]
    eri = by_iso["ERI"]
    lines += ["", f"Eritrea: WPP 2024 estimate {_fmt_pop(eri.facts['population'].value)} (2023); no census on record → low reliability → VOID near any population threshold within ±50%, never a policy exclusion.",
              "", "## Curated facts and cross-checks", "",
              f"- Landlocked (definition R3, Caspian-only coasts count as landlocked): {rep['landlocked_crosscheck']['curated_count']} countries. "
              f"Listed but not tagged 'landlocked country' in Wikidata: {', '.join(rep['landlocked_crosscheck']['curated_not_tagged_in_wikidata'])}. "
              f"Tagged in Wikidata but not listed: {', '.join(rep['landlocked_crosscheck']['wikidata_tagged_not_curated']) or 'none'}.",
              f"- Island countries (whole territory on islands): {rep['island_crosscheck']['curated_count']}; unknown: {', '.join(rep['island_crosscheck']['curated_unknown'])}. "
              f"Not tagged in Wikidata: {', '.join(rep['island_crosscheck']['curated_not_tagged_in_wikidata'])}. "
              f"Tagged but not listed: {', '.join(rep['island_crosscheck']['wikidata_tagged_not_curated']) or 'none'}.",
              "", "## Overrides", "", "| Country | Fact | From | To | Reason |", "|---|---|---|---|---|"]
    lines += [f"| {o['iso3']} | {o['fact']} | {o['from']} | {o['to']} | {o['reason']} |" for o in rep["overrides"]]
    lines += ["", "## Aliases", "",
              f"{len(idx.keys)} normalised keys. Ambiguous keys (the player chooses): "
              + ", ".join(f"'{k_}' → {'/'.join(v_)}" for k_, v_ in idx.keys.items() if len(v_) > 1) + ".",
              f" Dropped {len(idx.dropped)} raw aliases (too short, initialisms, digits, or another country's display name).", ""]
    (CONTENT / "PROVENANCE.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
