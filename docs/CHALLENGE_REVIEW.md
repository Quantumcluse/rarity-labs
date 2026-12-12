# Challenge review: countries content pack v1

Pack version 1.1.0 · sha256 `b4a121cf0afe48afb0012d67e7500d942fc110a5c892e68e5a135fbe23b58457`

## Outcome

- Candidate triples evaluated (three reagents from three different fact families): **7033**
- Passed every validation check: **885** (of which 211 have a non-empty centre)
- Shipped after the variety rules: **20** (target 20)

### How the target was reached

Validation and the variety rules are unchanged from pack 1.0. The centre must hold 2-8 answers or be certified empty, and Null-centre designs stay capped at 40% of the target.
Pack 1.0 shipped 11 challenges because only 14 validated candidates had a non-empty centre. Pack 1.1 adds new
fact families (see *Fact families added in pack 1.1*). They create overlaps that cut across continents, so 211 validated candidates now have a non-empty centre.
The 11 approved challenges from pack 1.0 ship first and unchanged: same ids, regions and difficulty labels.
New challenges are chosen around them under the same variety rules.

## Rejection reasons (a candidate can fail several checks)

| Check | Candidates failing |
|---|---|
| N VOID entities | 1943 |
| two-circle region BC holds N | 1852 |
| two-circle region AC holds N | 1736 |
| two-circle region AB holds N | 1616 |
| N empty regions | 1159 |
| centre holds N | 1134 |
| evenness N | 960 |
| N Rare-or-rarer answers over N regions | 576 |
| single region B holds N | 513 |
| single region C holds N | 356 |
| single region A holds N | 339 |
| reagents too correlated | 229 |
| regions BC are empty but a VOID entity could belong there | 188 |
| centre is empty but not certified empty | 149 |
| farming one two-circle region earns N of the best strategy | 140 |
| regions ABC are empty but a VOID entity could belong there | 140 |
| regions AC are empty but a VOID entity could belong there | 101 |
| regions AB are empty but a VOID entity could belong there | 87 |
| N valid answers in total | 21 |
| regions A are empty but a VOID entity could belong there | 18 |
| regions B are empty but a VOID entity could belong there | 5 |
| regions AC,ABC are empty but a VOID entity could belong there | 5 |
| regions AB,ABC are empty but a VOID entity could belong there | 4 |
| regions AB,BC are empty but a VOID entity could belong there | 4 |
| regions AC,BC are empty but a VOID entity could belong there | 3 |
| regions AB,AC are empty but a VOID entity could belong there | 2 |
| regions C are empty but a VOID entity could belong there | 1 |

## Reagents and their data clarity

A reagent is usable only if at most 4 pool entities are VOID for it (its threshold sits where the data is clear).

| Reagent | True | VOID | Usable |
|---|---|---|---|
| In Africa | 54 | 0  | yes |
| In Asia | 48 | 0  | yes |
| In Europe | 44 | 0  | yes |
| In the Americas | 35 | 0  | yes |
| In Oceania | 14 | 0  | yes |
| Landlocked | 44 | 0  | yes |
| Capital south of the Equator | 37 | 6 (ECU, GAB, IDN, NRU, STP, UGA) | no |
| Drives on the left | 54 | 0  | yes |
| Island country | 46 | 1 (AUS) | yes |
| EU member | 27 | 0  | yes |
| NATO member | 32 | 0  | yes |
| Commonwealth member | 56 | 0  | yes |
| Uses the euro | 26 | 0  | yes |
| Population shrinking | 32 | 14 (BRB, ESP, EST, GEO, HUN, JAM, KOR, LBN, PRT, SDN, SVK, SVN, THA, URY) | no |
| Population growing 2%+ a year | 44 | 9 (COM, ERI, IRQ, KEN, NGA, STP, SYC, TJK, UZB) | no |
| In South America | 12 | 0  | yes |
| In the Caribbean | 13 | 0  | yes |
| In Central America | 8 | 0  | yes |
| In Western Africa | 16 | 0  | yes |
| In Eastern Africa | 18 | 0  | yes |
| In Western Asia | 18 | 0  | yes |
| In South-Eastern Asia | 11 | 0  | yes |
| In Southern Asia | 9 | 0  | yes |
| In Northern Europe | 10 | 0  | yes |
| In Southern Europe | 15 | 0  | yes |
| In Eastern Europe | 10 | 0  | yes |
| In Western Europe | 9 | 0  | yes |
| Population under 1 million | 37 | 1 (FJI) | yes |
| Population under 2 million | 46 | 5 (GNB, GNQ, LVA, MKD, SVN) | no |
| Population under 3 million | 55 | 9 (ALB, ARM, BIH, ERI, JAM, LTU, MDA, NAM, QAT) | no |
| Population under 4 million | 65 | 4 (ERI, GEO, HRV, LBN) | yes |
| Population under 5 million | 68 | 11 (CAF, CRI, ERI, IRL, KWT, LBN, LBR, MRT, NZL, OMN, PSE) | no |
| Population under 10 million | 95 | 15 (ARE, AUT, AZE, BLR, CZE, GRC, HND, HUN, ISR, LBN, PNG, PRT, SWE, TGO, TJK) | no |
| Population 20 million or more | 60 | 10 (CHL, GTM, KAZ, MWI, NLD, ROU, SEN, SOM, TCD, ZMB) | no |
| Population 30 million or more | 45 | 9 (AFG, CIV, CMR, MDG, NPL, SOM, UKR, UZB, VEN) | no |
| Population 40 million or more | 34 | 9 (AFG, AGO, CAN, IRQ, MAR, POL, UKR, UZB, YEM) | no |
| Population 50 million or more | 26 | 12 (AFG, ARG, COL, DZA, ESP, IRQ, KOR, MMR, SDN, UGA, UKR, UZB) | no |
| Population 100 million or more | 14 | 3 (COD, IRN, VNM) | yes |
| Population 200 million or more | 6 | 2 (BRA, COD) | yes |
| 100+ people per km² | 82 | 19 (AFG, ALB, ARM, CIV, CRI, CUB, ESP, HND, HUN, IRQ, KEN, KHM, MDA, MYS, SEN, SVN, TLS, UKR, UZB) | no |
| 150+ people per km² | 58 | 12 (ARE, CHN, CYP, CZE, DNK, FSM, GHA, IDN, IRQ, THA, TON, UZB) | no |
| 200+ people per km² | 48 | 7 (ATG, IRQ, ITA, KIR, MHL, NPL, PRK) | no |
| 300+ people per km² | 26 | 9 (GBR, KWT, LCA, PAK, SLV, SYC, TTO, TUV, VNM) | no |
| 500+ people per km² | 13 | 6 (BDI, COM, IND, KOR, LBN, NLD) | no |
| Fewer than 10 people per km² | 13 | 1 (GAB) | yes |
| Fewer than 25 people per km² | 32 | 8 (BRA, CHL, ERI, PER, PNG, SOM, SWE, VUT) | no |
| Fewer than 50 people per km² | 52 | 13 (AFG, COD, COL, DJI, ERI, FJI, GEO, LTU, MDG, MNE, SOM, UKR, ZAF) | no |
| Median age 35 or over | 59 | 11 (ARM, ATG, BHS, CHL, CRI, DMA, ISL, KNA, KWT, SGP, URY) | no |
| Median age 40 or over | 33 | 12 (BLR, CAN, CHN, GBR, MKD, MLT, MNE, NOR, RUS, SWE, THA, UKR) | no |
| Median age 45 or over | 6 | 8 (BGR, BIH, DEU, ESP, GRC, HRV, KOR, LIE) | no |
| Median age under 18 | 8 | 26 (AFG, BEN, BFA, CIV, CMR, COD, COG, ERI, ETH, GIN, GMB, GNB, IRQ, LBR, MDG, MRT, MWI, NGA, SDN, SOM, SSD, TGO, TZA, YEM, ZMB, ZWE) | no |
| Median age under 20 | 32 | 20 (COM, ERI, GHA, GNQ, IRQ, KEN, MHL, NAM, NRU, PAK, PSE, RWA, SEN, SLB, SLE, STP, TLS, TON, VUT, WSM) | no |
| Median age under 25 | 64 | 15 (BGD, BLZ, BOL, DJI, EGY, GUY, JOR, KGZ, KHM, LAO, NIC, NPL, PHL, TUV, UZB) | no |
| High-income economy | 64 | 1 (VAT) | yes |
| Upper-middle-income economy | 58 | 1 (VAT) | yes |
| Lower-middle-income economy | 47 | 1 (VAT) | yes |
| Low-income economy | 25 | 1 (VAT) | yes |
| Fertility rate under 1.5 | 32 | 33 (ARG, ATG, BIH, BTN, CHE, CPV, CUB, CZE, DEU, DMA, DNK, GBR, GRD, HRV, HUN, IRL, ISL, KNA, KWT, LIE, MDV, MKD, MYS, NLD, NOR, PRT, RUS, SRB, SVK, SVN, SWE, TTO, URY) | no |
| Fertility below replacement (under 2.1) | 97 | 9 (BGD, BLZ, IDN, LBN, MCO, MMR, PAN, SYC, VEN) | no |
| Fertility rate 3 or more | 53 | 5 (IRQ, KAZ, MHL, PNG, TJK) | no |
| Fertility rate 4 or more | 24 | 6 (ERI, ETH, GMB, GNQ, LBR, MDG) | no |
| Life expectancy 80 or more | 38 | 9 (ALB, CRI, CZE, EST, KWT, LBN, OMN, PAN, USA) | no |
| Life expectancy 75 or more | 75 | 21 (ARM, AZE, BGD, BGR, BHS, BLR, BRA, BRN, GEO, GRD, IRQ, KAZ, LBN, MAR, MEX, MUS, NIC, ROU, UKR, UZB, VNM) | no |
| Life expectancy under 70 | 58 | 14 (BWA, ERI, GUY, IRQ, KHM, LBY, NPL, PHL, PLW, SLB, STP, TKM, UZB, YEM) | no |
| Life expectancy under 65 | 24 | 10 (AFG, AGO, COG, DJI, GHA, GMB, GNB, HTI, PSE, SWZ) | no |
| More men than women | 52 | 36 (AFG, BEN, BFA, BOL, BWA, CMR, COD, COG, DMA, ECU, ERI, ETH, GHA, GMB, GRD, IDN, IRQ, ISR, KOR, LBR, MDG, MMR, MNG, MUS, PAN, PHL, PRY, SLE, SOM, SUR, SVN, SYR, TCD, TUR, USA, UZB) | no |
| 105+ men per 100 women | 18 | 7 (AND, DZA, ISL, MHL, SLB, TUV, VCT) | no |
| Area 1 million km² or more | 27 | 2 (EGY, MRT) | yes |
| Area 500,000 km² or more | 51 | 4 (CMR, ESP, THA, TKM) | yes |
| Area under 100,000 km² | 86 | 3 (ARE, ISL, KOR) | yes |
| Area under 50,000 km² | 67 | 3 (BIH, CRI, SVK) | yes |
| Area under 10,000 km² | 34 | 1 (LBN) | yes |
| Area under 1,000 km² | 24 | 1 (STP) | yes |
| Forest covers 60%+ of the land | 24 | 9 (BRA, COD, CRI, FJI, MNE, SVN, SYC, VAT, ZMB) | no |
| Forest covers 50%+ of the land | 46 | 9 (AGO, BHS, BOL, ECU, GRD, IDN, RUS, TZA, VAT) | no |
| Forest covers 30%+ of the land | 99 | 7 (BEN, GHA, ITA, POL, ROU, TUR, VAT) | no |
| Forest covers under 10% of the land | 35 | 15 (ARM, BDI, ERI, IRL, MDA, MLI, MNG, NAM, NLD, SDN, SSD, UGA, URY, UZB, VAT) | no |
| Forest covers under 5% of the land | 24 | 11 (ARE, BHR, IRN, ISR, KEN, KGZ, PAK, TJK, TKM, TUN, VAT) | no |
| Monarchy | 43 | 0  | yes |
| OECD member | 38 | 0  | yes |
| Arab League member | 22 | 0  | yes |
| OIC member | 57 | 0  | yes |

## Shipped challenges

Farming check: the 'farm one' strategy dumps the largest two-circle region, then easy single-circle answers;
it must earn less than 80% of the best strategy for regular and expert player models.

| ID | Status | Reagents | Difficulty | Region counts A/B/C/AB/AC/BC/ABC | VOID | Empty (certified) | Evenness | Rare+ | Farm ratio reg/exp |
|---|---|---|---|---|---|---|---|---|---|
| EXP-01 | approved (1.0) | Landlocked · Drives on the left · In Eastern Africa | easy | 31/40/5/5/4/5/4 | 0 | - | 0.754 | 38 | 0.41 / 0.32 |
| EXP-02 | approved (1.0) | Landlocked · Uses the euro · Population under 1 million | easy | 36/17/28/2/2/3/4 | 1 | - | 0.748 | 37 | 0.31 / 0.24 |
| EXP-03 | approved (1.0) | In Africa · Landlocked · Commonwealth member | easy | 24/28/35/9/14/0/7 | 0 | BC | 0.847 | 55 | 0.49 / 0.37 |
| EXP-04 | approved (1.0) | In Africa · Drives on the left · Fewer than 10 people per km² | medium | 36/37/5/12/3/3/2 | 1 | - | 0.739 | 49 | 0.60 / 0.58 |
| EXP-05 | approved (1.0) | In the Americas · NATO member · Population under 1 million | medium | 22/27/23/2/11/3/0 | 1 | ABC | 0.782 | 32 | 0.59 / 0.77 |
| EXP-06 | approved (1.0) | In Asia · Landlocked · Fewer than 10 people per km² | hard | 36/30/9/10/0/2/2 | 1 | AC | 0.709 | 21 | 0.59 / 0.55 |
| EXP-07 | approved (1.0) | Landlocked · EU member · In Southern Europe | medium | 34/15/3/5/5/7/0 | 0 | ABC | 0.735 | 17 | 0.53 / 0.54 |
| EXP-08 | approved (1.0) | In Asia · Drives on the left · Population 100 million or more | easy | 29/39/7/10/2/0/5 | 3 | BC | 0.723 | 27 | 0.43 / 0.47 |
| EXP-09 | approved (1.0) | In Africa · Island country · EU member | hard | 48/37/24/6/0/3/0 | 1 | AC, ABC | 0.667 | 54 | 0.57 / 0.70 |
| EXP-10 | approved (1.0) | Drives on the left · In the Caribbean · Population under 1 million | medium | 30/3/16/2/13/0/8 | 1 | BC | 0.763 | 31 | 0.50 / 0.33 |
| EXP-11 | approved (1.0) | NATO member · Commonwealth member · In Western Africa | hard | 30/49/11/2/0/5/0 | 0 | AC, ABC | 0.61 | 39 | 0.44 / 0.61 |
| EXP-12 | new (1.1) | Commonwealth member · Lower-middle-income economy · OIC member | easy | 30/15/28/12/9/15/5 | 1 | - | 0.927 | 52 | 0.52 / 0.60 |
| EXP-13 | new (1.1) | Upper-middle-income economy · Monarchy · OIC member | easy | 35/24/34/8/13/8/2 | 1 | - | 0.867 | 41 | 0.50 / 0.52 |
| EXP-14 | new (1.1) | Island country · Monarchy · OECD member | easy | 28/18/24/13/2/8/3 | 1 | - | 0.867 | 25 | 0.43 / 0.60 |
| EXP-15 | new (1.1) | Drives on the left · High-income economy · OIC member | medium | 29/41/41/15/8/6/2 | 1 | - | 0.84 | 48 | 0.56 / 0.59 |
| EXP-16 | new (1.1) | Uses the euro · Area under 1,000 km² · Monarchy | easy | 17/10/27/2/4/9/3 | 1 | - | 0.84 | 19 | 0.38 / 0.44 |
| EXP-17 | new (1.1) | Commonwealth member · Area under 10,000 km² · Monarchy | medium | 24/8/17/12/12/6/8 | 1 | - | 0.948 | 37 | 0.52 / 0.33 |
| EXP-18 | new (1.1) | Population under 1 million · Lower-middle-income economy · Monarchy | medium | 16/36/21/4/14/5/2 | 2 | - | 0.84 | 43 | 0.61 / 0.61 |
| EXP-19 | new (1.1) | Low-income economy · Area 1 million km² or more · OIC member | medium | 9/15/35/2/10/6/4 | 3 | - | 0.827 | 29 | 0.57 / 0.49 |
| EXP-20 | new (1.1) | Commonwealth member · Fewer than 10 people per km² · High-income economy | medium | 37/6/46/2/13/2/3 | 2 | - | 0.714 | 37 | 0.55 / 0.62 |

## Distinct gameplay of the new challenges

Besides the variety rules (two challenges share at most one reagent), each new challenge is compared with every
other shipped challenge on its high-value answers, the countries in two or three circles, where most points are.
The overlap is the Jaccard index of those answer sets. The largest overlap between two approved pack 1.0 challenges is **0.50**,
and no new challenge may exceed it (checked by `tests/test_pack.py`).

| New challenge | Most similar shipped challenge | Overlap of 2+-circle answers | New fact family used |
|---|---|---|---|
| EXP-12 | EXP-03 | 0.27 | income, oic |
| EXP-13 | EXP-15 | 0.22 | income, monarchy, oic |
| EXP-14 | EXP-16 | 0.38 | monarchy, oecd |
| EXP-15 | EXP-20 | 0.42 | income, oic |
| EXP-16 | EXP-14 | 0.38 | area, monarchy |
| EXP-17 | EXP-10 | 0.49 | area, monarchy |
| EXP-18 | EXP-17 | 0.43 | income, monarchy |
| EXP-19 | EXP-03 | 0.21 | area, income, oic |
| EXP-20 | EXP-15 | 0.42 | income |

## Fact families added in pack 1.1

Each candidate family was checked for definition, coverage, provenance, licence and uncertainty before use.
Families whose thresholds are too uncertain stay in the knowledge base, but the existing usability rule keeps them out of challenges.

| Family | Fact | Source and licence | Coverage of the 195-country pool | Uncertainty handling | Usable reagents | Used in new challenges |
|---|---|---|---|---|---|---|
| income | World Bank income group (high, upper-middle, lower-middle, low) | World Bank API country metadata, current fiscal-year classification; CC BY 4.0 | 194 of 195 (the Holy See is not classified, so it is VOID) | An official classification, so exact by definition. It is revised every 1 July, so the pack records the snapshot date. | 4 of 4 | 6 |
| area | Surface area thresholds | World Bank AG.SRF.TOTL.K2 (FAO), 2024; CC BY 4.0 | 194 of 195 plus a documented Holy See override | VOID within ±5% of a threshold, which covers measurement differences and disputed territory. | 6 of 6 | 3 |
| monarchy | Head of state is a monarch | Curated list of 43 states; cross-checked with Wikidata P122 | 195 of 195 | Includes elective monarchies (Vatican City, Malaysia, UAE, Cambodia) and Andorra's co-principality. The curated basis column records each case. | 1 of 1 | 5 |
| oecd | OECD member | Curated from the OECD member list (38); cross-checked with Wikidata P463 | 195 of 195 | Membership is a matter of record. No accession since 2021. | 1 of 1 | 1 |
| arab_league | Arab League member | Curated (22; Syria readmitted 2023); cross-checked with Wikidata P463 | 195 of 195 | Membership is a matter of record. | 1 of 1 | 0 |
| oic | OIC member | Curated from oic-oci.org/en/members (57) | 195 of 195 | Membership is a matter of record. Wikidata has no current OIC memberships to compare. | 1 of 1 | 4 |
| fertility | Total fertility rate thresholds | UN WPP 2024, 2023 estimate; CC BY 3.0 IGO | 195 of 195 | VOID within ±0.1 children of a threshold (±0.3 without a recent census). Unusable at every tested threshold: too many countries sit near them. | 0 of 4 | 0 |
| life_expectancy | Life expectancy thresholds | UN WPP 2024, 2023 estimate | 195 of 195 | VOID within ±1 year (±3 without a recent census). Unusable at every tested threshold. | 0 of 4 | 0 |
| sex_ratio | Men per 100 women | UN WPP 2024, 2023 estimate | 195 of 195 | VOID within ±1 (±3 without a recent census). Unusable at every tested threshold. | 0 of 2 | 0 |
| forest | Forest cover thresholds | World Bank AG.LND.FRST.ZS (FAO FRA), 2024; CC BY 4.0 | 194 of 195 (the Holy See has no data, so it is VOID) | VOID within ±2 percentage points, because FAO revises estimates between assessments. Unusable at every tested threshold. | 0 of 5 | 0 |

Considered and not added: official languages (Wikidata P37 mixes de jure and de facto status), highest elevation
(Wikidata coverage and summit disputes vary), ASEAN and OPEC (too small and too close to a single region, and Wikidata
lists Australia in ASEAN and Angola in OPEC), and the African Union (almost identical to 'In Africa').


## Simulated average scores (player model, not a prediction)

| ID | Skill | single_spam | farm_one | hunter | balanced |
|---|---|---|---|---|---|
| EXP-01 | novice | 114.6 | 151.8 | 206.0 | 215.0 |
| EXP-01 | regular | 107.1 | 203.6 | 460.5 | 501.4 |
| EXP-01 | expert | 105.2 | 263.7 | 812.8 | 674.1 |
| EXP-02 | novice | 113.4 | 155.7 | 255.7 | 284.6 |
| EXP-02 | regular | 105.0 | 161.1 | 490.5 | 525.1 |
| EXP-02 | expert | 102.4 | 160.2 | 677.6 | 599.0 |
| EXP-03 | novice | 124.0 | 196.7 | 261.0 | 275.4 |
| EXP-03 | regular | 130.1 | 263.5 | 538.5 | 506.6 |
| EXP-03 | expert | 136.9 | 350.0 | 946.5 | 584.4 |
| EXP-04 | novice | 113.3 | 183.6 | 235.2 | 238.6 |
| EXP-04 | regular | 130.4 | 254.4 | 424.3 | 384.8 |
| EXP-04 | expert | 122.2 | 340.9 | 564.6 | 590.0 |
| EXP-05 | novice | 112.0 | 163.0 | 218.6 | 280.3 |
| EXP-05 | regular | 130.4 | 238.7 | 333.4 | 404.7 |
| EXP-05 | expert | 132.3 | 356.6 | 465.2 | 406.4 |
| EXP-06 | novice | 90.0 | 182.7 | 280.6 | 288.4 |
| EXP-06 | regular | 90.0 | 234.9 | 395.9 | 367.1 |
| EXP-06 | expert | 90.0 | 270.4 | 438.2 | 487.8 |
| EXP-07 | novice | 116.0 | 203.6 | 284.7 | 336.1 |
| EXP-07 | regular | 112.4 | 212.1 | 362.7 | 401.6 |
| EXP-07 | expert | 108.3 | 216.8 | 349.6 | 400.4 |
| EXP-08 | novice | 100.7 | 194.3 | 508.4 | 444.9 |
| EXP-08 | regular | 90.8 | 227.3 | 529.9 | 440.7 |
| EXP-08 | expert | 90.0 | 249.2 | 534.4 | 440.0 |
| EXP-09 | novice | 120.2 | 174.9 | 208.0 | 305.4 |
| EXP-09 | regular | 122.5 | 217.3 | 276.2 | 377.6 |
| EXP-09 | expert | 114.8 | 275.3 | 353.4 | 393.6 |
| EXP-10 | novice | 99.5 | 152.6 | 183.3 | 210.4 |
| EXP-10 | regular | 90.1 | 234.3 | 459.4 | 467.2 |
| EXP-10 | expert | 90.0 | 331.1 | 1012.7 | 722.6 |
| EXP-11 | novice | 92.5 | 134.6 | 161.1 | 236.3 |
| EXP-11 | regular | 90.0 | 149.5 | 200.7 | 342.6 |
| EXP-11 | expert | 90.0 | 237.4 | 289.0 | 388.1 |
| EXP-12 | novice | 122.7 | 200.5 | 447.2 | 469.9 |
| EXP-12 | regular | 116.8 | 256.2 | 475.8 | 495.4 |
| EXP-12 | expert | 108.2 | 354.4 | 592.0 | 495.3 |
| EXP-13 | novice | 99.2 | 209.5 | 361.8 | 373.6 |
| EXP-13 | regular | 90.2 | 249.8 | 382.1 | 500.3 |
| EXP-13 | expert | 90.0 | 274.3 | 399.0 | 530.8 |
| EXP-14 | novice | 120.3 | 204.2 | 425.5 | 418.0 |
| EXP-14 | regular | 118.8 | 220.6 | 409.8 | 512.3 |
| EXP-14 | expert | 112.1 | 314.5 | 466.5 | 524.2 |
| EXP-15 | novice | 109.8 | 222.2 | 341.1 | 351.9 |
| EXP-15 | regular | 128.6 | 256.2 | 369.1 | 453.3 |
| EXP-15 | expert | 123.8 | 301.0 | 401.7 | 507.1 |
| EXP-16 | novice | 119.6 | 175.3 | 296.9 | 341.1 |
| EXP-16 | regular | 109.1 | 196.4 | 504.4 | 510.9 |
| EXP-16 | expert | 105.2 | 294.9 | 671.5 | 568.6 |
| EXP-17 | novice | 120.2 | 213.2 | 352.8 | 320.5 |
| EXP-17 | regular | 140.2 | 246.3 | 453.2 | 477.2 |
| EXP-17 | expert | 126.5 | 313.6 | 939.3 | 700.0 |
| EXP-18 | novice | 123.9 | 180.8 | 218.5 | 225.2 |
| EXP-18 | regular | 117.9 | 278.0 | 453.7 | 396.2 |
| EXP-18 | expert | 141.6 | 375.2 | 592.2 | 614.2 |
| EXP-19 | novice | 116.3 | 198.2 | 302.5 | 294.4 |
| EXP-19 | regular | 124.2 | 256.0 | 445.1 | 418.7 |
| EXP-19 | expert | 140.2 | 329.2 | 675.4 | 596.6 |
| EXP-20 | novice | 121.3 | 204.1 | 397.3 | 366.4 |
| EXP-20 | regular | 119.1 | 236.8 | 429.6 | 420.3 |
| EXP-20 | expert | 108.6 | 313.8 | 422.4 | 503.5 |

## Generator settings used

```toml
[constraints]
single_min = 3
single_max = 60
double_min = 2
double_max = 15
centre_min = 2
centre_max = 8
allow_null_centre = True
max_empty_regions = 2
total_min = 35
max_void = 3
reagent_void_max = 4
evenness_min = 0.55
rare_plus_min = 4
rare_plus_regions_min = 2
mutual_information_max = 0.3
farm_ratio_max = 0.8
[selection]
target = 20
max_shared_reagents = 1
max_pair_uses = 1
max_reagent_uses = 5
max_family_uses = 10
max_null_centre_share = 0.4
restarts = 400
approved = ['landlocked+drives_left+eastern_africa', 'landlocked+euro+pop_lt_1m', 'africa+landlocked+commonwealth', 'africa+drives_left+sparse_lt_10', 'americas+nato+pop_lt_1m', 'asia+landlocked+sparse_lt_10', 'landlocked+eu+southern_europe', 'asia+drives_left+pop_ge_100m', 'africa+island+eu', 'drives_left+caribbean+pop_lt_1m', 'nato+commonwealth+western_africa']
[margins]
population_rel = 0.1
population_rel_low = 0.5
density_rel = 0.1
density_rel_low = 0.5
median_age_abs = 1.0
median_age_abs_low = 3.0
growth_abs = 0.1
growth_abs_low = 0.5
capital_lat_abs = 1.0
tfr_abs = 0.1
tfr_abs_low = 0.3
life_expectancy_abs = 1.0
life_expectancy_abs_low = 3.0
sex_ratio_abs = 1.0
sex_ratio_abs_low = 3.0
area_rel = 0.05
forest_abs = 2.0
[rarity]
anomaly_below = 5
exotic_below = 15
rare_below = 35
uncommon_below = 60
```

## Review

Reviewed during the build by the developer for correctness of reagent wording, region membership
(spot-checked against REGION_REPORT.md) and VOID reasons.
Owner sign-off: pending for the whole set. EXP-01 to EXP-11 are unchanged from pack 1.0; EXP-12 to EXP-20 are new in pack 1.1.

