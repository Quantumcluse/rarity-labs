"""Estimated rarity (R5): a familiarity proxy from Wikipedia pageviews, NOT player recall."""

from __future__ import annotations

TIERS = ["anomaly", "exotic", "rare", "uncommon", "common"]


def percentiles(values: dict[str, float]) -> dict[str, float]:
    """p = 100 * (rank - 1) / (N - 1); rank 1 = smallest value; ties share the average rank."""
    items = sorted(values.items(), key=lambda kv: kv[1])
    n = len(items)
    ranks: dict[str, float] = {}
    i = 0
    while i < n:
        j = i
        while j + 1 < n and items[j + 1][1] == items[i][1]:
            j += 1
        avg_rank = (i + 1 + j + 1) / 2
        for k in range(i, j + 1):
            ranks[items[k][0]] = avg_rank
        i = j + 1
    return {key: round(100.0 * (r - 1) / (n - 1), 3) for key, r in ranks.items()}


def tier_for(p: float, cfg: dict) -> str:
    if p < cfg["anomaly_below"]:
        return "anomaly"
    if p < cfg["exotic_below"]:
        return "exotic"
    if p < cfg["rare_below"]:
        return "rare"
    if p < cfg["uncommon_below"]:
        return "uncommon"
    return "common"


RARE_PLUS = {"rare", "exotic", "anomaly"}
