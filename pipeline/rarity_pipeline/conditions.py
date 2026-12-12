"""Reagents: declarative conditions over the knowledge base, evaluated in three-valued logic.

evaluate() returns (True|False, None) when the fact is certain for this threshold, or
(None, reason) when the entity must be VOID for any challenge using this reagent.
"""

from __future__ import annotations

from dataclasses import dataclass

from .kb import Entity


@dataclass(frozen=True)
class Reagent:
    id: str
    family: str
    label: str  # full wording shown on the intro card and recap
    short: str  # circle label
    kind: str  # "category" | "bool" | "numeric" | "capital"
    field: str
    op: str = "=="  # for numeric: "<" or ">=" ; category: "=="
    value: object = None
    unit: str = ""
    detail: str = ""  # one-line definition shown via the info button
    yes: str = ""  # short phrase for an entity that satisfies the clue (recap text), curated pools
    no: str = ""  # short phrase for one that does not

    def as_json(self) -> dict:
        extra = {"yes": self.yes, "no": self.no} if self.yes else {}
        return extra | {
            "id": self.id,
            "family": self.family,
            "label": self.label,
            "short": self.short,
            "kind": self.kind,
            "field": self.field,
            "op": self.op,
            "value": self.value,
            "unit": self.unit,
            "detail": self.detail,
        }


WPP = "UN World Population Prospects 2024, 2023 estimate."

REAGENTS: list[Reagent] = [
    Reagent("africa", "continent", "In Africa", "AFRICA", "category", "continent", "==", "Africa",
            detail="UN M49 geographic region Africa."),
    Reagent("asia", "continent", "In Asia", "ASIA", "category", "continent", "==", "Asia",
            detail="UN M49 geographic region Asia (includes Cyprus, Türkiye and the Caucasus)."),
    Reagent("europe", "continent", "In Europe", "EUROPE", "category", "continent", "==", "Europe",
            detail="UN M49 geographic region Europe (includes Russia)."),
    Reagent("americas", "continent", "In the Americas", "AMERICAS", "category", "continent", "==", "Americas",
            detail="UN M49 Latin America and the Caribbean plus Northern America."),
    Reagent("oceania", "continent", "In Oceania", "OCEANIA", "category", "continent", "==", "Oceania",
            detail="UN M49 geographic region Oceania."),
    Reagent("landlocked", "coast", "Landlocked", "LANDLOCKED", "bool", "landlocked", "==", True,
            detail="No coastline on the open ocean or a sea connected to it. A Caspian-only coast counts as landlocked."),
    Reagent("capital_south", "capital", "Capital south of the Equator", "CAPITAL SOUTH", "capital", "capital_lats", "<", 0.0,
            detail="All official capitals (Wikidata P36) lie south of the Equator. Within 1° of the Equator is too close to call."),
    Reagent("drives_left", "traffic", "Drives on the left", "DRIVES LEFT", "bool", "drives_left", "==", True,
            detail="Road traffic keeps to the left (Wikidata P1622)."),
    Reagent("island", "coast", "Island country", "ISLAND", "bool", "island", "==", True,
            detail="The whole territory lies on islands (shared islands such as Hispaniola count). Australia is not scored: continent or island is definition-dependent."),
    Reagent("eu", "eu", "EU member", "EU MEMBER", "bool", "eu_member", "==", True,
            detail="Member state of the European Union (27)."),
    Reagent("nato", "nato", "NATO member", "NATO", "bool", "nato_member", "==", True,
            detail="Member of the North Atlantic Treaty Organization (32)."),
    Reagent("commonwealth", "commonwealth", "Commonwealth member", "COMMONWEALTH", "bool", "commonwealth_member", "==", True,
            detail="Member of the Commonwealth of Nations (56)."),
    Reagent("euro", "currency", "Uses the euro", "EURO", "bool", "uses_euro", "==", True,
            detail="The euro is the national currency: euro-area members plus Andorra, Monaco, San Marino, Vatican City and Montenegro."),
    Reagent("shrinking", "growth", "Population shrinking", "SHRINKING", "numeric", "growth_rate", "<", 0.0, "% per year",
            WPP + " Growth rate below zero."),
    Reagent("growing_2pct", "growth", "Population growing 2%+ a year", "GROWING 2%+", "numeric", "growth_rate", ">=", 2.0,
            "% per year", WPP),
]


_SUBREGIONS = [
    ("south_america", "South America", "In South America", "S. AMERICA"),
    ("caribbean", "Caribbean", "In the Caribbean", "CARIBBEAN"),
    ("central_america", "Central America", "In Central America", "C. AMERICA"),
    ("western_africa", "Western Africa", "In Western Africa", "W. AFRICA"),
    ("eastern_africa", "Eastern Africa", "In Eastern Africa", "E. AFRICA"),
    ("western_asia", "Western Asia", "In Western Asia", "W. ASIA"),
    ("southeastern_asia", "South-Eastern Asia", "In South-Eastern Asia", "S.E. ASIA"),
    ("southern_asia", "Southern Asia", "In Southern Asia", "S. ASIA"),
    ("northern_europe", "Northern Europe", "In Northern Europe", "N. EUROPE"),
    ("southern_europe", "Southern Europe", "In Southern Europe", "S. EUROPE"),
    ("eastern_europe", "Eastern Europe", "In Eastern Europe", "E. EUROPE"),
    ("western_europe", "Western Europe", "In Western Europe", "W. EUROPE"),
]
for _id, _name, _label, _short in _SUBREGIONS:
    REAGENTS.append(Reagent(_id, "continent", _label, _short, "category", "subregion", "==", _name,
                            detail=f"UN M49 geographic subregion '{_name}'."))


def _millions(n: int) -> str:
    return f"{n // 1_000_000} million"


# Candidate thresholds for numeric facts. The generator only uses a threshold where the data is
# clear: see [constraints] reagent_void_max. Labels are the exact wording shown to players.
for _m in (1, 2, 3, 4, 5, 10):
    REAGENTS.append(Reagent(f"pop_lt_{_m}m", "population", f"Population under {_millions(_m * 1_000_000)}",
                            f"POP < {_m}M", "numeric", "population", "<", _m * 1_000_000, "people", WPP))
for _m in (20, 30, 40, 50, 100, 200):
    REAGENTS.append(Reagent(f"pop_ge_{_m}m", "population", f"Population {_millions(_m * 1_000_000)} or more",
                            f"POP {_m}M+", "numeric", "population", ">=", _m * 1_000_000, "people", WPP))
for _d in (100, 150, 200, 300, 500):
    REAGENTS.append(Reagent(f"dense_ge_{_d}", "density", f"{_d}+ people per km²", f"DENSITY {_d}+", "numeric",
                            "density", ">=", float(_d), "per km²", WPP))
for _d in (10, 25, 50):
    REAGENTS.append(Reagent(f"sparse_lt_{_d}", "density", f"Fewer than {_d} people per km²", f"DENSITY < {_d}",
                            "numeric", "density", "<", float(_d), "per km²", WPP))
for _a in (35, 40, 45):
    REAGENTS.append(Reagent(f"median_age_ge_{_a}", "age", f"Median age {_a} or over", f"MEDIAN AGE {_a}+", "numeric",
                            "median_age", ">=", float(_a), "years", WPP))
for _a in (18, 20, 25):
    REAGENTS.append(Reagent(f"median_age_lt_{_a}", "age", f"Median age under {_a}", f"MEDIAN AGE < {_a}", "numeric",
                            "median_age", "<", float(_a), "years", WPP))

# --- pack 1.1 fact families ------------------------------------------------------------------------
WB_INCOME = "World Bank country income classification (current fiscal year), via the World Bank API."
for _id, _val, _label, _short in (
    ("income_high", "high", "High-income economy", "HIGH INCOME"),
    ("income_upper_middle", "upper_middle", "Upper-middle-income economy", "UPPER-MID INCOME"),
    ("income_lower_middle", "lower_middle", "Lower-middle-income economy", "LOWER-MID INCOME"),
    ("income_low", "low", "Low-income economy", "LOW INCOME"),
):
    REAGENTS.append(Reagent(_id, "income", _label, _short, "category", "income_group", "==", _val, detail=WB_INCOME))

for _t, _op, _label, _short in (
    (1.5, "<", "Fertility rate under 1.5", "FERTILITY < 1.5"),
    (2.1, "<", "Fertility below replacement (under 2.1)", "FERTILITY < 2.1"),
    (3.0, ">=", "Fertility rate 3 or more", "FERTILITY 3+"),
    (4.0, ">=", "Fertility rate 4 or more", "FERTILITY 4+"),
):
    REAGENTS.append(Reagent(f"tfr_{'lt' if _op == '<' else 'ge'}_{str(_t).replace('.', '_')}", "fertility", _label, _short,
                            "numeric", "tfr", _op, _t, "children per woman", WPP + " Total fertility rate."))
for _t, _op in ((80, ">="), (75, ">="), (70, "<"), (65, "<")):
    REAGENTS.append(Reagent(f"life_{'ge' if _op == '>=' else 'lt'}_{_t}", "life_expectancy",
                            f"Life expectancy {_t} or more" if _op == ">=" else f"Life expectancy under {_t}",
                            f"LIFE EXP. {_t}+" if _op == ">=" else f"LIFE EXP. < {_t}", "numeric", "life_expectancy",
                            _op, float(_t), "years", WPP + " Life expectancy at birth, both sexes."))
for _t in (100, 105):
    REAGENTS.append(Reagent(f"males_ge_{_t}", "sex_ratio",
                            "More men than women" if _t == 100 else f"{_t}+ men per 100 women",
                            "MORE MEN" if _t == 100 else f"{_t}+ MEN/100 WOMEN", "numeric", "sex_ratio", ">=", float(_t),
                            "men per 100 women", WPP + " Sex ratio of the total population."))

WB_AREA = "Surface area including inland water: World Bank AG.SRF.TOTL.K2 (FAO)."
for _a, _op, _label, _short in (
    (1_000_000, ">=", "Area 1 million km² or more", "AREA 1M KM²+"),
    (500_000, ">=", "Area 500,000 km² or more", "AREA 500K KM²+"),
    (100_000, "<", "Area under 100,000 km²", "AREA < 100K KM²"),
    (50_000, "<", "Area under 50,000 km²", "AREA < 50K KM²"),
    (10_000, "<", "Area under 10,000 km²", "AREA < 10K KM²"),
    (1_000, "<", "Area under 1,000 km²", "AREA < 1K KM²"),
):
    REAGENTS.append(Reagent(f"area_{'ge' if _op == '>=' else 'lt'}_{_a}", "area", _label, _short, "numeric",
                            "surface_area", _op, float(_a), "km²", WB_AREA))
WB_FOREST = "Forest area as a share of land area: World Bank AG.LND.FRST.ZS (FAO Global Forest Resources Assessment)."
for _f, _op in ((60, ">="), (50, ">="), (30, ">="), (10, "<"), (5, "<")):
    REAGENTS.append(Reagent(f"forest_{'ge' if _op == '>=' else 'lt'}_{_f}", "forest",
                            f"Forest covers {_f}%+ of the land" if _op == ">=" else f"Forest covers under {_f}% of the land",
                            f"FOREST {_f}%+" if _op == ">=" else f"FOREST < {_f}%", "numeric", "forest_pct", _op, float(_f),
                            "% of land", WB_FOREST))

REAGENTS += [
    Reagent("monarchy", "monarchy", "Monarchy", "MONARCHY", "bool", "monarchy", "==", True,
            detail="The head of state is a monarch, hereditary or elective (43 states, including the Commonwealth realms, Andorra and Vatican City)."),
    Reagent("oecd", "oecd", "OECD member", "OECD", "bool", "oecd_member", "==", True,
            detail="Member of the Organisation for Economic Co-operation and Development (38)."),
    Reagent("arab_league", "arab_league", "Arab League member", "ARAB LEAGUE", "bool", "arab_league_member", "==", True,
            detail="Member state of the League of Arab States (22)."),
    Reagent("oic", "oic", "OIC member", "OIC", "bool", "oic_member", "==", True,
            detail="Member state of the Organisation of Islamic Cooperation (57)."),
]

# --- pack 2.0: accessible geography for ordinary play (curated lists in pipeline/curated/geography_v2.csv)
def _b(rid, fam, label, short, field, yes, no, detail):
    return Reagent(rid, fam, label, short, "bool", field, "==", True, detail=detail, yes=yes, no=no)


REAGENTS += [
    _b("sea_med", "sea", "Mediterranean coast", "MEDITERRANEAN", "sea_med", "on the Mediterranean", "not on the Mediterranean",
       "Has a coast on the Mediterranean Sea or one of its arms (the Adriatic and Aegean count)."),
    _b("sea_baltic", "sea", "Baltic Sea coast", "BALTIC SEA", "sea_baltic", "on the Baltic Sea", "not on the Baltic Sea",
       "Has a coast on the Baltic Sea."),
    _b("sea_black", "sea", "Black Sea coast", "BLACK SEA", "sea_black", "on the Black Sea", "not on the Black Sea",
       "Has a coast on the Black Sea."),
    _b("sea_caspian", "sea", "Caspian Sea coast", "CASPIAN SEA", "sea_caspian", "on the Caspian Sea", "not on the Caspian Sea",
       "Has a shore on the Caspian Sea."),
    _b("sea_red", "sea", "Red Sea coast", "RED SEA", "sea_red", "on the Red Sea", "not on the Red Sea",
       "Has a coast on the Red Sea. Israel and Jordan, whose coasts are only on the Gulf of Aqaba, are VOID."),
    _b("line_equator", "line", "Crossed by the Equator", "EQUATOR", "line_equator", "crossed by the Equator",
       "not crossed by the Equator", "The Equator passes through its land territory (13 countries)."),
    _b("line_cancer", "line", "Crossed by the Tropic of Cancer", "TROPIC OF CANCER", "line_cancer",
       "crossed by the Tropic of Cancer", "not crossed by the Tropic of Cancer", "The Tropic of Cancer passes through its land territory."),
    _b("line_capricorn", "line", "Crossed by the Tropic of Capricorn", "TROPIC OF CAPRICORN", "line_capricorn",
       "crossed by the Tropic of Capricorn", "not crossed by the Tropic of Capricorn",
       "The Tropic of Capricorn passes through its land territory."),
    _b("lang_english", "language", "English is an official language", "ENGLISH", "lang_english", "English is official",
       "English is not official", "English is an official or national language, de jure or de facto (as in the UK and USA)."),
    _b("lang_french", "language", "French is an official language", "FRENCH", "lang_french", "French is official",
       "French is not official", "French is an official language. Burkina Faso, Mali and Niger made it a working language only (2023-25), so they do not count."),
    _b("lang_spanish", "language", "Spanish is an official language", "SPANISH", "lang_spanish", "Spanish is official",
       "Spanish is not official", "Spanish is an official language, de jure or de facto."),
    _b("lang_portuguese", "language", "Portuguese is an official language", "PORTUGUESE", "lang_portuguese",
       "Portuguese is official", "Portuguese is not official", "Portuguese is an official language."),
    _b("name_multiword", "name", "Name of two or more words", "2+ WORD NAME", "name_multiword", "name of 2+ words",
       "one-word name", "Its usual English short name has two or more words (South Africa, Costa Rica)."),
    _b("name_short", "name", "Name of 4 letters or fewer", "SHORT NAME", "name_short", "name of 4 letters or fewer",
       "longer name", "Its usual English short name is one word of at most four letters (Cuba, Peru)."),
    _b("name_ia", "name", "Name ends in -ia", "ENDS IN -IA", "name_ia", "name ends in -ia", "name does not end in -ia",
       "Its usual English short name ends with the letters 'ia' (Australia, Saudi Arabia)."),
    _b("name_land", "name", "Name contains 'land'", "CONTAINS 'LAND'", "name_land", "name contains 'land'",
       "name lacks 'land'", "Its usual English short name contains the letters 'land' (Finland, Ireland, Solomon Islands)."),
]

# Families kept out of ordinary PLAY: they ship only in the optional Specialist collection.
SPECIALIST_FAMILIES = {"income", "oecd", "oic", "arab_league", "fertility", "life_expectancy", "sex_ratio", "growth", "age"}

BY_ID = {r.id: r for r in REAGENTS}


def _margin(reagent: Reagent, reliability: str, margins: dict) -> tuple[str, float]:
    low = reliability == "low"
    if reagent.field == "population":
        return "rel", margins["population_rel_low" if low else "population_rel"]
    if reagent.field == "density":
        return "rel", margins["density_rel_low" if low else "density_rel"]
    if reagent.field == "median_age":
        return "abs", margins["median_age_abs_low" if low else "median_age_abs"]
    if reagent.field == "growth_rate":
        return "abs", margins["growth_abs_low" if low else "growth_abs"]
    if reagent.field == "tfr":
        return "abs", margins["tfr_abs_low" if low else "tfr_abs"]
    if reagent.field == "life_expectancy":
        return "abs", margins["life_expectancy_abs_low" if low else "life_expectancy_abs"]
    if reagent.field == "sex_ratio":
        return "abs", margins["sex_ratio_abs_low" if low else "sex_ratio_abs"]
    if reagent.field == "surface_area":
        return "rel", margins["area_rel"]
    if reagent.field == "forest_pct":
        return "abs", margins["forest_abs"]
    raise KeyError(reagent.field)


def evaluate(reagent: Reagent, entity: Entity, margins: dict) -> tuple[bool | None, str | None]:
    fact = entity.facts[reagent.field]
    if reagent.kind == "category":
        if fact.value is None:
            return None, fact.note or "category unknown"
        return fact.value == reagent.value, None
    if reagent.kind == "bool":
        if fact.value is None:
            return None, "fact unknown or contested in the source"
        return bool(fact.value) == bool(reagent.value), None
    if reagent.kind == "capital":
        lats = fact.value
        if not lats:
            return None, "capital coordinates unknown"
        if any(abs(lat) < margins["capital_lat_abs"] for lat in lats):
            return None, "a capital lies within 1° of the Equator: too close to call"
        south = [lat < 0 for lat in lats]
        if all(south):
            return True, None
        if not any(south):
            return False, None
        return None, "official capitals lie in different hemispheres"
    if reagent.kind == "numeric":
        if fact.value is None:
            return None, "no data in the source"
        v = float(fact.value)
        t = float(reagent.value)
        mode, m = _margin(reagent, fact.reliability, margins)
        dist = abs(v - t) / abs(t) if mode == "rel" else abs(v - t)
        if dist < m:
            if fact.reliability == "low":
                return None, "estimate uncertain (no recent census) and close to the threshold"
            return None, "too close to the threshold to call"
        return (v < t) if reagent.op == "<" else (v >= t), None
    raise ValueError(reagent.kind)
