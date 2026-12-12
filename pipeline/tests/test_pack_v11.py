"""Pack 1.1: new fact families, approved challenges kept intact, and distinct gameplay of new challenges."""

import pytest

from rarity_pipeline.export import distinctness
from rarity_pipeline.build import ship
from rarity_pipeline.conditions import SPECIALIST_FAMILIES
from rarity_pipeline.generator import approved_set, generate
from rarity_pipeline.rarity import percentiles, tier_for

# The pack 1.0 challenges as approved: id, key and difficulty must never change.
APPROVED_V10 = [
    ("EXP-01", "landlocked+drives_left+eastern_africa", "easy"),
    ("EXP-02", "landlocked+euro+pop_lt_1m", "easy"),
    ("EXP-03", "africa+landlocked+commonwealth", "easy"),
    ("EXP-04", "africa+drives_left+sparse_lt_10", "medium"),
    ("EXP-05", "americas+nato+pop_lt_1m", "medium"),
    ("EXP-06", "asia+landlocked+sparse_lt_10", "hard"),
    ("EXP-07", "landlocked+eu+southern_europe", "medium"),
    ("EXP-08", "asia+drives_left+pop_ge_100m", "easy"),
    ("EXP-09", "africa+island+eu", "hard"),
    ("EXP-10", "drives_left+caribbean+pop_lt_1m", "medium"),
    ("EXP-11", "nato+commonwealth+western_africa", "hard"),
]


@pytest.fixture(scope="module")
def generated(kb, cfg):
    pct = percentiles({e.iso3: e.median_daily_views for e in kb.entities})
    info = {e.iso3: {"pct": pct[e.iso3], "tier": tier_for(pct[e.iso3], cfg["rarity"])} for e in kb.entities}
    passed, rejected, _ = generate(kb.entities, info, cfg)
    return passed, ship(passed, cfg)


def test_approved_challenges_unchanged(pack):
    got = [(c["id"], c["key"], c["difficulty"]) for c in pack["challenges"][: len(APPROVED_V10)]]
    assert got == APPROVED_V10


def test_target_reached_without_relaxing(pack, cfg):
    k, sel = cfg["constraints"], cfg["selection"]
    # the approved pack 1.0 rules; the per-shortlist caps may grow with the set but never beyond the
    # pack 1.0 share of the set (5 reagent uses and 10 family uses in a set of 20)
    assert (k["centre_min"], k["centre_max"]) == (2, 8)
    assert (sel["max_shared_reagents"], sel["max_pair_uses"]) == (1, 1)
    assert sel["max_reagent_uses"] / sel["target"] <= 5 / 20 and sel["max_family_uses"] / sel["target"] <= 10 / 20
    assert sel["max_answer_overlap"] <= 0.5
    assert sel["max_null_centre_share"] == 0.40 and k["reagent_void_max"] == 4 and k["max_void"] == 3
    # the target is an upper bound for the shortlist; the requirement is 50 core experiments for PLAY
    assert len(pack["challenges"]) <= sel["target"]
    assert sum(1 for c in pack["challenges"] if c["collection"] == "core") >= 50
    nulls = sum(1 for c in pack["challenges"] if c["regionCounts"]["ABC"] == 0)
    assert nulls <= sel["max_null_centre_share"] * len(pack["challenges"])
    for c in pack["challenges"]:
        centre = c["regionCounts"]["ABC"]
        assert centre == 0 and "ABC" in c["certifiedEmpty"] or k["centre_min"] <= centre <= k["centre_max"]


def test_approved_must_still_validate(generated, cfg):
    passed, _ = generated
    broken = dict(cfg, selection=dict(cfg["selection"], approved=["africa+asia+europe"]))
    with pytest.raises(ValueError):
        approved_set(passed, broken)


def test_new_challenges_play_differently(generated, cfg):
    _, chosen = generated
    n = len(cfg["selection"]["approved"])
    base, rows = distinctness(chosen, n)
    assert rows, "expected new challenges"
    for key, overlap, other in rows:
        assert overlap <= base, f"{key} repeats {other}'s high-value answers ({overlap:.2f} > {base:.2f})"
    # pack 1.1 (EXP-12..20) each brought a fact family that pack 1.0 did not use
    scale = cfg["selection"]["difficulty_scale"]
    old_families = {r.family for c in chosen[:scale] for r in c.reagents}
    for c in chosen[scale:n]:
        assert {r.family for r in c.reagents} - old_families, f"{c.key} uses no new fact family"
    # pack 2.0 additions are core: none uses a specialist family
    for c in chosen[n:]:
        assert not {r.family for r in c.reagents} & SPECIALIST_FAMILIES, c.key


def test_new_fact_families_loaded(kb):
    ents = kb.by_iso()
    assert ents["NLD"].facts["oecd_member"].value is True and ents["DNK"].facts["oecd_member"].value is True
    assert ents["SYR"].facts["arab_league_member"].value is True
    assert ents["VAT"].facts["income_group"].value is None  # not classified: VOID, never guessed
    assert ents["VAT"].facts["surface_area"].value == 0.44  # documented override
    assert ents["VAT"].facts["forest_pct"].value is None
    assert ents["JAM"].facts["monarchy"].value is True and ents["BRB"].facts["monarchy"].value is False
    missing = [e.iso3 for e in kb.entities if e.iso3 != "VAT" and (e.facts["surface_area"].value is None or e.facts["income_group"].value is None)]
    assert missing == []


def test_pack_entities_carry_new_facts(pack):
    for e in pack["entities"]:
        for key in ("incomeGroup", "area", "monarchy", "oecd", "arabLeague", "oic", "fertility", "lifeExpectancy", "sexRatio", "forest"):
            assert key in e["facts"]


def test_geography_v2_core_and_specialist(pack):
    core = [c for c in pack["challenges"] if c["collection"] == "core"]
    specialist = [c["id"] for c in pack["challenges"] if c["collection"] == "specialist"]
    assert len(core) >= 50, "PLAY needs at least 50 core Geography experiments"
    assert specialist == ["EXP-12", "EXP-13", "EXP-14", "EXP-15", "EXP-18", "EXP-19", "EXP-20"]
    assert [c["difficulty"] for c in pack["challenges"][11:20]] == ["easy", "easy", "easy", "medium", "easy", "medium", "medium", "medium", "medium"]


def test_geography_v2_facts(kb):
    e = kb.by_iso()
    assert e["HRV"].facts["sea_med"].value is True and e["DEU"].facts["sea_baltic"].value is True
    assert e["ISR"].facts["sea_red"].value is None and e["MRT"].facts["lang_french"].value is False
    assert e["MLI"].facts["lang_french"].value is False and e["URY"].facts["lang_spanish"].value is True
    assert e["ECU"].facts["line_equator"].value is True and e["TCD"].facts["line_cancer"].value is None
    assert e["CUB"].facts["name_short"].value is True and e["FIN"].facts["name_land"].value is True
