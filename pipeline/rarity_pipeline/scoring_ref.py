"""Reference implementation of RARITY LABS round scoring (R6/R7/R8).

The TypeScript engine (web/src/engine/scoring.ts) must produce identical results on
content/fixtures/scoring_cases.json, which this module generates.

Event kinds:
  placed     {"region": "AB", "tier": "rare"}         points: tier x multiplier, with per-region decay
  decoy      {}                                       0 points, decoy_penalty_seconds off the clock
  null       {"region": "ABC", "verdict": "confirmed"|"refuted"|"inconclusive"}
  outside | void | policy | unresolved | duplicate | ambiguous   -> 0 points, no time cost
"""

from __future__ import annotations

import math

REGIONS = ["A", "B", "C", "AB", "AC", "BC", "ABC"]
MASK_TO_REGION = {1: "A", 2: "B", 4: "C", 3: "AB", 5: "AC", 6: "BC", 7: "ABC"}
REGION_TO_MASK = {v: k for k, v in MASK_TO_REGION.items()}


def round_half_up(x: float) -> int:
    return int(math.floor(x + 0.5))


def answer_points(region: str, tier: str, nth_in_region: int, cfg: dict) -> int:
    depth = len(region)
    base = cfg["tier_points"][depth - 1] * cfg["multipliers"][tier]
    if depth == 1 and nth_in_region > cfg["single_full_count"]:
        base *= cfg["decay"]
    if depth == 2 and nth_in_region > cfg["double_full_count"]:
        base *= cfg["decay"]
    return round_half_up(base)


def score_round(events: list[dict], scoring_regions: list[str], cfg: dict) -> dict:
    """scoring_regions: regions that hold at least one verified answer (Full Spectrum targets)."""
    per_region: dict[str, int] = {}
    points = 0
    time_penalty = 0
    breakdown = []
    null_used = False
    for ev in events:
        kind = ev["kind"]
        pts = 0
        if kind == "placed":
            r = ev["region"]
            per_region[r] = per_region.get(r, 0) + 1
            pts = answer_points(r, ev["tier"], per_region[r], cfg)
        elif kind == "decoy":
            time_penalty += cfg["decoy_penalty_seconds"]
        elif kind == "null":
            if null_used:
                raise ValueError("only one Null claim per round")
            null_used = True
            pts = {"confirmed": cfg["null_confirmed"], "refuted": cfg["null_refuted"], "inconclusive": 0}[ev["verdict"]]
        points += pts
        breakdown.append(pts)
    full = bool(scoring_regions) and all(per_region.get(r, 0) > 0 for r in scoring_regions)
    bonus = cfg["full_spectrum_bonus"] if full else 0
    return {
        "points": points + bonus,
        "answer_points": breakdown,
        "full_spectrum": full,
        "full_spectrum_bonus": bonus,
        "time_penalty_seconds": time_penalty,
    }


def null_verdict(region: str, certified_empty: list[str], regions: dict[str, list[str]]) -> str:
    """R8: a claim is confirmed only against a certified-empty region."""
    if region in certified_empty:
        return "confirmed"
    if regions.get(region):
        return "refuted"
    return "inconclusive"
