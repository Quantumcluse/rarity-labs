"""Public data sources. Every URL used by `fetch` is listed here and recorded in MANIFEST.json."""

from __future__ import annotations

USER_AGENT = (
    "RarityLabsPipeline/0.1 (+https://www.wikidata.org/wiki/Wikidata:Data_access; offline build of a "
    "non-commercial knowledge game; a few hundred requests once per content build)"
)

WPP_BASE = "https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/"
WPP_POPULATION = WPP_BASE + "WPP2024_TotalPopulationBySex.csv.gz"
WPP_INDICATORS = WPP_BASE + "WPP2024_Demographic_Indicators_Medium.csv.gz"
WPP_REFERENCE_YEAR = 2023  # last *estimate* year of WPP 2024 (projections start in 2024)
WPP_CITATION = (
    "United Nations, Department of Economic and Social Affairs, Population Division (2024). "
    "World Population Prospects 2024, Online Edition."
)

UN_MEMBER_STATES = "https://www.un.org/en/about-us/member-states"
UNSD_CENSUS_DATES = "https://unstats.un.org/unsd/demographic-social/census/censusdates/"
WIKIDATA_SPARQL = "https://query.wikidata.org/sparql"
PAGEVIEWS = (
    "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/"
    "en.wikipedia/all-access/user/{title}/daily/{start}/{end}"
)
# Fixed 12-month pageview window (inclusive), frozen for content pack v1.
PAGEVIEW_START = "20251201"
PAGEVIEW_END = "20261130"

WD_LEFT = "Q13196750"  # driving side: left
WD_RIGHT = "Q14565199"  # driving side: right
WD_LANDLOCKED_COUNTRY = "Q123480"
WD_ISLAND_COUNTRY = "Q112099"
WD_UN = "Q1065"
