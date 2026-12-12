"""Constraint-based challenge generation over every region (B3, R8, R11).

For each triple of reagents from three different families the generator:
  1. evaluates every pool entity in three-valued logic -> region, or VOID with a reason
  2. certifies empty regions (no verified member AND no VOID entity could fall there)
  3. applies every check in generator.toml [constraints]; failures are logged with reasons
  4. simulates strategies to detect two-circle farming
Selection then picks a varied shortlist; nothing is relaxed silently.
"""

from __future__ import annotations

import itertools
import math
from dataclasses import dataclass, field

from . import scoring_ref, simulate
from .conditions import REAGENTS, Reagent, evaluate
from .kb import Entity
from .rarity import RARE_PLUS

REGIONS = scoring_ref.REGIONS


@dataclass
class Candidate:
    reagents: tuple[Reagent, Reagent, Reagent]
    cells: dict[str, int | None]  # iso -> mask 0..7, or None for VOID
    voids: dict[str, str]
    regions: dict[str, list[str]]
    certified_empty: list[str]
    uncertain_empty: list[str]
    failures: list[str] = field(default_factory=list)
    stats: dict = field(default_factory=dict)

    @property
    def key(self) -> str:
        return "+".join(r.id for r in self.reagents)


def _possible_masks(known: list[bool | None]) -> list[int]:
    options = [[v] if v is not None else [False, True] for v in known]
    return [sum(1 << i for i, b in enumerate(combo) if b) for combo in itertools.product(*options)]


def evaluate_triple(triple, entities: list[Entity], margins: dict) -> Candidate:
    cells: dict[str, int | None] = {}
    voids: dict[str, str] = {}
    regions: dict[str, list[str]] = {r: [] for r in REGIONS}
    could_be: dict[str, set[str]] = {r: set() for r in REGIONS}
    for e in entities:
        results = [evaluate(r, e, margins) for r in triple]
        known = [v for v, _ in results]
        if any(v is None for v in known):
            reasons = [f"{triple[i].short}: {why}" for i, (v, why) in enumerate(results) if v is None]
            voids[e.iso3] = "; ".join(reasons)
            cells[e.iso3] = None
            for m in _possible_masks(known):
                if m:
                    could_be[scoring_ref.MASK_TO_REGION[m]].add(e.iso3)
            continue
        mask = sum(1 << i for i, v in enumerate(known) if v)
        cells[e.iso3] = mask
        if mask:
            regions[scoring_ref.MASK_TO_REGION[mask]].append(e.iso3)
    empty = [r for r in REGIONS if not regions[r]]
    certified = [r for r in empty if not could_be[r]]
    uncertain = [r for r in empty if could_be[r]]
    return Candidate(triple, cells, voids, regions, certified, uncertain)


def mutual_information(a: Reagent, b: Reagent, entities: list[Entity], margins: dict) -> float:
    pairs = []
    for e in entities:
        va, _ = evaluate(a, e, margins)
        vb, _ = evaluate(b, e, margins)
        if va is not None and vb is not None:
            pairs.append((va, vb))
    n = len(pairs)
    mi = 0.0
    for x in (False, True):
        for y in (False, True):
            pxy = sum(1 for p in pairs if p == (x, y)) / n
            px = sum(1 for p in pairs if p[0] == x) / n
            py = sum(1 for p in pairs if p[1] == y) / n
            if pxy > 0:
                mi += pxy * math.log2(pxy / (px * py))
    return mi


def check(c: Candidate, info: dict[str, dict], cfg: dict, mi_cache: dict) -> None:
    k = cfg["constraints"]
    counts = {r: len(c.regions[r]) for r in REGIONS}
    f = c.failures
    for r in ("A", "B", "C"):
        if not (k["single_min"] <= counts[r] <= k["single_max"]):
            f.append(f"single region {r} holds {counts[r]} (allowed {k['single_min']}-{k['single_max']})")
    for r in ("AB", "AC", "BC"):
        if counts[r] == 0 and r in c.certified_empty:
            continue
        if not (k["double_min"] <= counts[r] <= k["double_max"]):
            f.append(f"two-circle region {r} holds {counts[r]} (allowed {k['double_min']}-{k['double_max']})")
    centre = counts["ABC"]
    if centre == 0:
        if not (k["allow_null_centre"] and "ABC" in c.certified_empty):
            f.append("centre is empty but not certified empty")
    elif not (k["centre_min"] <= centre <= k["centre_max"]):
        f.append(f"centre holds {centre} (allowed {k['centre_min']}-{k['centre_max']} or certified 0)")
    if c.uncertain_empty:
        f.append(f"regions {','.join(c.uncertain_empty)} are empty but a VOID entity could belong there (R8)")
    if len(c.certified_empty) > k["max_empty_regions"]:
        f.append(f"{len(c.certified_empty)} empty regions (max {k['max_empty_regions']})")
    total = sum(counts.values())
    if total < k["total_min"]:
        f.append(f"{total} valid answers in total (min {k['total_min']})")
    if len(c.voids) > k["max_void"]:
        f.append(f"{len(c.voids)} VOID entities (max {k['max_void']})")
    nonzero = [n for n in counts.values() if n]
    evenness = 0.0
    if total:
        h = -sum((n / total) * math.log2(n / total) for n in nonzero)
        evenness = h / math.log2(7)
    if evenness < k["evenness_min"]:
        f.append(f"evenness {evenness:.2f} (min {k['evenness_min']})")
    rare_regions = {r for r in REGIONS for iso in c.regions[r] if info[iso]["tier"] in RARE_PLUS}
    rare_count = sum(1 for r in REGIONS for iso in c.regions[r] if info[iso]["tier"] in RARE_PLUS)
    if rare_count < k["rare_plus_min"] or len(rare_regions) < k["rare_plus_regions_min"]:
        f.append(f"{rare_count} Rare-or-rarer answers over {len(rare_regions)} regions (min {k['rare_plus_min']} over {k['rare_plus_regions_min']})")
    mis = []
    for a, b in itertools.combinations(c.reagents, 2):
        key = (a.id, b.id)
        mis.append(mi_cache[key])
    if max(mis) > k["mutual_information_max"]:
        f.append(f"reagents too correlated (mutual information {max(mis):.2f} bits > {k['mutual_information_max']})")
    c.stats.update(
        {
            "region_counts": counts,
            "total_valid": total,
            "void_count": len(c.voids),
            "evenness": round(evenness, 3),
            "rare_plus": rare_count,
            "rare_plus_regions": len(rare_regions),
            "max_mutual_information": round(max(mis), 3),
        }
    )


def usable_reagents(entities: list[Entity], cfg: dict, reagents: list[Reagent] | None = None) -> tuple[list[Reagent], list[dict]]:
    """A reagent is usable only if its threshold sits where the data is clear (few VOIDs pool-wide)."""
    usable, report = [], []
    limit = cfg["constraints"]["reagent_void_max"]
    for r in REAGENTS if reagents is None else reagents:
        vals = [evaluate(r, e, cfg["margins"]) for e in entities]
        voids = sorted(e.iso3 for e, (v, _) in zip(entities, vals) if v is None)
        true = sum(1 for v, _ in vals if v is True)
        ok = len(voids) <= limit
        report.append({"id": r.id, "label": r.label, "true": true, "void": voids, "usable": ok})
        if ok:
            usable.append(r)
    return usable, report


def generate(entities: list[Entity], info: dict[str, dict], cfg: dict, pool_reagents: list[Reagent] | None = None
             ) -> tuple[list[Candidate], list[Candidate], list[dict]]:
    margins = cfg["margins"]
    reagents, reagent_report = usable_reagents(entities, cfg, pool_reagents)
    mi_cache = {}
    for a, b in itertools.permutations(reagents, 2):
        if a.family != b.family:
            mi_cache[(a.id, b.id)] = mutual_information(a, b, entities, margins)
    passed, rejected = [], []
    for triple in itertools.combinations(reagents, 3):
        if len({r.family for r in triple}) < 3:
            continue
        c = evaluate_triple(triple, entities, margins)
        check(c, info, cfg, mi_cache)
        if not c.failures:
            sim_regions = {r: [(iso, info[iso]["pct"], info[iso]["tier"]) for iso in c.regions[r]] for r in REGIONS}
            sim = simulate.simulate(c.key, sim_regions, cfg["scoring"], cfg["simulation"])
            c.stats["simulation"] = sim
            worst = max(sim["farm_ratio"].values())
            if worst >= cfg["constraints"]["farm_ratio_max"]:
                c.failures.append(
                    f"farming one two-circle region earns {worst:.0%} of the best strategy (max {cfg['constraints']['farm_ratio_max']:.0%})"
                )
        (rejected if c.failures else passed).append(c)
    return passed, rejected, reagent_report


def quality(c: Candidate) -> float:
    s = c.stats
    centre = s["region_counts"]["ABC"]
    centre_bonus = 0.15 if 2 <= centre <= 5 else (0.1 if centre == 0 else 0.0)
    return s["evenness"] + 0.01 * min(s["rare_plus"], 20) + centre_bonus - 0.05 * s["void_count"]


def approved_set(passed: list[Candidate], cfg: dict) -> list[Candidate]:
    """The owner-approved challenges, in their shipped order. Each must still pass validation."""
    by_key = {c.key: c for c in passed}
    keys = cfg["selection"].get("approved", [])
    missing = [k for k in keys if k not in by_key]
    if missing:
        raise ValueError(f"approved challenges no longer pass validation: {missing}")
    return [by_key[k] for k in keys]


def select(passed: list[Candidate], cfg: dict) -> list[Candidate]:
    """Seeded multi-start greedy: maximise the number of shipped challenges under the variety rules,
    then their total quality. The variety rules themselves are never relaxed.

    The approved challenges ([selection] approved) ship first, in their order, and new challenges are
    added around them under the same variety rules, so earlier challenges keep their ids."""
    import random

    sel_cfg = cfg["selection"]
    rng = random.Random(cfg["simulation"]["seed"])
    approved = approved_set(passed, cfg)
    pinned = {c.key for c in approved}
    rest = [c for c in passed if c.key not in pinned]
    full = sorted((c for c in rest if c.stats["region_counts"]["ABC"] > 0), key=lambda c: (-quality(c), c.key))
    nulls = sorted((c for c in rest if c.stats["region_counts"]["ABC"] == 0), key=lambda c: (-quality(c), c.key))

    def search(pool: list[Candidate], start: list[Candidate], limit) -> list[Candidate]:
        best, best_score = list(start), (-1, -1.0)
        for attempt in range(sel_cfg.get("restarts", 400)):
            if attempt == 0:
                order = pool
            else:
                noise = {c.key: rng.random() * 0.4 for c in pool}
                order = sorted(pool, key=lambda c: (-(quality(c) + noise[c.key]), c.key))
            chosen = _greedy(order, sel_cfg, list(start), limit)
            score = (len(chosen), round(sum(quality(c) for c in chosen), 6))
            if score > best_score:
                best, best_score = chosen, score
        return best

    share = sel_cfg["max_null_centre_share"]

    def null_limit(chosen):
        n_null = sum(1 for c in chosen if c.stats["region_counts"]["ABC"] == 0)
        return len(chosen) >= sel_cfg["target"] or (n_null + 1) > share * (len(chosen) + 1)

    # Phase 1: as many non-empty-centre challenges as the variety rules allow.
    phase1 = search(full, approved, lambda chosen: len(chosen) >= sel_cfg["target"])
    # Phase 2: Null-centre designs, while they remain at most max_null_centre_share of the shipped set.
    best = search(nulls, phase1, null_limit)
    new = sorted(best[len(approved):], key=lambda c: (-quality(c), c.key))
    return approved + new


def _high_value(c: Candidate) -> frozenset:
    """Entities in two or three circles: where most points are, so where gameplay repeats would show."""
    hv = c.stats.get("_high_value")
    if hv is None:
        hv = c.stats["_high_value"] = frozenset(i for r in ("AB", "AC", "BC", "ABC") for i in c.regions[r])
    return hv


def _overlap(a: frozenset, b: frozenset) -> float:
    return len(a & b) / len(a | b) if a | b else 0.0


def _greedy(ranked: list[Candidate], sel_cfg: dict, start: list[Candidate], stop) -> list[Candidate]:
    chosen: list[Candidate] = list(start)
    uses: dict[str, int] = {}
    fam_uses: dict[str, int] = {}
    pair_uses: dict[tuple[str, str], int] = {}
    for c in chosen:
        for i in {r.id for r in c.reagents}:
            uses[i] = uses.get(i, 0) + 1
        for f in {r.family for r in c.reagents}:
            fam_uses[f] = fam_uses.get(f, 0) + 1
        for p in itertools.combinations(sorted(r.id for r in c.reagents), 2):
            pair_uses[p] = pair_uses.get(p, 0) + 1
    for c in ranked:
        if stop(chosen):
            break
        ids = {r.id for r in c.reagents}
        fams = {r.family for r in c.reagents}
        pairs = list(itertools.combinations(sorted(ids), 2))
        if any(len(ids & {r.id for r in o.reagents}) > sel_cfg["max_shared_reagents"] for o in chosen):
            continue
        if any(pair_uses.get(p, 0) >= sel_cfg["max_pair_uses"] for p in pairs):
            continue
        if any(uses.get(i, 0) >= sel_cfg["max_reagent_uses"] for i in ids):
            continue
        caps = sel_cfg.get("family_caps", {})
        if any(fam_uses.get(f, 0) >= caps.get(f, sel_cfg["max_family_uses"]) for f in fams):
            continue
        limit = sel_cfg.get("max_answer_overlap")
        if limit is not None:
            mine = _high_value(c)
            if any(_overlap(mine, _high_value(o)) > limit for o in chosen):
                continue
        chosen.append(c)
        for i in ids:
            uses[i] = uses.get(i, 0) + 1
        for f in fams:
            fam_uses[f] = fam_uses.get(f, 0) + 1
        for p in pairs:
            pair_uses[p] = pair_uses.get(p, 0) + 1
    return chosen


def _regular_best(c: Candidate) -> float:
    return max(c.stats["simulation"]["regular"].values())


def assign_difficulty(chosen: list[Candidate], n_approved: int = 0) -> None:
    """Difficulty from the simulated regular player's best-strategy score: lower score = harder.

    Without approved challenges the set is split into thirds. With approved challenges, those keep
    the labels the thirds rule gives within the approved set, and every new challenge is placed on
    the same scale using the approved set's score boundaries."""
    base = chosen[:n_approved] if n_approved else chosen
    scored = sorted(base, key=lambda c: -_regular_best(c))
    n = len(scored)
    for i, c in enumerate(scored):
        c.stats["difficulty"] = "easy" if i < n / 3 else ("medium" if i < 2 * n / 3 else "hard")
    if not n_approved:
        return
    easy = [_regular_best(c) for c in base if c.stats["difficulty"] == "easy"]
    medium = [_regular_best(c) for c in base if c.stats["difficulty"] == "medium"]
    hard = [_regular_best(c) for c in base if c.stats["difficulty"] == "hard"]
    easy_cut = (min(easy) + max(medium)) / 2
    hard_cut = (min(medium) + max(hard)) / 2
    for c in chosen[n_approved:]:
        v = _regular_best(c)
        c.stats["difficulty"] = "easy" if v >= easy_cut else ("medium" if v >= hard_cut else "hard")
