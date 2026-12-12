"""Offline build: snapshots + curated files -> content pack, fixtures and review documents."""

from __future__ import annotations

import json
import tomllib

from . import export
from .aliases import build_alias_index, validate_alias_index
from .conditions import SPECIALIST_FAMILIES
from .generator import assign_difficulty, generate, select
from .kb import load_kb
from .paths import CONFIG, CONTENT, FIXTURES, SNAPSHOT
from .rarity import percentiles, tier_for


def load_config() -> dict:
    with open(CONFIG, "rb") as f:
        return tomllib.load(f)


class BuildError(RuntimeError):
    pass


def validate_pool(kb) -> dict:
    """R1 cross-checks against the UN member-state page and Wikidata."""
    ents = kb.entities
    members = [e for e in ents if e.status == "un_member"]
    observers = sorted(e.iso3 for e in ents if e.status == "un_observer")
    un_page = [n for n in (SNAPSHOT / "un_member_states.txt").read_text(encoding="utf-8").splitlines() if n.strip()]
    wd_un = set(json.loads((SNAPSHOT / "wikidata_un_members.json").read_text(encoding="utf-8")))
    member_iso = {e.iso3 for e in members}
    errors = []
    if len(ents) != 195:
        errors.append(f"pool has {len(ents)} entities, expected 195")
    if len(members) != 193:
        errors.append(f"{len(members)} UN members, expected 193")
    if len(un_page) != 193:
        errors.append(f"UN member-state page lists {len(un_page)} names, expected 193")
    if observers != ["PSE", "VAT"]:
        errors.append(f"observer states {observers}, expected Holy See and State of Palestine")
    not_in_wd = sorted(member_iso - wd_un)
    wd_extra = sorted(wd_un - member_iso)
    # Known, documented Wikidata modelling difference: UN membership is recorded on the
    # 'Kingdom of Denmark' item, not on 'Denmark' (which carries ISO code DNK).
    if not_in_wd not in ([], ["DNK"]) or wd_extra:
        errors.append(f"Wikidata UN membership mismatch: missing {not_in_wd}, extra {wd_extra}")
    for banned in ("XKX", "TWN"):
        if banned in {e.iso3 for e in ents}:
            errors.append(f"{banned} must be excluded by policy")
    import csv

    from .paths import CURATED

    totals = {}
    with open(CURATED / "official_totals.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            got = sum(1 for e in ents if e.facts[row["fact"]].value is True)
            totals[row["fact"]] = got
            if got != int(row["expected_true"]):
                errors.append(f"{row['fact']}: {got} entities true, official total {row['expected_true']}")
    if kb.reports["missing"]:
        errors.append(f"missing facts: {kb.reports['missing']}")
    if errors:
        raise BuildError("; ".join(errors))
    return {
        "members": len(members),
        "observers": observers,
        "un_page_names": len(un_page),
        "wikidata_missing": not_in_wd,
        "official_totals": totals,
    }


def ship(passed, cfg) -> list:
    """Choose the shipped challenges among the validated ones and label their difficulty.

    Specialist families (income, OECD, OIC, demographics) are kept out of ordinary play: only the
    already-shipped challenges that use them remain, in the optional Specialist collection."""
    approved = set(cfg["selection"].get("approved", []))
    eligible = [c for c in passed if c.key in approved or not ({r.family for r in c.reagents} & SPECIALIST_FAMILIES)]
    chosen = select(eligible, cfg)
    assign_difficulty(chosen, cfg["selection"].get("difficulty_scale", len(approved)))
    return chosen


def build_all() -> int:
    cfg = load_config()
    kb = load_kb(cfg)
    pool_report = validate_pool(kb)

    pct = percentiles({e.iso3: e.median_daily_views for e in kb.entities})
    info = {e.iso3: {"pct": pct[e.iso3], "tier": tier_for(pct[e.iso3], cfg["rarity"])} for e in kb.entities}

    idx = build_alias_index(kb.entities)
    errs = validate_alias_index(idx)
    if errs:
        raise BuildError("alias validation failed:\n  " + "\n  ".join(errs))

    passed, rejected, reagent_report = generate(kb.entities, info, cfg)
    chosen = ship(passed, cfg)
    if not chosen:
        raise BuildError("no challenge passed validation")

    CONTENT.mkdir(exist_ok=True)
    FIXTURES.mkdir(parents=True, exist_ok=True)
    pack = export.write_pack(kb, info, idx, chosen, cfg)
    export.write_fixtures(pack, kb, info, idx, chosen, cfg)
    export.write_docs(pack, kb, info, idx, chosen, passed, rejected, cfg, pool_report, reagent_report)
    print(
        f"[build] pool {len(kb.entities)} | candidates {len(passed) + len(rejected)} | passed {len(passed)} "
        f"| shipped {len(chosen)} | pack {pack['version']} sha256 {pack['hash'][:12]}"
    )
    return 0
