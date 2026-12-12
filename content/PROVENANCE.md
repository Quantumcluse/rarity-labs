# Provenance: countries content pack v1

Pack sha256 `a75c8bad5427b04729066a2647e8833a14c8c0d09a2a8f72fced4215318b2bcc` · snapshot set sha256 `b38650fb32668937dfba8bc1faafd4d723449b37b28abe08ac5cdbf339225cfe`

## Sources

| Source | Used for | Licence / terms | Retrieved | Hash |
|---|---|---|---|---|
| https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_TotalPopulationBySex.csv.gz | UN World Population Prospects 2024: total population and density, 2023 estimate (medium) | CC BY 3.0 IGO (stated in the WPP 2024 publications); cite: United Nations, DESA, Population Division (2024). World Population Prospects 2024. | 2026-12-11T19:55:03+00:00 | `66b84489fd7875b6` |
| https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz | UN WPP 2024: median age and growth rate, 2023 | as above | 2026-12-11T19:55:03+00:00 | `286ac36bb1415e2e` |
| https://www.un.org/en/about-us/member-states | List of the 193 UN member states (cross-check) | UN website terms of use; names only | 2026-12-11T19:45:14+00:00 | `7dff69cc8b331c50` |
| https://unstats.un.org/unsd/demographic-social/census/censusdates/ | Census dates for the reliability rule | UN website terms of use; dates only | 2026-12-11T19:50:11+00:00 | `787386e1257c7967` |
| https://query.wikidata.org/sparql | Wikidata IDs, labels, aliases, capitals, driving side, memberships, currency | CC0 | 2026-12-11T20:05:38+00:00 | `` |
| https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{title}/daily/{start}/{end} | Estimated rarity (familiarity proxy) | Wikimedia Analytics API; aggregate counts | 2026-12-11T19:48:57+00:00 | `` |
| https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz | UN WPP 2024: total fertility, life expectancy at birth, sex ratio, 2023 (pack 1.1) | CC BY 3.0 IGO, as above | 2026-12-12T01:58:37+00:00 | `286ac36bb1415e2e` |
| https://api.worldbank.org/v2/country?format=json&per_page=400 | World Bank income classification, current fiscal year (pack 1.1) | CC BY 4.0; World Bank Open Data | 2026-12-12T01:58:38+00:00 | `c9acf3932785191a` |
| https://api.worldbank.org/v2/country/all/indicator/AG.SRF.TOTL.K2?format=json&per_page=20000&mrnev=1 | Surface area, km² (FAO via World Bank, pack 1.1) | CC BY 4.0 | 2026-12-12T01:58:38+00:00 | `3e02256bc3424f74` |
| https://api.worldbank.org/v2/country/all/indicator/AG.LND.FRST.ZS?format=json&per_page=20000&mrnev=1 | Forest area, % of land (FAO FRA via World Bank, pack 1.1) | CC BY 4.0 | 2026-12-12T01:58:38+00:00 | `255c7a54f4eac6c1` |
| https://query.wikidata.org/sparql | Cross-check only: OECD, Arab League, OIC membership and form of government (pack 1.1) | CC0 | 2026-12-12T01:58:40+00:00 | `78906f5e16b3cad4` |

Committed snapshot files (sha256):

- `pageviews_enwiki.csv` `647715754178323fab4d8054fcf9cee622dceffa0fd0bcabb526ff1217ea0d9b`
- `un_member_states.txt` `3e57999615eb6ea9eb33c5e5a64fd3fbbf4b6a71cf604ad0b4743e62103acec1`
- `unsd_census_dates.csv` `f612c931d64ed5233796d1ed1baeac2579d5ebdcbf47d74d1ed9ceba160ace47`
- `wikidata_countries.json` `4eccb45cfd9d34faff24137fdc2c3873b9f54ba99783d814e6abf8d8a26576bd`
- `wikidata_crosscheck.json` `78906f5e16b3cad445315bedc564cd8e4be4bdc8aab7d0fe0d0b95b83b844b75`
- `wikidata_un_members.json` `b8bb9032a83658328231cf897362f4f1cd9a7da88bfc23b855d843533253bd01`
- `worldbank_countries.csv` `6b6c1ee92603a9dbeecad26c6d1b8f1ee0dc228812a3762164e72a0b30ce21eb`
- `wpp2024_indicators_2023.csv` `5fcb7a8f0d8efc822f27f8a45b636b9a1509d54233f6f878d997b456487fd489`
- `wpp2024_indicators_extra_2023.csv` `0aac4d1c2afbd943e976fdd6950b62cd86c56c57bbb646bf1a7e8c3a8e246295`
- `wpp2024_locations_2023.csv` `f107b77d3279a340baa15131685d2bca1c892663f8453df131b5dae65d2c9454`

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
- oecd_member: 38
- arab_league_member: 22
- oic_member: 57
- monarchy: 43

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

## Curated lists added in pack 1.1 (authoritative; Wikidata is a cross-check only)

- OECD members (`pipeline/curated/oecd_members.csv`): 38. Listed but missing from Wikidata P463: DNK, NLD. In Wikidata but not listed: none.
- Arab League members (`pipeline/curated/arab_league_members.csv`): 22. Listed but missing from Wikidata P463: none. In Wikidata but not listed: none.
- OIC members (`pipeline/curated/oic_members.csv`): 57. Listed but missing from Wikidata P463: AFG, ALB, ARE, AZE, BEN, BFA, BGD, BHR, BRN, CIV, CMR, COM, DJI, DZA, EGY, GAB, GIN, GMB, GNB, GUY, IDN, IRN, IRQ, JOR, KAZ, KGZ, KWT, LBN, LBY, MAR, MDV, MLI, MOZ, MRT, MYS, NER, NGA, OMN, PAK, PSE, QAT, SAU, SDN, SEN, SLE, SOM, SUR, SYR, TCD, TGO, TJK, TKM, TUN, TUR, UGA, UZB, YEM. In Wikidata but not listed: none.
- Monarchies (`pipeline/curated/monarchies.csv`, head of state is a monarch, hereditary or elective): 43. Listed but without a monarchy value in Wikidata P122: AND, BEL, GRD, JAM, JOR, PNG, SLB, TON, TUV. Tagged in Wikidata but not listed: none.
- Wikidata records no current OIC memberships and places Denmark's and the Netherlands' memberships on items other than
  the ISO-coded kingdom items, so these lists come from the organisations' own member pages (see the `source` column).

## Curated geography added in pack 2.0 (`pipeline/curated/geography_v2.csv`)

Accessible clues for ordinary play: coasts on five seas, the three main lines of latitude, and four official languages.
Each row names its source; uncertain rows are VOID in play (no answer is ever counted as a guess).

| Fact | Yes | Uncertain (VOID) |
|---|---|---|
| sea_med | 22 | none |
| sea_baltic | 9 | none |
| sea_black | 6 | none |
| sea_caspian | 5 | none |
| sea_red | 6 | ISR (coast only on the Gulf of Aqaba, an arm of the Red Sea); JOR (coast only on the Gulf of Aqaba, an arm of the Red Sea) |
| line_equator | 13 | none |
| line_cancer | 15 | TCD (the Tropic runs along Chad's northern border region; too close to call) |
| line_capricorn | 10 | TON (only outlying reefs reach the Tropic; too close to call) |
| lang_english | 58 | ERI (English is a working language; Eritrea has no de jure official language) |
| lang_french | 26 | MUS (no de jure official language; French may be used in parliament alongside English); VAT (Italian is the working language; French is used in diplomacy) |
| lang_spanish | 20 | none |
| lang_portuguese | 9 | none |

Notes on individual yes rows:

- AUS lang_english: de facto
- BIH sea_med: about 20 km of Adriatic coast at Neum
- DJI sea_red: coast on the Bab-el-Mandeb strait at the southern end of the Red Sea
- GBR lang_english: de facto
- MDV line_equator: the Equator runs through the Equatorial Channel between atolls
- NZL lang_english: de facto
- PSE sea_med: Gaza Strip coast
- STP line_equator: the Equator crosses the islet of Ilhéu das Rolas
- SVN sea_med: Adriatic coast (Gulf of Trieste)
- URY lang_spanish: de facto (no constitutional official language)
- USA lang_english: designated the official language by executive order in 2025; de facto national language

Name clues (`name_multiword`, `name_short`, `name_ia`, `name_land`) are derived from the English short name in `pipeline/curated/pool.csv`; they are facts about the displayed name, not about the country.

## Specialist collection

Experiments using age, arab_league, fertility, growth, income, life_expectancy, oecd, oic, sex_ratio facts are marked `collection: specialist`.
They stay playable from the Archive but never appear in PLAY. No new experiment may use these families.

## Overrides

| Country | Fact | From | To | Reason |
|---|---|---|---|---|
| ARG | drives_left | None | False | Wikidata P1622 lists both 'left' and 'right' without date qualifiers; the left value is historical. |
| NLD | eu_member | False | True | Wikidata records EU membership on the 'Netherlands' item (Q55) while ISO code NLD sits on the Kingdom item (Q29999). |
| NLD | nato_member | False | True | Wikidata records NATO membership on the Kingdom of the Netherlands differently from the ISO-coded item used here. |
| DNK | nato_member | False | True | Wikidata records NATO membership on the 'Kingdom of Denmark' item (Q756617), not on 'Denmark' (Q35). |
| GBR | commonwealth_member | False | True | The United Kingdom is a founding member; Wikidata's current membership statement is missing on the ISO-coded item. |
| ZWE | uses_euro | True | False | Zimbabwe's multi-currency regime permits foreign currencies; the euro is not its currency in the sense of the euro area or a euro-using state. |
| VAT | surface_area | None | 0.44 | The World Bank does not cover the Holy See. Either published figure is far below every area threshold, so the uncertainty cannot change any answer. |

## Aliases

833 normalised keys. Ambiguous keys (the player chooses): 'congo' → COD/COG, 'korea' → KOR/PRK.
 Dropped 140 raw aliases (too short, initialisms, digits, or another country's display name).

