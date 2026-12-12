"""Locked data decisions R1-R4 and correction 1 (Eritrea / reliability)."""

import csv

from rarity_pipeline.build import validate_pool
from rarity_pipeline.conditions import BY_ID, evaluate
from rarity_pipeline.paths import SNAPSHOT


def test_pool_is_193_members_plus_two_observers(kb):
    report = validate_pool(kb)
    assert report["members"] == 193
    assert report["observers"] == ["PSE", "VAT"]
    isos = {e.iso3 for e in kb.entities}
    assert len(isos) == 195
    assert "PSE" in isos  # Palestine included
    assert "XKX" not in isos and "TWN" not in isos  # Kosovo, Taiwan excluded by policy


def test_official_totals(kb):
    totals = validate_pool(kb)["official_totals"]
    assert totals == {"eu_member": 27, "nato_member": 32, "commonwealth_member": 56,
                      "uses_euro": 26, "landlocked": 44, "island": 46,
                      "oecd_member": 38, "arab_league_member": 22, "oic_member": 57, "monarchy": 43}


def test_caspian_only_coasts_are_landlocked(kb):
    by = kb.by_iso()
    for iso in ("AZE", "KAZ", "TKM"):
        assert by[iso].facts["landlocked"].value is True
    for iso in ("RUS", "IRN"):  # Caspian plus open-ocean coasts
        assert by[iso].facts["landlocked"].value is False


def test_population_is_the_unmodified_un_figure(kb):
    rows = {r["iso3"]: r for r in csv.DictReader(open(SNAPSHOT / "wpp2024_locations_2023.csv", encoding="utf-8"))}
    for e in kb.entities:
        assert e.facts["population"].value == round(float(rows[e.iso3]["pop_thousands"]) * 1000)
    assert kb.by_iso()["MDA"].facts["population"].value == 3_067_070  # Moldova: no Transnistria adjustment


def test_eritrea_is_low_reliability_and_void_not_excluded(kb, cfg):
    eri = kb.by_iso()["ERI"]
    assert eri.facts["population"].reliability == "low"
    value, reason = evaluate(BY_ID["pop_lt_4m"], eri, cfg["margins"])
    assert value is None and "uncertain" in reason
    # far from a threshold the uncertain estimate is still decisive (3.47M vs 10M is beyond ±50%)
    value, _ = evaluate(BY_ID["pop_lt_10m"], eri, cfg["margins"])
    assert value is True


def test_reliability_uses_censuses_up_to_the_reference_year_only(kb):
    low = {r["iso3"] for r in kb.reports["low_reliability"]}
    assert low == {"AFG", "COD", "ERI", "IRQ", "LBN", "SOM", "UKR", "UZB"}
    # Uzbekistan's January 2026 census post-dates WPP 2024 and must not count


def test_continents_follow_un_m49(kb):
    by = kb.by_iso()
    assert by["EGY"].facts["continent"].value == "Africa"
    assert by["CYP"].facts["continent"].value == "Asia"
    assert by["RUS"].facts["continent"].value == "Europe"
    assert by["USA"].facts["continent"].value == "Americas"
    assert all(e.facts["continent"].value for e in kb.entities)


def test_capital_near_equator_is_void(kb, cfg):
    by = kb.by_iso()
    v, reason = evaluate(BY_ID["capital_south"], by["ECU"], cfg["margins"])  # Quito, 0.2°S
    assert v is None and "1°" in reason
    v, _ = evaluate(BY_ID["capital_south"], by["ZAF"], cfg["margins"])
    assert v is True


def test_overrides_are_documented(kb):
    for o in kb.reports["overrides"]:
        assert o["reason"].strip()
    assert kb.by_iso()["ARG"].facts["drives_left"].value is False
