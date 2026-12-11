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

    def as_json(self) -> dict:
        return {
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
    raise KeyError(reagent.field)


def evaluate(reagent: Reagent, entity: Entity, margins: dict) -> tuple[bool | None, str | None]:
    fact = entity.facts[reagent.field]
    if reagent.kind == "category":
        if fact.value is None:
            return None, "region unknown"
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
