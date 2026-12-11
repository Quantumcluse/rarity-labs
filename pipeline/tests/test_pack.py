"""The shipped content pack obeys R5, R8, R11 and is internally consistent."""

import hashlib
import json
from collections import Counter

from rarity_pipeline import scoring_ref
from rarity_pipeline.rarity import percentiles, tier_for


def canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def test_hash_matches_content(pack):
    body = {k: v for k, v in pack.items() if k != "hash"}
    assert hashlib.sha256(canon(body).encode()).hexdigest() == pack["hash"]


def test_estimated_rarity_tiers(pack, cfg):
    counts = Counter(e["tier"] for e in pack["entities"])
    # p = 100 (rank-1)/(N-1) with N = 195 and thresholds 5/15/35/60
    assert counts == {"anomaly": 10, "exotic": 20, "rare": 38, "uncommon": 49, "common": 78}
    pct = percentiles({e["id"]: e["views"] for e in pack["entities"]})
    for e in pack["entities"]:
        assert e["tier"] == tier_for(pct[e["id"]], cfg["rarity"])
    assert "not a measure of player recall" in pack["rarity"]["basis"]


def regions_from_cells(pack, ch):
    order = [e["id"] for e in pack["entities"]]
    regions = {r: [] for r in scoring_ref.REGIONS}
    voids = []
    for iso, cell in zip(order, ch["cells"]):
        if cell == "v":
            voids.append(iso)
        elif cell != "0":
            regions[scoring_ref.MASK_TO_REGION[int(cell)]].append(iso)
    return regions, voids


def test_region_counts_come_from_cells(pack):
    for ch in pack["challenges"]:
        regions, voids = regions_from_cells(pack, ch)
        assert {r: len(v) for r, v in regions.items()} == ch["regionCounts"]
        assert sorted(voids) == sorted(ch["voids"])


def test_every_region_is_certified_empty_or_has_a_member(pack):
    """R8: Null claims are only ever judged against certified regions."""
    for ch in pack["challenges"]:
        regions, _ = regions_from_cells(pack, ch)
        for r in scoring_ref.REGIONS:
            assert bool(regions[r]) != (r in ch["certifiedEmpty"]), (ch["id"], r)


def test_constraints_hold(pack, cfg):
    k = cfg["constraints"]
    for ch in pack["challenges"]:
        rc = ch["regionCounts"]
        assert all(k["single_min"] <= rc[r] <= k["single_max"] for r in ("A", "B", "C"))
        assert rc["ABC"] == 0 or k["centre_min"] <= rc["ABC"] <= k["centre_max"]
        assert len(ch["voids"]) <= k["max_void"]
        assert ch["stats"]["simulation"]["farm_ratio"]["regular"] < k["farm_ratio_max"]
        assert ch["stats"]["simulation"]["farm_ratio"]["expert"] < k["farm_ratio_max"]
        assert len({r["family"] for r in ch["reagents"]}) == 3


def test_variety_and_null_share(pack, cfg):
    chs = pack["challenges"]
    for i, a in enumerate(chs):
        for b in chs[i + 1:]:
            shared = {r["id"] for r in a["reagents"]} & {r["id"] for r in b["reagents"]}
            assert len(shared) <= cfg["selection"]["max_shared_reagents"]
    nulls = sum(1 for c in chs if c["regionCounts"]["ABC"] == 0)
    assert nulls <= cfg["selection"]["max_null_centre_share"] * len(chs)


def test_aliases_do_not_collide_with_decoys_or_policy(pack):
    pool_keys = {k for e in pack["entities"] for k in e["keys"]}
    for item in pack["decoys"] + pack["policy"]:
        assert not (set(item["keys"]) & pool_keys), item["label"]
    for e in pack["entities"]:
        assert e["keys"], e["id"]
