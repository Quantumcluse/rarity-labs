"""Curated pools: data integrity, alias rules, pack consistency, quality gates and determinism."""

import hashlib
import itertools
import json
from collections import Counter

import pytest

from rarity_pipeline import scoring_ref
from rarity_pipeline.normalize import normalize
from rarity_pipeline.paths import CONTENT
from rarity_pipeline.pools import (build_keys, build_pool, entities_for, hides_another, load_pool, plurals, pool_config,
                                   pool_ids, validate_keys)

POOLS = pool_ids()


def canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


@pytest.fixture(scope="module", params=POOLS)
def pool_pack(request):
    pid = request.param
    return pid, load_pool(pid), json.loads((CONTENT / f"{pid}.v1.json").read_text(encoding="utf-8"))


def test_plural_rules():
    assert plurals("cherry") == {"cherries"}
    assert plurals("tomato") == {"tomatos", "tomatoes"}
    assert plurals("knife") >= {"knives"}
    assert plurals("mouse") >= {"mice"}
    assert plurals("brussels sprout") == {"brussels sprouts"}
    assert plurals("peach") == {"peaches"}


def test_hidden_name_rule():
    names = ["Ant", "Elephant", "Goose", "Mongoose", "Otter", "Sea otter"]
    assert hides_another("Elephant", names) and hides_another("Mongoose", names)
    assert not hides_another("Sea otter", names)  # a whole word does not count
    assert not hides_another("Ant", names)


def test_pool_data_integrity(pool_pack):
    pid, pool, _ = pool_pack
    keys, per_entity, _ = build_keys(pool)
    assert validate_keys(pool, keys) == []
    # every entity is reachable by its own display name
    for r in pool.rows:
        assert keys[normalize(r["name"])] == [r["id"]]
    # no clue is so uncertain that it could not be used honestly
    ents = entities_for(pool)
    for p in pool.properties:
        voids = [e.iso3 for e in ents if e.facts[p["id"]].value is None]
        assert len(voids) <= 8, f"{pid}: clue {p['id']} is uncertain for {voids}"


def test_pack_consistency(pool_pack):
    pid, pool, pack = pool_pack
    body = {k: v for k, v in pack.items() if k != "hash"}
    assert hashlib.sha256(canon(body).encode()).hexdigest() == pack["hash"]
    assert pack["schema"] == 2 and pack["packId"] == pid and pack["pool"]["size"] == len(pack["entities"])
    order = [e["id"] for e in pack["entities"]]
    prefix = pool.meta["id_prefix"]
    for c in pack["challenges"]:
        assert c["id"].startswith(prefix + "-") and c["pool"] == pid
        assert len(c["cells"]) == len(order)
        counts = Counter(scoring_ref.MASK_TO_REGION[int(x)] for x in c["cells"] if x not in "v0")
        assert {r: counts.get(r, 0) for r in scoring_ref.REGIONS} == c["regionCounts"]
        assert sorted(i for i, x in zip(order, c["cells"]) if x == "v") == sorted(c["voids"])


def test_quality_gates(pool_pack):
    pid, pool, pack = pool_pack
    cfg = pool_config(pool)
    k, sel = cfg["constraints"], cfg["selection"]
    chs = pack["challenges"]
    for c in chs:
        centre = c["regionCounts"]["ABC"]
        assert (centre == 0 and "ABC" in c["certifiedEmpty"]) or k["centre_min"] <= centre <= k["centre_max"]
        assert len({r["family"] for r in c["reagents"]}) == 3
        assert len(c["voids"]) <= k["max_void"]
    assert sum(1 for c in chs if c["regionCounts"]["ABC"] == 0) <= sel["max_null_centre_share"] * max(len(chs), sel["target"])
    for a, b in itertools.combinations(chs, 2):
        shared = {r["id"] for r in a["reagents"]} & {r["id"] for r in b["reagents"]}
        assert len(shared) <= sel["max_shared_reagents"], (a["id"], b["id"])
    uses = Counter(r["id"] for c in chs for r in c["reagents"])
    assert max(uses.values()) <= sel["max_reagent_uses"]
    fams = Counter(r["family"] for c in chs for r in c["reagents"])
    for f, n in fams.items():
        assert n <= sel.get("family_caps", {}).get(f, sel["max_family_uses"])
    # high-value answers do not repeat between experiments beyond the limit
    order = [e["id"] for e in pack["entities"]]
    hv = {c["id"]: {i for i, x in zip(order, c["cells"]) if x in "3567"} for c in chs}
    limit = sel.get("max_answer_overlap", 1.0)
    for a, b in itertools.combinations(chs, 2):
        u = hv[a["id"]] | hv[b["id"]]
        assert (len(hv[a["id"]] & hv[b["id"]]) / len(u) if u else 0) <= limit + 1e-9
    assert {c["difficulty"] for c in chs} == {"easy", "medium", "hard"}


@pytest.mark.parametrize("pid", POOLS)
def test_build_is_deterministic(pid):
    pack = json.loads((CONTENT / f"{pid}.v1.json").read_text(encoding="utf-8"))
    res = build_pool(pid, write=False)
    assert [c.key for c in res["chosen"]] == [c["key"] for c in pack["challenges"]]
    assert [c.stats["difficulty"] for c in res["chosen"]] == [c["difficulty"] for c in pack["challenges"]]
    assert all(c.failures for c in res["rejected"])
