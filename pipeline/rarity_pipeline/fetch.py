"""Network step: download public sources and write small, committed snapshots.

`build` never touches the network; it only reads pipeline/data/snapshot/ and pipeline/curated/.
Every download and every snapshot is hashed into snapshot/MANIFEST.json.
"""

from __future__ import annotations

import csv
import datetime as dt
import gzip
import hashlib
import html
import io
import json
import re
import statistics
import time
import urllib.parse

import httpx

from . import sources as S
from .paths import CURATED, RAW, SNAPSHOT

CLIENT_HEADERS = {"User-Agent": S.USER_AGENT}


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def sha256_file(path) -> str:
    return sha256_bytes(path.read_bytes())


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def _client() -> httpx.Client:
    return httpx.Client(headers=CLIENT_HEADERS, timeout=120, follow_redirects=True)


def _download(client: httpx.Client, url: str, dest, force: bool = False) -> dict:
    if force or not dest.exists():
        with client.stream("GET", url) as r:
            r.raise_for_status()
            with open(dest, "wb") as f:
                for chunk in r.iter_bytes():
                    f.write(chunk)
    return {"url": url, "file": dest.name, "sha256": sha256_file(dest), "bytes": dest.stat().st_size}


def pool_iso3() -> list[str]:
    with open(CURATED / "pool.csv", encoding="utf-8") as f:
        return [r["iso3"] for r in csv.DictReader(f)]


# --------------------------------------------------------------------------- WPP


def snapshot_wpp(client: httpx.Client) -> dict:
    pop_raw = _download(client, S.WPP_POPULATION, RAW / "WPP2024_TotalPopulationBySex.csv.gz")
    ind_raw = _download(client, S.WPP_INDICATORS, RAW / "WPP2024_Demographic_Indicators_Medium.csv.gz")
    year = str(S.WPP_REFERENCE_YEAR)
    keep_types = {"Country/Area", "Subregion", "Geographic region", "World"}

    rows = []
    with gzip.open(RAW / pop_raw["file"], "rt", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["Time"] == year and r["Variant"] == "Medium" and r["LocTypeName"] in keep_types:
                rows.append(
                    {
                        "loc_id": r["LocID"],
                        "iso3": r["ISO3_code"],
                        "loc_type": r["LocTypeName"],
                        "parent_id": r["ParentID"],
                        "location": r["Location"],
                        "pop_thousands": r["PopTotal"],
                        "density_per_km2": r["PopDensity"],
                    }
                )
    rows.sort(key=lambda r: int(r["loc_id"]))
    _write_csv(SNAPSHOT / "wpp2024_locations_2023.csv", rows)

    ind = []
    with gzip.open(RAW / ind_raw["file"], "rt", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["Time"] == year and r["LocTypeName"] == "Country/Area" and r["ISO3_code"]:
                ind.append(
                    {
                        "iso3": r["ISO3_code"],
                        "location": r["Location"],
                        "median_age": r["MedianAgePop"],
                        "growth_rate_pct": r["PopGrowthRate"],
                    }
                )
    ind.sort(key=lambda r: r["iso3"])
    _write_csv(SNAPSHOT / "wpp2024_indicators_2023.csv", ind)
    return {"wpp_population": pop_raw, "wpp_indicators": ind_raw}


# --------------------------------------------------------------------------- UN members


def snapshot_un_members(client: httpx.Client) -> dict:
    r = client.get(S.UN_MEMBER_STATES)
    r.raise_for_status()
    raw = RAW / "un_member_states.html"
    raw.write_bytes(r.content)
    names = []
    for h in re.findall(r"<h2[^>]*>(.*?)</h2>", r.text, re.S):
        name = html.unescape(re.sub(r"<.*?>", "", h)).strip()
        if name and name != "Search the United Nations":
            names.append(name)
    (SNAPSHOT / "un_member_states.txt").write_text("\n".join(names) + "\n", encoding="utf-8", newline="\n")
    return {"un_member_states": {"url": S.UN_MEMBER_STATES, "file": raw.name, "sha256": sha256_file(raw), "count": len(names)}}


# --------------------------------------------------------------------------- UNSD census dates


def parse_census_dates(text: str) -> list[dict]:
    def clean(s: str) -> str:
        return re.sub(r"\s+", " ", html.unescape(re.sub(r"<.*?>", "", s))).strip()

    def years_in(cell: str) -> list[int]:
        body = cell
        # strip leading markers such as "(3)", "(H)", "(P)", "(H) (12)"
        while True:
            stripped = re.sub(r"^\((?:[A-Z]|\d{1,2})\)\s*", "", body)
            if stripped == body:
                break
            body = stripped
        if body.startswith("(") or body in {"-", "", "..."}:
            return []  # planned censuses are written in parentheses
        return [int(y) for y in re.findall(r"\b(19\d\d|20\d\d)\b", body)]

    out: list[dict] = []
    for chunk in text.split('<div class="row">')[1:]:
        chunk = re.sub(r'<div class="headline">.*?</div>', "", chunk, flags=re.S)  # section headings
        cells = [clean(c) for c in re.findall(r'<div class="col-md-\d+"[^>]*>(.*?)</div>', chunk, re.S)]
        if len(cells) < 2:
            continue
        name, rounds = cells[0], (cells[1:6] + [""] * 5)[:5]
        if "Countries or areas" in name:
            continue
        if not name:
            # continuation row (the UNSD table splits some countries, e.g. Malta, over two rows)
            if out:
                prev = out[-1]
                for key, cell in zip(("round_1990", "round_2000", "round_2010", "round_2020", "round_2030"), rounds):
                    if cell:
                        prev[key] = (prev[key] + " ; " + cell).strip(" ;")
                prev["_years"] += [y for c in rounds for y in years_in(c)]
            continue
        notes = re.findall(r"\((\d+)\)", name)
        out.append(
            {
                "unsd_name": re.sub(r"\s*\(\d+\)", "", name).strip(),
                "footnotes": " ".join(notes),
                "round_1990": rounds[0],
                "round_2000": rounds[1],
                "round_2010": rounds[2],
                "round_2020": rounds[3],
                "round_2030": rounds[4],
                "_years": [y for c in rounds for y in years_in(c)],
            }
        )
    for r in out:
        years = r.pop("_years")
        r["completed_census_years"] = ";".join(str(y) for y in sorted(set(years)))
    return out


def snapshot_census(client: httpx.Client) -> dict:
    r = client.get(S.UNSD_CENSUS_DATES)
    r.raise_for_status()
    raw = RAW / "unsd_censusdates.html"
    raw.write_bytes(r.content)
    rows = parse_census_dates(r.text)
    _write_csv(SNAPSHOT / "unsd_census_dates.csv", rows)
    return {"unsd_census_dates": {"url": S.UNSD_CENSUS_DATES, "file": raw.name, "sha256": sha256_file(raw), "rows": len(rows)}}


# --------------------------------------------------------------------------- Wikidata


def _sparql(client: httpx.Client, query: str) -> list[dict]:
    r = client.post(
        S.WIKIDATA_SPARQL,
        data={"query": query},
        headers={"Accept": "application/sparql-results+json"},
    )
    r.raise_for_status()
    return r.json()["results"]["bindings"]


def snapshot_wikidata(client: httpx.Client) -> dict:
    codes = pool_iso3()
    values = " ".join(f'"{c}"' for c in codes)
    q_items = f"""
    SELECT ?iso3 ?item ?itemLabel ?enwiki ?un ?landlockedInstance ?islandInstance WHERE {{
      VALUES ?iso3 {{ {values} }}
      ?item wdt:P298 ?iso3 .
      OPTIONAL {{ ?enwiki schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }}
      BIND(EXISTS {{ ?item p:P463 ?m . ?m ps:P463 wd:{S.WD_UN} . FILTER NOT EXISTS {{ ?m pq:P582 ?e }} }} AS ?un)
      BIND(EXISTS {{ ?item wdt:P31 wd:{S.WD_LANDLOCKED_COUNTRY} }} AS ?landlockedInstance)
      BIND(EXISTS {{ ?item wdt:P31 wd:{S.WD_ISLAND_COUNTRY} }} AS ?islandInstance)
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
    }}"""
    items = _sparql(client, q_items)
    time.sleep(1)

    by_iso: dict[str, list[dict]] = {}
    for b in items:
        by_iso.setdefault(b["iso3"]["value"], []).append(b)

    chosen: dict[str, dict] = {}
    duplicates = {}
    for iso, cands in by_iso.items():
        if len(cands) > 1:
            duplicates[iso] = [c["item"]["value"].rsplit("/", 1)[1] for c in cands]
        # prefer an item with an English Wikipedia article and P31 country-like data: the
        # sovereign-state item usually carries the enwiki sitelink for the country article.
        cands.sort(key=lambda c: (("enwiki" not in c), c["un"]["value"] != "true", int(c["item"]["value"].rsplit("Q", 1)[1])))
        chosen[iso] = cands[0]

    qids = {iso: c["item"]["value"].rsplit("/", 1)[1] for iso, c in chosen.items()}
    qvalues = " ".join(f"wd:{q}" for q in qids.values())
    q_detail = f"""
    SELECT ?item ?alias ?capital ?capitalLabel ?coord ?drive ?driveLabel WHERE {{
      VALUES ?item {{ {qvalues} }}
      {{ ?item skos:altLabel ?alias . FILTER(LANG(?alias) = "en") }}
      UNION
      {{ ?item p:P36 ?cs . ?cs ps:P36 ?capital . FILTER NOT EXISTS {{ ?cs pq:P582 ?end }}
         OPTIONAL {{ ?capital wdt:P625 ?coord }} }}
      UNION
      {{ ?item wdt:P1622 ?drive . }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
    }}"""
    details = _sparql(client, q_detail)

    out: dict[str, dict] = {}
    qid_to_iso = {q: iso for iso, q in qids.items()}
    for iso, c in chosen.items():
        enwiki = c.get("enwiki", {}).get("value", "")
        out[iso] = {
            "iso3": iso,
            "member_of": [],
            "official_languages": [],
            "currencies": [],
            "qid": qids[iso],
            "label": c["itemLabel"]["value"],
            "enwiki_title": urllib.parse.unquote(enwiki.rsplit("/wiki/", 1)[1]).replace("_", " ") if enwiki else "",
            "un_member_wikidata": c["un"]["value"] == "true",
            "landlocked_instance": c["landlockedInstance"]["value"] == "true",
            "island_instance": c["islandInstance"]["value"] == "true",
            "aliases": [],
            "capitals": [],
            "driving_side": [],
        }
    caps: dict[str, dict[str, dict]] = {}
    for b in details:
        iso = qid_to_iso[b["item"]["value"].rsplit("/", 1)[1]]
        if "alias" in b:
            out[iso]["aliases"].append(b["alias"]["value"])
        if "capital" in b:
            cq = b["capital"]["value"].rsplit("/", 1)[1]
            entry = caps.setdefault(iso, {}).setdefault(cq, {"qid": cq, "label": b["capitalLabel"]["value"], "coords": []})
            if "coord" in b:
                m = re.match(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", b["coord"]["value"])
                if m:
                    pair = [round(float(m.group(2)), 4), round(float(m.group(1)), 4)]  # lat, lon
                    if pair not in entry["coords"]:
                        entry["coords"].append(pair)
        if "drive" in b:
            label = b["driveLabel"]["value"]
            if label not in out[iso]["driving_side"]:
                out[iso]["driving_side"].append(label)
    for iso, cmap in caps.items():
        out[iso]["capitals"] = sorted(cmap.values(), key=lambda c: c["qid"])
    for v in out.values():
        v["aliases"] = sorted(set(v["aliases"]))
        v["driving_side"] = sorted(v["driving_side"])

    # Memberships, official languages and currencies (current statements only: no end date)
    time.sleep(1)
    q_more = f"""
    SELECT ?item ?org ?lang ?langLabel ?cur ?curLabel WHERE {{
      VALUES ?item {{ {qvalues} }}
      {{ ?item p:P463 ?ms . ?ms ps:P463 ?org . FILTER NOT EXISTS {{ ?ms pq:P582 ?e1 }}
         VALUES ?org {{ wd:Q458 wd:Q7785 wd:Q7184 }} }}
      UNION
      {{ ?item p:P37 ?ls . ?ls ps:P37 ?lang . FILTER NOT EXISTS {{ ?ls pq:P582 ?e2 }} }}
      UNION
      {{ ?item p:P38 ?cs2 . ?cs2 ps:P38 ?cur . FILTER NOT EXISTS {{ ?cs2 pq:P582 ?e3 }} }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
    }}"""
    for b in _sparql(client, q_more):
        iso = qid_to_iso[b["item"]["value"].rsplit("/", 1)[1]]
        rec = out[iso]
        if "org" in b:
            rec.setdefault("member_of", []).append(b["org"]["value"].rsplit("/", 1)[1])
        if "lang" in b:
            rec.setdefault("official_languages", []).append(b["langLabel"]["value"])
        if "cur" in b:
            rec.setdefault("currencies", []).append(b["curLabel"]["value"])
    for v in out.values():
        for key in ("member_of", "official_languages", "currencies"):
            v[key] = sorted(set(v.get(key, [])))

    path = SNAPSHOT / "wikidata_countries.json"
    path.write_text(json.dumps({k: out[k] for k in sorted(out)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")

    # UN membership as recorded by Wikidata (used only as a cross-check of curated/pool.csv)
    q_un = f"""SELECT DISTINCT ?iso3 WHERE {{ ?item p:P463 ?st . ?st ps:P463 wd:{S.WD_UN} .
      FILTER NOT EXISTS {{ ?st pq:P582 ?end }} ?item wdt:P298 ?iso3 . }}"""
    time.sleep(1)
    un = sorted({b["iso3"]["value"] for b in _sparql(client, q_un)})
    (SNAPSHOT / "wikidata_un_members.json").write_text(json.dumps(un) + "\n", encoding="utf-8", newline="\n")
    return {
        "wikidata": {
            "url": S.WIKIDATA_SPARQL,
            "items": len(out),
            "iso3_with_multiple_items": duplicates,
            "un_members_recorded": len(un),
        }
    }


# --------------------------------------------------------------------------- pageviews


def snapshot_pageviews(client: httpx.Client) -> dict:
    wd = json.loads((SNAPSHOT / "wikidata_countries.json").read_text(encoding="utf-8"))
    with open(CURATED / "article_overrides.csv", encoding="utf-8") as f:
        overrides = {r["iso3"]: r["enwiki_title"] for r in csv.DictReader(f)}
    rows = []
    failures = []
    for iso in sorted(wd):
        title = overrides.get(iso, wd[iso]["enwiki_title"])
        if not title:
            failures.append(iso)
            continue
        url = S.PAGEVIEWS.format(
            title=urllib.parse.quote(title.replace(" ", "_"), safe=""), start=S.PAGEVIEW_START, end=S.PAGEVIEW_END
        )
        for attempt in range(5):
            r = client.get(url)
            if r.status_code == 429:
                time.sleep(2 ** attempt)
                continue
            break
        if r.status_code != 200:
            failures.append(iso)
            continue
        views = [item["views"] for item in r.json()["items"]]
        rows.append(
            {
                "iso3": iso,
                "article": title,
                "days": len(views),
                "median_daily_views": statistics.median(views) if views else "",
                "total_views": sum(views),
            }
        )
        time.sleep(0.15)  # stay far below any documented limit; one request at a time
    _write_csv(SNAPSHOT / "pageviews_enwiki.csv", rows)
    return {
        "pageviews": {
            "endpoint": S.PAGEVIEWS,
            "window": [S.PAGEVIEW_START, S.PAGEVIEW_END],
            "project": "en.wikipedia",
            "agent": "user",
            "articles": len(rows),
            "failures": failures,
        }
    }


# --------------------------------------------------------------------------- pack 1.1 fact families


def snapshot_wpp_extra(client: httpx.Client) -> dict:
    """Further WPP 2024 indicators (same raw file, same 2023 estimate year) in a separate snapshot,
    so the v1.0 snapshot files stay byte-identical."""
    ind_raw = _download(client, S.WPP_INDICATORS, RAW / "WPP2024_Demographic_Indicators_Medium.csv.gz")
    year = str(S.WPP_REFERENCE_YEAR)
    rows = []
    with gzip.open(RAW / ind_raw["file"], "rt", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["Time"] == year and r["LocTypeName"] == "Country/Area" and r["ISO3_code"]:
                rows.append(
                    {
                        "iso3": r["ISO3_code"],
                        "location": r["Location"],
                        "tfr": r["TFR"],
                        "life_expectancy": r["LEx"],
                        "sex_ratio": r["PopSexRatio"],
                    }
                )
    rows.sort(key=lambda r: r["iso3"])
    _write_csv(SNAPSHOT / "wpp2024_indicators_extra_2023.csv", rows)
    return {"wpp_indicators_extra": dict(ind_raw, columns=["TFR", "LEx", "PopSexRatio"], year=int(year))}


def snapshot_worldbank(client: httpx.Client) -> dict:
    pool = set(pool_iso3())
    meta_raw = _download(client, S.WB_COUNTRIES, RAW / "wb_countries.json", force=True)
    countries = json.loads((RAW / meta_raw["file"]).read_text(encoding="utf-8"))[1]
    income = {c["id"]: c["incomeLevel"]["id"] for c in countries}
    out = {"worldbank_countries": meta_raw}
    series = {}
    for code in (S.WB_SURFACE_AREA, S.WB_FOREST):
        raw = _download(client, S.WB_INDICATOR.format(code=code), RAW / f"wb_{code}.json", force=True)
        out[f"worldbank_{code}"] = raw
        data = json.loads((RAW / raw["file"]).read_text(encoding="utf-8"))[1]
        series[code] = {d["countryiso3code"]: (d["value"], d["date"]) for d in data if d["value"] is not None}
    rows = []
    for iso in sorted(pool):
        area = series[S.WB_SURFACE_AREA].get(iso, (None, ""))
        forest = series[S.WB_FOREST].get(iso, (None, ""))
        rows.append(
            {
                "iso3": iso,
                "income_group": income.get(iso) or "",
                "surface_area_km2": "" if area[0] is None else repr(float(area[0])),
                "surface_area_year": area[1],
                "forest_pct": "" if forest[0] is None else repr(float(forest[0])),
                "forest_year": forest[1],
            }
        )
    _write_csv(SNAPSHOT / "worldbank_countries.csv", rows)
    return out


def snapshot_wikidata_extra(client: httpx.Client) -> dict:
    """Wikidata view of the curated membership lists and P122 form of government, kept only as a
    cross-check: the curated lists in pipeline/curated are authoritative."""
    orgs = {S.WD_OECD: "oecd", S.WD_ARAB_LEAGUE: "arab_league", S.WD_OIC: "oic"}
    q = f"""SELECT ?iso3 ?org WHERE {{ VALUES ?org {{ {' '.join('wd:' + k for k in orgs)} }}
      ?item p:P463 ?ms . ?ms ps:P463 ?org . FILTER NOT EXISTS {{ ?ms pq:P582 ?e }} ?item wdt:P298 ?iso3 . }}"""
    pool = set(pool_iso3())
    members: dict[str, set[str]] = {v: set() for v in orgs.values()}
    for b in _sparql(client, q):
        iso = b["iso3"]["value"]
        if iso in pool:
            members[orgs[b["org"]["value"].rsplit("/", 1)[1]]].add(iso)
    q2 = """SELECT ?iso3 ?govLabel WHERE { ?item wdt:P298 ?iso3 . ?item wdt:P122 ?gov .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }"""
    gov: dict[str, set[str]] = {}
    for b in _sparql(client, q2):
        iso = b["iso3"]["value"]
        if iso in pool:
            gov.setdefault(iso, set()).add(b["govLabel"]["value"])
    out = {
        "members": {k: sorted(v) for k, v in sorted(members.items())},
        "form_of_government": {k: sorted(gov[k]) for k in sorted(gov)},
    }
    path = SNAPSHOT / "wikidata_crosscheck.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return {"wikidata_crosscheck": {"url": S.WIKIDATA_SPARQL, "file": path.name, "sha256": sha256_file(path)}}


# --------------------------------------------------------------------------- helpers


def _write_csv(path, rows: list[dict]) -> None:
    if not rows:
        raise RuntimeError(f"refusing to write empty snapshot {path.name}")
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    path.write_text(buf.getvalue(), encoding="utf-8", newline="\n")


def fetch_all(steps: list[str] | None = None) -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    SNAPSHOT.mkdir(parents=True, exist_ok=True)
    manifest_path = SNAPSHOT / "MANIFEST.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"sources": {}}
    todo = steps or ["wpp", "un", "census", "wikidata", "pageviews", "wpp_extra", "worldbank", "wikidata_extra"]
    with _client() as client:
        for step in todo:
            fn = {
                "wpp": snapshot_wpp,
                "un": snapshot_un_members,
                "census": snapshot_census,
                "wikidata": snapshot_wikidata,
                "pageviews": snapshot_pageviews,
                "wpp_extra": snapshot_wpp_extra,
                "worldbank": snapshot_worldbank,
                "wikidata_extra": snapshot_wikidata_extra,
            }[step]
            print(f"[fetch] {step} ...", flush=True)
            result = fn(client)
            for key, val in result.items():
                val["retrieved_at"] = _now()
                manifest["sources"][key] = val
    manifest["snapshot_files"] = {
        p.name: sha256_file(p) for p in sorted(SNAPSHOT.iterdir()) if p.name != "MANIFEST.json"
    }
    manifest_path.write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print("[fetch] snapshot manifest written", flush=True)
