"""Normalisation, distances, scoring reference and parsing."""

from rarity_pipeline import scoring_ref
from rarity_pipeline.fetch import parse_census_dates
from rarity_pipeline.normalize import damerau_levenshtein, fuzzy_budget, normalize
from rarity_pipeline.rarity import percentiles


def test_normalize():
    assert normalize("  The Gambia!") == "gambia"
    assert normalize("Côte d'Ivoire") == "cote divoire"
    assert normalize("U.S.A.") == "usa"
    assert normalize("Bosnia & Herzegovina") == "bosnia and herzegovina"
    assert normalize("Guinea-Bissau") == "guinea bissau"
    assert normalize("") == ""


def test_distance_and_budget():
    assert damerau_levenshtein("ab", "ba") == 1  # transposition
    assert damerau_levenshtein("kyrgistan", "kyrgyzstan") == 2
    assert damerau_levenshtein("", "abc") == 3
    assert [fuzzy_budget(n) for n in (3, 4, 5, 6, 9, 10)] == [0, 1, 1, 2, 2, 3]


def test_percentiles_ties_share_rank():
    p = percentiles({"a": 1, "b": 2, "c": 2, "d": 3})
    assert p == {"a": 0.0, "b": 50.0, "c": 50.0, "d": 100.0}


def test_scoring_examples_from_the_proposal(cfg):
    s = cfg["scoring"]
    P = lambda r, t: {"kind": "placed", "region": r, "tier": t}  # noqa: E731
    ten = [P(r, "common") for r in ["A", "B", "C"] * 3 + ["A"]]
    assert scoring_ref.score_round(ten, ["A", "B", "C", "AB"], s)["points"] == 95
    assert scoring_ref.score_round([P("ABC", "rare")], ["ABC", "A"], s)["points"] == 160
    five_c = [P("C", "common")] * 5 + [{"kind": "null", "region": "ABC", "verdict": "refuted"}]
    assert scoring_ref.score_round(five_c, ["C", "ABC"], s)["points"] == -20
    six_ab = [P("AB", "common")] * 6
    assert scoring_ref.score_round(six_ab, ["AB", "A"], s)["answer_points"] == [30, 30, 30, 30, 15, 15]
    assert scoring_ref.score_round([{"kind": "decoy"}], ["A"], s)["time_penalty_seconds"] == 3


def test_null_verdict_only_confirms_certified_regions():
    regions = {"A": ["X"], "AB": [], "ABC": []}
    assert scoring_ref.null_verdict("ABC", ["ABC"], regions) == "confirmed"
    assert scoring_ref.null_verdict("A", ["ABC"], regions) == "refuted"
    assert scoring_ref.null_verdict("AB", ["ABC"], regions) == "inconclusive"


def test_scoring_fixture_matches_reference(fixtures):
    data = fixtures["scoring_cases"]
    for case in data["cases"]:
        assert scoring_ref.score_round(case["events"], case["scoringRegions"], data["scoring"]) == case["expected"], case["name"]


CENSUS_SNIPPET = """
<div class="row"><div class="col-md-2"><div class="headline"><h5>ASIA<br>Countries or areas</h5></div>Afghanistan</div>
<div class="col-md-2" align="right"><div class="headline"><h5>1990 round</h5></div>-</div>
<div class="col-md-2" align="right">-</div><div class="col-md-2" align="right">-</div>
<div class="col-md-2" align="right">-</div><div class="col-md-2" align="right">(...)</div></div>
<div class="row"><div class="col-md-2">Malta</div><div class="col-md-2" align="right">16 November 1985</div>
<div class="col-md-2" align="right">26 November 1995</div><div class="col-md-2" align="right">27 Nov.-11 Dec. 2005</div>
<div class="col-md-2" align="right"></div></div>
<div class="row"><div class="col-md-2"></div><div class="col-md-2" align="right"></div><div class="col-md-2" align="right"></div>
<div class="col-md-2" align="right">21 Nov.-18 Dec. 2011</div><div class="col-md-2" align="right">21 November 2021</div>
<div class="col-md-2" align="right">(2031)</div></div>
<div class="row"><div class="col-md-2">Germany <sup>(8)</sup></div><div class="col-md-2" align="right">(9) 25 May 1987</div>
<div class="col-md-2" align="right">(H) (12) 30 September 1995</div><div class="col-md-2" align="right">9 May 2011</div>
<div class="col-md-2" align="right">15 May 2022</div><div class="col-md-2" align="right">(2031)</div></div>
"""


def test_census_parser_handles_headings_continuations_and_markers():
    rows = {r["unsd_name"]: r for r in parse_census_dates(CENSUS_SNIPPET)}
    assert rows["Afghanistan"]["completed_census_years"] == ""
    assert rows["Malta"]["completed_census_years"] == "1985;1995;2005;2011;2021"
    assert rows["Germany"]["completed_census_years"] == "1987;1995;2011;2022"
