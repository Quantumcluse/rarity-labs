"""Strategy simulation (correction 5): is farming one two-circle region a dominant strategy?

A simple, explicit player model; it is a design tool, not a prediction of real players.
  * a player "knows" an answer with probability sigmoid((familiarity - midpoint) / slope)
  * each answer costs seconds_per_answer[depth-1] of the round
  * strategies differ only in the order in which known answers are typed
Scoring uses scoring_ref, so the simulation always matches the shipped rules.
"""

from __future__ import annotations

import json
import math
import random
import zlib

from . import scoring_ref
from .paths import CONTENT

STRATEGIES = ["single_spam", "farm_one", "hunter", "balanced"]
# farm_one  : dump every known answer of the single largest two-circle region, then fall back to
#             easy single-circle answers (the "farming" behaviour correction 5 is about)
# hunter    : centre first, then the two-circle regions, then single circles
# balanced  : one answer per region in turn, centre first
# single_spam: single circles only, then the rest
TWO = ["AB", "AC", "BC"]


def _known(regions: dict[str, list[tuple[str, float]]], midpoint: float, slope: float, rng: random.Random):
    out = {}
    for r, members in regions.items():
        out[r] = sorted(
            [(iso, p, tier) for iso, p, tier in members if rng.random() < 1 / (1 + math.exp(-(p - midpoint) / slope))],
            key=lambda x: -x[1],  # most familiar comes to mind first
        )
    return out


def _order(known: dict, strategy: str) -> list[tuple[str, str]]:
    seq: list[str]
    if strategy == "single_spam":
        seq = ["A", "B", "C"] + TWO + ["ABC"]
    elif strategy == "farm_one":
        seq = sorted(TWO, key=lambda r: -len(known[r]))[:1] + ["A", "B", "C"]
    elif strategy == "hunter":
        seq = ["ABC"] + sorted(TWO, key=lambda r: -len(known[r])) + ["A", "B", "C"]
    else:
        pools = {r: list(known[r]) for r in ["ABC", "AB", "AC", "BC", "A", "B", "C"]}
        picks = []
        while any(pools.values()):
            for r in pools:
                if pools[r]:
                    iso, _p, tier = pools[r].pop(0)
                    picks.append((r, tier))
        return picks
    return [(r, tier) for r in seq for _iso, _p, tier in known[r]]


def _play(picks, scoring_regions, scoring_cfg, sim_cfg) -> int:
    t = 0.0
    events = []
    for region, tier in picks:
        cost = sim_cfg["seconds_per_answer"][len(region) - 1]
        if t + cost > sim_cfg["round_seconds"]:
            break
        t += cost
        events.append({"kind": "placed", "region": region, "tier": tier})
    return scoring_ref.score_round(events, scoring_regions, scoring_cfg)["points"]


def simulate(challenge_id: str, regions: dict[str, list[tuple[str, float, str]]], scoring_cfg: dict, sim_cfg: dict) -> dict:
    rng = random.Random(sim_cfg["seed"] + zlib.crc32(challenge_id.encode()))
    scoring_regions = [r for r in scoring_ref.REGIONS if regions.get(r)]
    full = {r: regions.get(r, []) for r in scoring_ref.REGIONS}
    result = {}
    for skill, midpoint in sim_cfg["skills"].items():
        totals = {s: 0 for s in STRATEGIES}
        for _ in range(sim_cfg["runs"]):
            known = _known(full, midpoint, sim_cfg["recall_slope"], rng)
            for s in STRATEGIES:
                totals[s] += _play(_order(known, s), scoring_regions, scoring_cfg, sim_cfg)
        result[skill] = {s: round(totals[s] / sim_cfg["runs"], 1) for s in STRATEGIES}
    farm = {}
    for skill in ("regular", "expert"):
        best = max(result[skill].values())
        farm[skill] = round(result[skill]["farm_one"] / best, 3) if best else 0.0
    result["farm_ratio"] = farm
    return result


def report_cli() -> int:
    pack = json.loads((CONTENT / "countries.v1.json").read_text(encoding="utf-8"))
    print(f"{'challenge':10} {'skill':8} " + " ".join(f"{s:>12}" for s in STRATEGIES) + "   farm/best")
    for ch in pack["challenges"]:
        sim = ch["stats"]["simulation"]
        for skill in ("novice", "regular", "expert"):
            row = " ".join(f"{sim[skill][s]:12.1f}" for s in STRATEGIES)
            ratio = sim["farm_ratio"].get(skill, "")
            print(f"{ch['id']:10} {skill:8} {row}   {ratio}")
    return 0
