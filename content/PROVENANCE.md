# Provenance: countries content pack v1

Pack sha256 `76c8ce8edeceaf3156f25155be7ebbd7f8d9820c49b98cb1e42532fde076445c` · snapshot set sha256 `d5e2b1ffb224144f29b20b2f591deed7548c8bf01401f2059710b4cb77e2df3c`

## Sources

| Source | Used for | Licence / terms | Retrieved | Hash |
|---|---|---|---|---|
| https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_TotalPopulationBySex.csv.gz | UN World Population Prospects 2024: total population and density, 2023 estimate (medium) | CC BY 3.0 IGO (stated in the WPP 2024 publications); cite: United Nations, DESA, Population Division (2024). World Population Prospects 2024. | 2026-12-11T19:55:03+00:00 | `66b84489fd7875b6` |
| https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz | UN WPP 2024: median age and growth rate, 2023 | as above | 2026-12-11T19:55:03+00:00 | `286ac36bb1415e2e` |
| https://www.un.org/en/about-us/member-states | List of the 193 UN member states (cross-check) | UN website terms of use; names only | 2026-12-11T19:45:14+00:00 | `7dff69cc8b331c50` |
| https://unstats.un.org/unsd/demographic-social/census/censusdates/ | Census dates for the reliability rule | UN website terms of use; dates only | 2026-12-11T19:50:11+00:00 | `787386e1257c7967` |
| https://query.wikidata.org/sparql | Wikidata IDs, labels, aliases, capitals, driving side, memberships, currency | CC0 | 2026-12-11T20:05:38+00:00 | `` |
| https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{title}/daily/{start}/{end} | Estimated rarity (familiarity proxy) | Wikimedia Analytics API; aggregate counts | 2026-12-11T19:48:57+00:00 | `` |

Committed snapshot files (sha256):

- `pageviews_enwiki.csv` `322ffb399aa8856f9b9617bf6867e753b0fc3b17f20664afb56716dd7c83a3ae`
- `un_member_states.txt` `d0b0a0db4c4c5f6737784d015438a8ebfbdec71f270858ce43c582ded2c690a1`
- `unsd_census_dates.csv` `81246f31731627d11578e48aa6ff1ad0efd28578db122e09070319fbfabcb50e`
- `wikidata_countries.json` `69a5511b94170dc001b0ff0acc2847ff43e7b295f0382f017f63cb5e60f38143`
- `wikidata_un_members.json` `1c0449250172af430df297c750345f793075963c047fef62cbd0b5b8214ca253`
- `wpp2024_indicators_2023.csv` `87bfa7a0dc186719e6cc9af348b7004e90df4af7e909dc183a88071943983416`
- `wpp2024_locations_2023.csv` `dc680cd644d71af702fdc19c299a591715fb19caa2f022cba21ad832d7429c0e`

## Pool (R1)

- 193 UN member states (UN member-state page lists 193) and observers PSE, VAT.
- Wikidata records UN membership for every member except Denmark, whose membership sits on the 'Kingdom of Denmark' item; documented, not an error in the pool.
- Kosovo and Taiwan are excluded by pool policy; Scotland, Greenland and others are policy exclusions (no penalty). See `pipeline/curated/policy_exclusions.csv`.

## Fact totals checked against official counts

- eu_member: 27
- nato_member: 32
- commonwealth_member: 56
- uses_euro: 26
- landlocked: 44
- island: 46

## Population reliability (R2, correction 1)

WPP 2024 estimates are *low reliability* when UNSD records no completed census in 2003-2023.
Low-reliability numeric facts are VOID within ±50% of a threshold (normal facts: ±10%).

| Country | Last completed census up to 2023 |
|---|---|
| Afghanistan | none on record |
| DR Congo | none on record |
| Eritrea | none on record |
| Iraq | 1997 |
| Lebanon | none on record |
| Somalia | 1987 |
| Ukraine | 2001 |
| Uzbekistan | 1989 |

Eritrea: WPP 2024 estimate 3.47M (2023); no census on record → low reliability → VOID near any population threshold within ±50%, never a policy exclusion.

## Curated facts and cross-checks

- Landlocked (definition R3, Caspian-only coasts count as landlocked): 44 countries. Listed but not tagged 'landlocked country' in Wikidata: AND, ARM, AZE, LIE, PRY, RWA, UZB. Tagged in Wikidata but not listed: none.
- Island countries (whole territory on islands): 46; unknown: AUS. Not tagged in Wikidata: BHS, BRN, CYP, MLT. Tagged but not listed: none.

## Overrides

| Country | Fact | From | To | Reason |
|---|---|---|---|---|
| ARG | drives_left | None | False | Wikidata P1622 lists both 'left' and 'right' without date qualifiers; the left value is historical. |
| NLD | eu_member | False | True | Wikidata records EU membership on the 'Netherlands' item (Q55) while ISO code NLD sits on the Kingdom item (Q29999). |
| NLD | nato_member | False | True | Wikidata records NATO membership on the Kingdom of the Netherlands differently from the ISO-coded item used here. |
| DNK | nato_member | False | True | Wikidata records NATO membership on the 'Kingdom of Denmark' item (Q756617), not on 'Denmark' (Q35). |
| GBR | commonwealth_member | False | True | The United Kingdom is a founding member; Wikidata's current membership statement is missing on the ISO-coded item. |
| ZWE | uses_euro | True | False | Zimbabwe's multi-currency regime permits foreign currencies; the euro is not its currency in the sense of the euro area or a euro-using state. |

## Aliases

833 normalised keys. Ambiguous keys (the player chooses): 'congo' → COD/COG, 'korea' → KOR/PRK.
 Dropped 140 raw aliases (too short, initialisms, digits, or another country's display name).

