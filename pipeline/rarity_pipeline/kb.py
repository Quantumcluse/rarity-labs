"""Knowledge base: entities with typed, sourced facts and an explicit reliability flag.

Everything is read from committed snapshots (pipeline/data/snapshot) and curated, reviewed
files (pipeline/curated). Nothing here touches the network.
"""

from __future__ import annotations

import csv
import json
import re
import unicodedata
from dataclasses import dataclass, field

from .paths import CURATED, SNAPSHOT

CONTINENTS = {
    "903": "Africa",
    "935": "Asia",
    "908": "Europe",
    "904": "Americas",  # Latin America and the Caribbean
    "905": "Americas",  # Northern America
    "909": "Oceania",
    # WPP 2024 gives Canada and the United States ParentID 918 ("Northern America" subregion),
    # which has no row of its own in the file; its geographic region is Northern America (905).
    "918": "Americas",
}


GEO_V2_FACTS = ("sea_med", "sea_baltic", "sea_black", "sea_caspian", "sea_red", "line_equator", "line_cancer",
                "line_capricorn", "lang_english", "lang_french", "lang_spanish", "lang_portuguese")


def _letters(name: str) -> str:
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower())


def _words(name: str) -> list[str]:
    return [w for w in re.split(r"[\s]+", name.strip()) if w]


# Name clues, derived from the pool's English short name (pipeline/curated/pool.csv).
NAME_FACTS = {
    "name_multiword": lambda n: len(_words(n)) >= 2,
    "name_short": lambda n: len(_words(n)) == 1 and len(_letters(n)) <= 4,
    "name_ia": lambda n: _letters(n).endswith("ia"),
    "name_land": lambda n: "land" in _letters(n),
}


INCOME_GROUPS = {"HIC": "high", "UMC": "upper_middle", "LMC": "lower_middle", "LIC": "low"}


@dataclass
class Fact:
    value: object
    source: str
    reliability: str = "normal"  # "normal" | "low"
    note: str = ""


@dataclass
class Entity:
    iso3: str
    name: str
    status: str
    qid: str
    facts: dict[str, Fact] = field(default_factory=dict)
    alias_sources: dict[str, str] = field(default_factory=dict)  # raw alias -> where it came from
    article: str = ""
    median_daily_views: float = 0.0


@dataclass
class KnowledgeBase:
    entities: list[Entity]
    reference_year: int
    census_window: int
    reports: dict[str, object]

    def by_iso(self) -> dict[str, Entity]:
        return {e.iso3: e for e in self.entities}


def _read_csv(path) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _norm_name(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]", "", s)


def _census_by_iso(pool: dict[str, dict], wpp_names: dict[str, str]) -> dict[str, dict]:
    rows = _read_csv(SNAPSHOT / "unsd_census_dates.csv")
    manual = {r["unsd_name"]: r["iso3"] for r in _read_csv(CURATED / "census_name_map.csv")}
    index = {}
    for iso, row in pool.items():
        index[_norm_name(row["name"])] = iso
        index[_norm_name(wpp_names[iso])] = iso
    out: dict[str, dict] = {}
    last_iso = None
    for r in rows:
        name = r["unsd_name"]
        if name.startswith("- "):  # constituent part listed under the previous country (e.g. UK)
            if last_iso is not None:
                out[last_iso]["years"] += [int(y) for y in r["completed_census_years"].split(";") if y]
                out[last_iso]["parts"].append(name[2:])
            continue
        iso = manual.get(name) or index.get(_norm_name(name))
        last_iso = iso if iso in pool else None
        if last_iso is not None:
            out[iso] = {
                "unsd_name": name,
                "years": [int(y) for y in r["completed_census_years"].split(";") if y],
                "parts": [],
            }
    return out


def load_kb(config: dict) -> KnowledgeBase:
    ref_year = int(config["pool"]["reference_year"])
    window = int(config["pool"]["census_window_years"])
    pool_rows = {r["iso3"]: r for r in _read_csv(CURATED / "pool.csv")}

    locs = _read_csv(SNAPSHOT / "wpp2024_locations_2023.csv")
    by_locid = {r["loc_id"]: r for r in locs}
    wpp = {r["iso3"]: r for r in locs if r["loc_type"] == "Country/Area" and r["iso3"]}
    indicators = {r["iso3"]: r for r in _read_csv(SNAPSHOT / "wpp2024_indicators_2023.csv")}
    wd = json.loads((SNAPSHOT / "wikidata_countries.json").read_text(encoding="utf-8"))
    views = {r["iso3"]: r for r in _read_csv(SNAPSHOT / "pageviews_enwiki.csv")}
    landlocked = {r["iso3"]: r for r in _read_csv(CURATED / "landlocked.csv")}
    islands = {r["iso3"]: r for r in _read_csv(CURATED / "island_countries.csv")}
    overrides = _read_csv(CURATED / "fact_overrides.csv")
    article_override = {r["iso3"]: r["enwiki_title"] for r in _read_csv(CURATED / "article_overrides.csv")}
    census = _census_by_iso(pool_rows, {k: v["location"] for k, v in wpp.items()})
    # pack 1.1 fact families
    wpp_extra = {r["iso3"]: r for r in _read_csv(SNAPSHOT / "wpp2024_indicators_extra_2023.csv")}
    wb = {r["iso3"]: r for r in _read_csv(SNAPSHOT / "worldbank_countries.csv")}
    curated_sets = {
        fact: {r["iso3"]: r for r in _read_csv(CURATED / fn)}
        for fact, fn in (
            ("oecd_member", "oecd_members.csv"),
            ("arab_league_member", "arab_league_members.csv"),
            ("oic_member", "oic_members.csv"),
            ("monarchy", "monarchies.csv"),
        )
    }
    crosscheck = json.loads((SNAPSHOT / "wikidata_crosscheck.json").read_text(encoding="utf-8"))
    geo_v2 = {(r["iso3"], r["fact"]): r for r in _read_csv(CURATED / "geography_v2.csv")}
    unknown = {f for _, f in geo_v2} - set(GEO_V2_FACTS)
    if unknown:
        raise ValueError(f"geography_v2.csv: unknown facts {sorted(unknown)}")

    reports: dict[str, object] = {"low_reliability": [], "missing": []}
    entities: list[Entity] = []
    for iso, prow in pool_rows.items():
        w = wpp[iso]
        e = Entity(iso3=iso, name=prow["name"], status=prow["status"], qid=wd[iso]["qid"])

        # --- reliability of UN WPP estimates (R2 / correction 1)
        c = census.get(iso)
        usable = [y for y in (c["years"] if c else []) if ref_year - window <= y <= ref_year]
        all_before = [y for y in (c["years"] if c else []) if y <= ref_year]
        last = max(all_before) if all_before else None
        reliability = "normal" if usable else "low"
        census_note = (
            f"last completed census used by WPP 2024: {last}" if last else "no completed census on record (UNSD)"
        )
        if reliability == "low":
            reports["low_reliability"].append({"iso3": iso, "name": e.name, "last_census": last})
        wpp_src = f"UN WPP 2024, {ref_year} estimate"

        # --- continent via UN M49 hierarchy in WPP (country -> subregion -> region)
        node_id = w["parent_id"]
        subregion = by_locid[node_id]["location"] if node_id in by_locid else "Northern America"
        while node_id not in CONTINENTS and node_id in by_locid:
            node_id = by_locid[node_id]["parent_id"]
        continent = CONTINENTS.get(node_id)
        if continent is None:
            reports["missing"].append({"iso3": iso, "fact": "continent"})
        e.facts["continent"] = Fact(continent, f"UN M49 via WPP 2024 ({subregion})")
        e.facts["subregion"] = Fact(subregion, "UN M49 subregion via WPP 2024")

        e.facts["landlocked"] = Fact(
            iso in landlocked,
            "curated/landlocked.csv (definition R3)",
            note=landlocked[iso]["basis"] if iso in landlocked else "has a sea coast connected to the ocean",
        )
        isl = islands.get(iso)
        e.facts["island"] = Fact(
            None if isl and isl["island_country"] == "unknown" else bool(isl),
            "curated/island_countries.csv (whole territory on islands)",
            note=isl["basis"] if isl else "has territory on a continental mainland",
        )
        e.facts["population"] = Fact(round(float(w["pop_thousands"]) * 1000), wpp_src, reliability, census_note)
        e.facts["density"] = Fact(float(w["density_per_km2"]), wpp_src, reliability, census_note)
        ind = indicators[iso]
        e.facts["median_age"] = Fact(float(ind["median_age"]), wpp_src, reliability, census_note)
        e.facts["growth_rate"] = Fact(float(ind["growth_rate_pct"]), wpp_src, reliability, census_note)

        caps = wd[iso]["capitals"]
        lats = sorted({pair[0] for cap in caps for pair in cap["coords"]})
        e.facts["capital_lats"] = Fact(
            lats, "Wikidata P36 capital + P625 coordinates", note=", ".join(c["label"] for c in caps)
        )
        drive = wd[iso]["driving_side"]
        e.facts["drives_left"] = Fact(
            (drive == ["left"]) if len(drive) == 1 else None, "Wikidata P1622 driving side"
        )

        member_of = set(wd[iso].get("member_of", []))
        e.facts["eu_member"] = Fact("Q458" in member_of, "Wikidata P463 member of: European Union (current)")
        e.facts["nato_member"] = Fact("Q7184" in member_of, "Wikidata P463 member of: NATO (current)")
        e.facts["commonwealth_member"] = Fact("Q7785" in member_of, "Wikidata P463 member of: Commonwealth of Nations (current)")
        e.facts["uses_euro"] = Fact("euro" in wd[iso].get("currencies", []), "Wikidata P38 currency (current)")

        # --- pack 1.1: further WPP 2024 indicators (same estimate year and reliability rule)
        x = wpp_extra[iso]
        e.facts["tfr"] = Fact(float(x["tfr"]), wpp_src, reliability, census_note)
        e.facts["life_expectancy"] = Fact(float(x["life_expectancy"]), wpp_src, reliability, census_note)
        e.facts["sex_ratio"] = Fact(float(x["sex_ratio"]), wpp_src, reliability, census_note)

        # --- pack 1.1: World Bank classification and FAO-based indicators
        b = wb[iso]
        e.facts["income_group"] = Fact(
            INCOME_GROUPS.get(b["income_group"]), "World Bank country income classification (current, via WB API)",
            note="" if b["income_group"] in INCOME_GROUPS else "not classified by the World Bank",
        )
        e.facts["surface_area"] = Fact(
            float(b["surface_area_km2"]) if b["surface_area_km2"] else None,
            f"World Bank AG.SRF.TOTL.K2 (FAO), {b['surface_area_year']}".rstrip(", "),
        )
        e.facts["forest_pct"] = Fact(
            float(b["forest_pct"]) if b["forest_pct"] else None,
            f"World Bank AG.LND.FRST.ZS (FAO FRA), {b['forest_year']}".rstrip(", "),
        )

        # --- pack 1.1: curated official lists (Wikidata is only a cross-check)
        for fact, rows in curated_sets.items():
            row = rows.get(iso)
            e.facts[fact] = Fact(iso in rows, f"curated/{fact}", note=row.get("basis", "") if row else "")

        # --- pack 2.0: curated geography (seas, lines of latitude, official languages) and name facts
        for fact in GEO_V2_FACTS:
            row = geo_v2.get((iso, fact))
            value = None if row and row["value"] == "uncertain" else bool(row)
            e.facts[fact] = Fact(value, "curated/geography_v2.csv", note=row["basis"] if row else "")
        for fact, fn in NAME_FACTS.items():
            e.facts[fact] = Fact(fn(prow["name"]), "derived from the pool's English short name")

        e.article = article_override.get(iso, wd[iso]["enwiki_title"])
        e.median_daily_views = float(views[iso]["median_daily_views"])

        # --- aliases (raw; normalised and filtered in aliases.py)
        e.alias_sources[e.name] = "display name"
        e.alias_sources.setdefault(wd[iso]["label"], "wikidata label")
        e.alias_sources.setdefault(re.sub(r"\s*\(.*\)$", "", e.article), "enwiki title")
        e.alias_sources.setdefault(w["location"], "UN WPP name")
        for a in wd[iso]["aliases"]:
            e.alias_sources.setdefault(a, "wikidata alias")
        entities.append(e)

    by_iso = {e.iso3: e for e in entities}
    applied = []
    for o in overrides:
        ent = by_iso[o["iso3"]]
        raw = o["value"]
        value = {"true": True, "false": False}.get(raw, raw)
        if isinstance(value, str) and re.fullmatch(r"-?[0-9]+(\.[0-9]+)?", value):
            value = float(value)
        old = ent.facts[o["fact"]].value
        ent.facts[o["fact"]] = Fact(value, f"override: {o['source']}", note=o["reason"])
        applied.append({"iso3": o["iso3"], "fact": o["fact"], "from": old, "to": value, "reason": o["reason"]})
    reports["overrides"] = applied
    reports["landlocked_crosscheck"] = {
        "curated_count": len(landlocked),
        "curated_not_tagged_in_wikidata": sorted(k for k in landlocked if not wd[k]["landlocked_instance"]),
        "wikidata_tagged_not_curated": sorted(k for k in wd if wd[k]["landlocked_instance"] and k not in landlocked),
    }
    island_yes = {k for k, v in islands.items() if v["island_country"] == "yes"}
    reports["island_crosscheck"] = {
        "curated_count": len(island_yes),
        "curated_unknown": sorted(k for k, v in islands.items() if v["island_country"] == "unknown"),
        "curated_not_tagged_in_wikidata": sorted(k for k in island_yes if not wd[k].get("island_instance")),
        "wikidata_tagged_not_curated": sorted(k for k in wd if wd[k].get("island_instance") and k not in island_yes),
    }
    wd_members = crosscheck["members"]
    reports["membership_crosscheck"] = {
        fact: {
            "curated_count": len(rows),
            "curated_not_in_wikidata": sorted(k for k in rows if k not in wd_members.get(key, [])),
            "wikidata_not_curated": sorted(k for k in wd_members.get(key, []) if k not in rows),
        }
        for fact, key, rows in (
            ("oecd_member", "oecd", curated_sets["oecd_member"]),
            ("arab_league_member", "arab_league", curated_sets["arab_league_member"]),
            ("oic_member", "oic", curated_sets["oic_member"]),
        )
    }
    gov = crosscheck["form_of_government"]
    wd_monarchy = {k for k, v in gov.items() if any("monarchy" in g.lower() for g in v)}
    reports["monarchy_crosscheck"] = {
        "curated_count": len(curated_sets["monarchy"]),
        "curated_not_tagged_in_wikidata": sorted(k for k in curated_sets["monarchy"] if k not in wd_monarchy),
        "wikidata_tagged_not_curated": sorted(k for k in wd_monarchy if k not in curated_sets["monarchy"]),
    }
    reports["census_matches"] = {iso: census[iso]["unsd_name"] for iso in sorted(census)}
    return KnowledgeBase(entities=entities, reference_year=ref_year, census_window=window, reports=reports)
