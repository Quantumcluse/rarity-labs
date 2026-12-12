# Data policy: Geography (countries) pool, content pack 2.0

This file records every policy decision behind the Countries knowledge base. Generated evidence
(counts, hashes, cross-check results) is in `content/PROVENANCE.md` and `docs/CHALLENGE_REVIEW.md`.

## Pool (R1)

- **195 entries:** the 193 UN member states plus the two UN non-member observer states, the Holy See
  (shown as *Vatican City*) and the State of Palestine (shown as *Palestine*).
- Membership is cross-checked against the UN's member-state page (193 names) and Wikidata. Wikidata
  records Denmark's membership on the *Kingdom of Denmark* item; that difference is expected and documented.
- **Excluded by policy, never penalised:** Kosovo and Taiwan (not UN members or observers); Scotland, England,
  Wales, Northern Ireland, Greenland, the Faroe Islands, Puerto Rico, Hong Kong, Macau and similar non-sovereign
  parts; other non-member entities (Western Sahara, Somaliland, …); dissolved states (USSR, Yugoslavia, …).
  Typing one shows the reason and costs nothing. List: `pipeline/curated/policy_exclusions.csv`.

## Population and other UN figures (R2)

- One dataset: **UN World Population Prospects 2024**, file `WPP2024_TotalPopulationBySex.csv.gz` (and the
  matching Demographic Indicators file for median age and growth rate), **reference year 2023**: the last
  *estimate* year (2024 onwards are projections). File hashes are in `pipeline/data/snapshot/MANIFEST.json`.
- Values are used as published. **Moldova is not adjusted** for Transnistria.
- **Reliability rule:** an estimate is *low reliability* if the UN Statistics Division records no completed
  census between 2003 and 2023 (20 years up to the reference year). Censuses after 2023 (e.g. Uzbekistan,
  January 2026) cannot have informed WPP 2024 and do not count.
- **VOID margins:** a numeric fact within ±10% of a reagent threshold is VOID for that challenge
  (too close to call). For low-reliability estimates the margin is ±50%.
- **Eritrea** has no census on record, so its estimate (3.47 million) is low reliability. It is **VOID**
  near any population threshold within ±50% (e.g. "under 4 million"), and decisive far from one
  ("under 10 million"). It is never a policy exclusion.

## Landlocked (R3)

A country is landlocked if it has no coastline on the open ocean or on a sea connected to it.
**A Caspian-only coastline counts as landlocked**, applied consistently to Azerbaijan, Kazakhstan and
Turkmenistan. Russia and Iran have Caspian coasts *and* open-ocean coasts, so they are not landlocked.
The 44 countries are listed with a basis in `pipeline/curated/landlocked.csv`, cross-checked against Wikidata.

## Continents (R4)

UN M49 geographic regions, taken from the same WPP 2024 file: Africa, Asia, Europe, Americas
(Latin America and the Caribbean + Northern America), Oceania. Consequences players may notice:
Egypt is in Africa; Cyprus, Türkiye and the Caucasus are in Asia; Russia is in Europe.
M49 subregions (e.g. *Western Africa*, *Caribbean*) are also available as reagents.

## Other facts

| Fact | Source | Notes |
|---|---|---|
| Island country | `curated/island_countries.csv`, cross-checked with Wikidata Q112099 | Whole territory on islands; shared islands count (Haiti, Ireland, Timor-Leste…). Australia is unknown (continent vs island), so VOID. |
| EU / NATO / Commonwealth | Wikidata P463 (current) + documented overrides | Totals must equal 27 / 32 / 56 or the build fails. |
| Uses the euro | Wikidata P38 (current) + override (Zimbabwe) | Total must equal 26. |
| Drives on the left | Wikidata P1622 + override (Argentina, right since 1945) | |
| Capital south of the Equator | Wikidata P36 + P625 | VOID within 1° of the Equator or if official capitals straddle it. Not used in v1 (too many VOIDs). |
| Official languages (pack 2.0) | `curated/geography_v2.csv` (source per row); Wikidata P37 only as a cross-check | De jure national official status only. Wikidata's values were unreliable (e.g. Spanish for Antigua and Barbuda and the USA; Uruguay missing), so they are overridden by the curated list. Mali, Burkina Faso, Niger and Mauritania: French is not official (no). Unsettled cases (Eritrea for English; Mauritius and the Holy See for French) are VOID. |
| Seas and lines of latitude (pack 2.0) | `curated/geography_v2.csv`; Wikidata P206 cross-check (omissions only, no contradictions) | A coast on the sea itself or its arms. Disputed access (Israel and Jordan on the Red Sea) is VOID. A line counts if it crosses the territory, islands included; near misses (Chad, Tonga) are VOID. |
| Name facts (pack 2.0) | Derived from `curated/pool.csv` | Facts about the displayed English short name. |

Specialist families (income group, OECD, OIC, Arab League, demographics) stay in the knowledge base but are kept
out of ordinary play: only the approved experiments that use them ship, in the Archive-only Specialist collection.
The curated pools (Animals, Food, Everyday Objects) follow the rules in [CONTENT.md](CONTENT.md).

## Estimated rarity (R5)

Rarity is **estimated** from the median daily English Wikipedia pageviews (human traffic, 1 Dec 2025 –
30 Nov 2026), converted to a percentile within the pool: p = 100·(rank−1)/(N−1), rank 1 = fewest views,
ties share the average rank. Tiers: Anomaly p<5 · Exotic 5–15 · Rare 15–35 · Uncommon 35–60 · Common ≥60.
Pageviews measure article popularity, **not** how many players would recall an answer, and the game labels
every tier "est.". Observed discovery frequency needs player data and a backend; V2 has neither.

## Aliases, decoys and typos

- Aliases: display name, Wikidata label and English aliases, the English Wikipedia title, the UN name, and
  `curated/aliases.csv` (former names, abbreviations). Aliases shorter than 3 letters, initialisms and
  aliases containing digits are dropped unless curated. A display name always belongs to its own country.
- Ambiguous keys (`congo`, `korea`) ask the player to choose; no penalty.
- **Decoys** (`curated/decoys.csv`) are things that are definitely not countries (US states, cities,
  continents…). Only decoys cost time (−3 s). A decoy may not be within typo distance of any country
  alias, so a typo can never be punished; seven candidates were dropped by this rule (e.g. Siberia/Liberia).
