"""Write the content pack, the golden fixtures and the human-readable review documents."""

from __future__ import annotations

import csv
import hashlib
import json

from . import resolver_ref, scoring_ref
from .conditions import SPECIALIST_FAMILIES, evaluate
from .kb import GEO_V2_FACTS, NAME_FACTS
from .normalize import damerau_levenshtein, normalize
from .paths import CONTENT, CURATED, DOCS, FIXTURES, SNAPSHOT

PACK_VERSION = "2.0.0"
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
            "fertility": round(f["tfr"].value, 2),
            "lifeExpectancy": round(f["life_expectancy"].value, 1),
            "sexRatio": round(f["sex_ratio"].value, 1),
            "incomeGroup": f["income_group"].value,
            "area": None if f["surface_area"].value is None else round(f["surface_area"].value, 2),
            "forest": None if f["forest_pct"].value is None else round(f["forest_pct"].value, 1),
            "monarchy": f["monarchy"].value,
            "oecd": f["oecd_member"].value,
            "arabLeague": f["arab_league_member"].value,
            "oic": f["oic_member"].value,
            "reliability": f["population"].reliability,
        }
        # pack 2.0 boolean facts are keyed by their reagent field, so the app explains them generically
        | {k: f[k].value for k in (*GEO_V2_FACTS, *NAME_FACTS)},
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
                "collection": "specialist" if {r.family for r in c.reagents} & SPECIALIST_FAMILIES else "core",
                "reagents": [r.as_json() for r in c.reagents],
                "cells": cells,
                "voids": {iso: c.voids[iso] for iso in sorted(c.voids)},
                "certifiedEmpty": c.certified_empty,
                "regionCounts": c.stats["region_counts"],
                "stats": {
                    k: v for k, v in c.stats.items() if k not in ("region_counts",) and not k.startswith("_")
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


def _multi_sets(chosen) -> dict[str, set[str]]:
    return {c.key: {iso for r in ("AB", "AC", "BC", "ABC") for iso in c.regions[r]} for c in chosen}


def _jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a | b else 0.0


def distinctness(chosen, n_approved: int) -> tuple[float, list[tuple[str, float, str]]]:
    """Overlap of the high-value (two- and three-circle) answer sets. Returns the largest overlap
    between two approved challenges (the accepted baseline) and, for every new challenge, its
    largest overlap with any other shipped challenge."""
    sets = _multi_sets(chosen)
    keys = [c.key for c in chosen]
    base = max((_jaccard(sets[a], sets[b]) for i, a in enumerate(keys[:n_approved]) for b in keys[i + 1:n_approved]), default=0.0)
    rows = []
    for k in keys[n_approved:]:
        j, other = max((_jaccard(sets[k], sets[o]), o) for o in keys if o != k)
        rows.append((k, j, other))
    return base, rows


def distinctness_section(chosen, pack, n_approved: int) -> list[str]:
    if n_approved >= len(chosen):
        return []
    ids = {c.key: ch["id"] for c, ch in zip(chosen, pack["challenges"])}
    base, rows = distinctness(chosen, n_approved)
    lines = ["", "## Distinct gameplay of the new challenges", "",
             "Besides the variety rules (two challenges share at most one reagent), each new challenge is compared with every",
             "other shipped challenge on its high-value answers, the countries in two or three circles, where most points are.",
             f"The overlap is the Jaccard index of those answer sets. The largest overlap between two approved pack 1.0 challenges is **{base:.2f}**,",
             "and no later challenge may exceed it (checked by `tests/test_pack_v11.py` and enforced in selection by `max_answer_overlap`).",
             "The last column lists fact families that pack 1.0 did not use.", "",
             "| New challenge | Most similar shipped challenge | Overlap of 2+-circle answers | New fact family used |", "|---|---|---|---|"]
    by_key = {c.key: c for c in chosen}
    old_fams = {r.family for c in chosen[:n_approved] for r in c.reagents}
    for k, j, other in rows:
        fams = sorted({r.family for r in by_key[k].reagents} - old_fams)
        lines.append(f"| {ids[k]} | {ids[other]} | {j:.2f} | {', '.join(fams) or '-'} |")
    return lines


FAMILY_NOTES = [
    ("income", "World Bank income group (high, upper-middle, lower-middle, low)", "World Bank API country metadata, current fiscal-year classification; CC BY 4.0",
     "194 of 195 (the Holy See is not classified, so it is VOID)", "An official classification, so exact by definition. It is revised every 1 July, so the pack records the snapshot date."),
    ("area", "Surface area thresholds", "World Bank AG.SRF.TOTL.K2 (FAO), 2024; CC BY 4.0",
     "194 of 195 plus a documented Holy See override", "VOID within ±5% of a threshold, which covers measurement differences and disputed territory."),
    ("monarchy", "Head of state is a monarch", "Curated list of 43 states; cross-checked with Wikidata P122",
     "195 of 195", "Includes elective monarchies (Vatican City, Malaysia, UAE, Cambodia) and Andorra's co-principality. The curated basis column records each case."),
    ("oecd", "OECD member", "Curated from the OECD member list (38); cross-checked with Wikidata P463", "195 of 195", "Membership is a matter of record. No accession since 2021."),
    ("arab_league", "Arab League member", "Curated (22; Syria readmitted 2023); cross-checked with Wikidata P463", "195 of 195", "Membership is a matter of record."),
    ("oic", "OIC member", "Curated from oic-oci.org/en/members (57)", "195 of 195", "Membership is a matter of record. Wikidata has no current OIC memberships to compare."),
    ("sea", "Coast on the Mediterranean, Baltic, Black, Caspian or Red Sea", "Curated (`curated/geography_v2.csv`) from standard references; cross-checked with Wikidata P206",
     "195 of 195", "Coastline is a matter of record. Disputed or occupied coasts (Israel and Jordan on the Red Sea via the Gulf of Aqaba) are VOID."),
    ("line", "Crossed by the Equator, the Tropic of Cancer or the Tropic of Capricorn (mainland or islands)", "Curated (`curated/geography_v2.csv`) from standard references",
     "195 of 195", "Near-miss cases where the line runs along a border or just offshore (Chad, Tonga) are VOID."),
    ("language", "English, French, Spanish or Portuguese is an official (de jure) language at national level", "Curated (`curated/geography_v2.csv`); Wikidata P37 used as a cross-check with documented corrections",
     "195 of 195", "De facto-only languages do not count (French in Mali, Burkina Faso, Niger and Mauritania after constitutional changes). Unsettled cases are VOID."),
    ("name", "Facts about the English short name (two or more words, four letters or fewer, ends in -ia, contains 'land')", "Derived from `curated/pool.csv`",
     "195 of 195", "Exact by construction. Players see the same name the rule is computed from; capped at 8 challenges."),
    ("fertility", "Total fertility rate thresholds", "UN WPP 2024, 2023 estimate; CC BY 3.0 IGO", "195 of 195",
     "VOID within ±0.1 children of a threshold (±0.3 without a recent census). Unusable at every tested threshold: too many countries sit near them."),
    ("life_expectancy", "Life expectancy thresholds", "UN WPP 2024, 2023 estimate", "195 of 195", "VOID within ±1 year (±3 without a recent census). Unusable at every tested threshold."),
    ("sex_ratio", "Men per 100 women", "UN WPP 2024, 2023 estimate", "195 of 195", "VOID within ±1 (±3 without a recent census). Unusable at every tested threshold."),
    ("forest", "Forest cover thresholds", "World Bank AG.LND.FRST.ZS (FAO FRA), 2024; CC BY 4.0", "194 of 195 (the Holy See has no data, so it is VOID)",
     "VOID within ±2 percentage points, because FAO revises estimates between assessments. Unusable at every tested threshold."),
]


def families_section(kb, reagent_report, chosen, n_approved: int) -> list[str]:
    from .conditions import REAGENTS

    fam_of = {r.label: r.family for r in REAGENTS}
    usable = {}
    for r in reagent_report:
        fam = fam_of.get(r["label"])
        t = usable.setdefault(fam, [0, 0])
        t[0] += 1
        t[1] += 1 if r["usable"] else 0
    shipped = {}
    for c in chosen[n_approved:]:
        for r in c.reagents:
            shipped[r.family] = shipped.get(r.family, 0) + 1
    lines = ["", "## Fact families added in packs 1.1 and 2.0", "",
             "Pack 2.0 adds accessible families (seas, lines of latitude, official languages, name facts). The economic, membership and",
             "demographic families (" + ", ".join(sorted(SPECIALIST_FAMILIES)) + ") are Specialist: only the already approved",
             "challenges that use them remain, in the Archive-only Specialist collection.", "",
             "Each candidate family was checked for definition, coverage, provenance, licence and uncertainty before use.",
             "Families whose thresholds are too uncertain stay in the knowledge base, but the existing usability rule keeps them out of challenges.", "",
             "| Family | Fact | Source and licence | Coverage of the 195-country pool | Uncertainty handling | Usable reagents | Used in new challenges |",
             "|---|---|---|---|---|---|---|"]
    for fam, fact, source, cov, unc in FAMILY_NOTES:
        u = usable.get(fam, [0, 0])
        lines.append(f"| {fam} | {fact} | {source} | {cov} | {unc} | {u[1]} of {u[0]} | {shipped.get(fam, 0)} |")
    lines += ["", "Official languages were not added in pack 1.1 because Wikidata P37 mixes de jure and de facto status; pack 2.0 adds them",
              "from a curated de jure list instead, with Wikidata only as a cross-check. Considered and not added: highest elevation",
              "(Wikidata coverage and summit disputes vary), ASEAN and OPEC (too small and too close to a single region, and Wikidata",
              "lists Australia in ASEAN and Angola in OPEC), and the African Union (almost identical to 'In Africa').", ""]
    return lines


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
        f"- Core collection (eligible for PLAY): **{sum(1 for ch in pack['challenges'] if ch.get('collection') == 'core')}**; "
        f"Specialist collection (Archive only): **{sum(1 for ch in pack['challenges'] if ch.get('collection') == 'specialist')}**",
        "",
    ]
    n_approved = len(cfg["selection"].get("approved", []))
    n_v10 = cfg["selection"].get("difficulty_scale", n_approved)
    n_full = sum(1 for c in passed if c.stats["region_counts"]["ABC"] > 0)
    if len(chosen) >= cfg["selection"]["target"]:
        lines += [
            "### How the target was reached",
            "",
            "Validation and the variety rules are unchanged from pack 1.0. The centre must hold "
            f"{k['centre_min']}-{k['centre_max']} answers or be certified empty, and Null-centre designs stay capped at "
            f"{int(cfg['selection']['max_null_centre_share'] * 100)}% of the target.",
            "Pack 1.0 shipped 11 challenges because only 14 validated candidates had a non-empty centre. Pack 1.1 adds new",
            "fact families (see *Fact families added in pack 1.1*). They create overlaps that cut across continents, so "
            f"{n_full} validated candidates now have a non-empty centre.",
            f"The {n_approved} approved challenges from pack 1.0 ship first and unchanged: same ids, regions and difficulty labels.",
            "New challenges are chosen around them under the same variety rules.",
            "",
        ]
    else:
        lines += [
            f"### Why fewer than the target of {cfg['selection']['target']}",
            "",
            "Validation was not relaxed to reach the target. The binding rule is the approved centre size: the centre must",
            f"hold {k['centre_min']}-{k['centre_max']} answers, or be certified empty (a Null design). Only {n_full} validated candidates have a non-empty centre.",
            f"Null-centre designs are capped at {int(cfg['selection']['max_null_centre_share'] * 100)}% of the shipped set, because if most centres were empty a blind",
            "Null claim on the centre would have positive expected value (EV = 60 x (2p - 1)) and reward guessing over knowledge.",
            "",
        ]
    lines += [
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
              "| ID | Status | Collection | Reagents | Difficulty | Region counts A/B/C/AB/AC/BC/ABC | VOID | Empty (certified) | Evenness | Rare+ | Farm ratio reg/exp |",
              "|---|---|---|---|---|---|---|---|---|---|---|"]
    for n_, (ch, c) in enumerate(zip(pack["challenges"], chosen)):
        rc = c.stats["region_counts"]
        fr = c.stats["simulation"]["farm_ratio"]
        lines.append(
            f"| {ch['id']} | {'approved (1.0)' if n_ < n_v10 else 'approved (1.1)' if n_ < n_approved else 'new (2.0)'} | {ch.get('collection', 'core')} | {ch['title']} | {ch['difficulty']} | {'/'.join(str(rc[r]) for r in scoring_ref.REGIONS)} | "
            f"{c.stats['void_count']} | {', '.join(c.certified_empty) or '-'} | {c.stats['evenness']} | {c.stats['rare_plus']} | "
            f"{fr['regular']:.2f} / {fr['expert']:.2f} |"
        )
    lines += distinctness_section(chosen, pack, n_v10)
    lines += families_section(kb, reagent_report, chosen, n_approved)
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
              "(spot-checked against REGION_REPORT.md) and VOID reasons.",
              f"Owner sign-off: pending for the whole set. EXP-01 to EXP-{n_v10:02d} are unchanged from pack 1.0 and "
              f"EXP-{n_v10 + 1:02d} to EXP-{n_approved:02d} from pack 1.1 (same ids, regions and difficulty labels); "
              f"EXP-{n_approved + 1:02d} to EXP-{len(chosen):02d} are new in pack 2.0.", ""]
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
        "wpp_indicators_extra": ("UN WPP 2024: total fertility, life expectancy at birth, sex ratio, 2023 (pack 1.1)", "CC BY 3.0 IGO, as above"),
        "worldbank_countries": ("World Bank income classification, current fiscal year (pack 1.1)", "CC BY 4.0; " + "World Bank Open Data"),
        "worldbank_AG.SRF.TOTL.K2": ("Surface area, km² (FAO via World Bank, pack 1.1)", "CC BY 4.0"),
        "worldbank_AG.LND.FRST.ZS": ("Forest area, % of land (FAO FRA via World Bank, pack 1.1)", "CC BY 4.0"),
        "wikidata_crosscheck": ("Cross-check only: OECD, Arab League, OIC membership and form of government (pack 1.1)", "CC0"),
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
              "", "## Curated lists added in pack 1.1 (authoritative; Wikidata is a cross-check only)", ""]
    for fact, label, fn in (("oecd_member", "OECD members", "oecd_members.csv"), ("arab_league_member", "Arab League members", "arab_league_members.csv"),
                            ("oic_member", "OIC members", "oic_members.csv")):
        x = rep["membership_crosscheck"][fact]
        lines.append(f"- {label} (`pipeline/curated/{fn}`): {x['curated_count']}. Listed but missing from Wikidata P463: "
                     f"{', '.join(x['curated_not_in_wikidata']) or 'none'}. In Wikidata but not listed: {', '.join(x['wikidata_not_curated']) or 'none'}.")
    mx = rep["monarchy_crosscheck"]
    lines += [f"- Monarchies (`pipeline/curated/monarchies.csv`, head of state is a monarch, hereditary or elective): {mx['curated_count']}. "
              f"Listed but without a monarchy value in Wikidata P122: {', '.join(mx['curated_not_tagged_in_wikidata']) or 'none'}. "
              f"Tagged in Wikidata but not listed: {', '.join(mx['wikidata_tagged_not_curated']) or 'none'}.",
              "- Wikidata records no current OIC memberships and places Denmark's and the Netherlands' memberships on items other than",
              "  the ISO-coded kingdom items, so these lists come from the organisations' own member pages (see the `source` column).",
              "", "## Curated geography added in pack 2.0 (`pipeline/curated/geography_v2.csv`)", "",
              "Accessible clues for ordinary play: coasts on five seas, the three main lines of latitude, and four official languages.",
              "Each row names its source; uncertain rows are VOID in play (no answer is ever counted as a guess).", "",
              "| Fact | Yes | Uncertain (VOID) |", "|---|---|---|"]
    for fact in GEO_V2_FACTS:
        yes = sorted(e.iso3 for e in kb.entities if e.facts[fact].value is True)
        unc = [f"{e.iso3} ({e.facts[fact].note})" if e.facts[fact].note else e.iso3 for e in kb.entities if e.facts[fact].value is None]
        lines.append(f"| {fact} | {len(yes)} | {'; '.join(unc) or 'none'} |")
    notes = sorted({(e.iso3, f, e.facts[f].note) for e in kb.entities for f in GEO_V2_FACTS if e.facts[f].value is True and e.facts[f].note})
    if notes:
        lines += ["", "Notes on individual yes rows:", ""] + [f"- {i} {f}: {n}" for i, f, n in notes]
    lines += ["", "Name clues (" + ", ".join(f"`{f}`" for f in NAME_FACTS) + ") are derived from the English short name in `pipeline/curated/pool.csv`; "
              "they are facts about the displayed name, not about the country.",
              "", "## Specialist collection", "",
              "Experiments using " + ", ".join(sorted(SPECIALIST_FAMILIES)) + " facts are marked `collection: specialist`.",
              "They stay playable from the Archive but never appear in PLAY. No new experiment may use these families.",
              "", "## Overrides", "", "| Country | Fact | From | To | Reason |", "|---|---|---|---|---|"]
    lines += [f"| {o['iso3']} | {o['fact']} | {o['from']} | {o['to']} | {o['reason']} |" for o in rep["overrides"]]
    lines += ["", "## Aliases", "",
              f"{len(idx.keys)} normalised keys. Ambiguous keys (the player chooses): "
              + ", ".join(f"'{k_}' → {'/'.join(v_)}" for k_, v_ in idx.keys.items() if len(v_) > 1) + ".",
              f" Dropped {len(idx.dropped)} raw aliases (too short, initialisms, digits, or another country's display name).", ""]
    (CONTENT / "PROVENANCE.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
