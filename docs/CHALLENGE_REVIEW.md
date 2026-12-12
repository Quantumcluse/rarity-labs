# Challenge review: countries content pack v1

Pack version 2.0.0 · sha256 `a75c8bad5427b04729066a2647e8833a14c8c0d09a2a8f72fced4215318b2bcc`

## Outcome

- Candidate triples evaluated (three reagents from three different fact families): **23190**
- Passed every validation check: **2775** (of which 596 have a non-empty centre)
- Shipped after the variety rules: **57** (target 60)
- Core collection (eligible for PLAY): **50**; Specialist collection (Archive only): **7**

### Why fewer than the target of 60

Validation was not relaxed to reach the target. The binding rule is the approved centre size: the centre must
hold 2-8 answers, or be certified empty (a Null design). Only 596 validated candidates have a non-empty centre.
Null-centre designs are capped at 40% of the shipped set, because if most centres were empty a blind
Null claim on the centre would have positive expected value (EV = 60 x (2p - 1)) and reward guessing over knowledge.

## Rejection reasons (a candidate can fail several checks)

| Check | Candidates failing |
|---|---|
| evenness N | 5987 |
| N empty regions | 5921 |
| two-circle region AB holds N | 5359 |
| two-circle region BC holds N | 5259 |
| two-circle region AC holds N | 4958 |
| N VOID entities | 4696 |
| centre holds N | 2905 |
| N Rare-or-rarer answers over N regions | 2017 |
| single region B holds N | 1569 |
| single region C holds N | 1198 |
| single region A holds N | 974 |
| N valid answers in total | 962 |
| regions BC are empty but a VOID entity could belong there | 689 |
| farming one two-circle region earns N of the best strategy | 435 |
| centre is empty but not certified empty | 415 |
| regions AB are empty but a VOID entity could belong there | 399 |
| reagents too correlated | 394 |
| regions AC are empty but a VOID entity could belong there | 387 |
| regions ABC are empty but a VOID entity could belong there | 368 |
| regions A are empty but a VOID entity could belong there | 33 |
| regions AC,ABC are empty but a VOID entity could belong there | 24 |
| regions AC,BC are empty but a VOID entity could belong there | 17 |
| regions C are empty but a VOID entity could belong there | 15 |
| regions AB,ABC are empty but a VOID entity could belong there | 13 |
| regions AB,AC are empty but a VOID entity could belong there | 12 |
| regions AB,BC are empty but a VOID entity could belong there | 11 |
| regions BC,ABC are empty but a VOID entity could belong there | 8 |
| regions B are empty but a VOID entity could belong there | 7 |
| regions AB,AC,ABC are empty but a VOID entity could belong there | 2 |
| regions C,AC are empty but a VOID entity could belong there | 2 |
| regions B,BC are empty but a VOID entity could belong there | 2 |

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
| Mediterranean coast | 22 | 0  | yes |
| Baltic Sea coast | 9 | 0  | yes |
| Black Sea coast | 6 | 0  | yes |
| Caspian Sea coast | 5 | 0  | yes |
| Red Sea coast | 6 | 2 (ISR, JOR) | yes |
| Crossed by the Equator | 13 | 0  | yes |
| Crossed by the Tropic of Cancer | 15 | 1 (TCD) | yes |
| Crossed by the Tropic of Capricorn | 10 | 1 (TON) | yes |
| English is an official language | 58 | 1 (ERI) | yes |
| French is an official language | 26 | 2 (MUS, VAT) | yes |
| Spanish is an official language | 20 | 0  | yes |
| Portuguese is an official language | 9 | 0  | yes |
| Name of two or more words | 34 | 0  | yes |
| Name of 4 letters or fewer | 10 | 0  | yes |
| Name ends in -ia | 39 | 0  | yes |
| Name contains 'land' | 10 | 0  | yes |

## Shipped challenges

Farming check: the 'farm one' strategy dumps the largest two-circle region, then easy single-circle answers;
it must earn less than 80% of the best strategy for regular and expert player models.

| ID | Status | Collection | Reagents | Difficulty | Region counts A/B/C/AB/AC/BC/ABC | VOID | Empty (certified) | Evenness | Rare+ | Farm ratio reg/exp |
|---|---|---|---|---|---|---|---|---|---|---|
| EXP-01 | approved (1.0) | core | Landlocked · Drives on the left · In Eastern Africa | easy | 31/40/5/5/4/5/4 | 0 | - | 0.754 | 38 | 0.41 / 0.32 |
| EXP-02 | approved (1.0) | core | Landlocked · Uses the euro · Population under 1 million | easy | 36/17/28/2/2/3/4 | 1 | - | 0.748 | 37 | 0.31 / 0.24 |
| EXP-03 | approved (1.0) | core | In Africa · Landlocked · Commonwealth member | easy | 24/28/35/9/14/0/7 | 0 | BC | 0.847 | 55 | 0.49 / 0.37 |
| EXP-04 | approved (1.0) | core | In Africa · Drives on the left · Fewer than 10 people per km² | medium | 36/37/5/12/3/3/2 | 1 | - | 0.739 | 49 | 0.60 / 0.58 |
| EXP-05 | approved (1.0) | core | In the Americas · NATO member · Population under 1 million | medium | 22/27/23/2/11/3/0 | 1 | ABC | 0.782 | 32 | 0.59 / 0.77 |
| EXP-06 | approved (1.0) | core | In Asia · Landlocked · Fewer than 10 people per km² | hard | 36/30/9/10/0/2/2 | 1 | AC | 0.709 | 21 | 0.59 / 0.55 |
| EXP-07 | approved (1.0) | core | Landlocked · EU member · In Southern Europe | medium | 34/15/3/5/5/7/0 | 0 | ABC | 0.735 | 17 | 0.53 / 0.54 |
| EXP-08 | approved (1.0) | core | In Asia · Drives on the left · Population 100 million or more | easy | 29/39/7/10/2/0/5 | 3 | BC | 0.723 | 27 | 0.43 / 0.47 |
| EXP-09 | approved (1.0) | core | In Africa · Island country · EU member | hard | 48/37/24/6/0/3/0 | 1 | AC, ABC | 0.667 | 54 | 0.57 / 0.70 |
| EXP-10 | approved (1.0) | core | Drives on the left · In the Caribbean · Population under 1 million | medium | 30/3/16/2/13/0/8 | 1 | BC | 0.763 | 31 | 0.50 / 0.33 |
| EXP-11 | approved (1.0) | core | NATO member · Commonwealth member · In Western Africa | hard | 30/49/11/2/0/5/0 | 0 | AC, ABC | 0.61 | 39 | 0.44 / 0.61 |
| EXP-12 | approved (1.1) | specialist | Commonwealth member · Lower-middle-income economy · OIC member | easy | 30/15/28/12/9/15/5 | 1 | - | 0.927 | 52 | 0.52 / 0.60 |
| EXP-13 | approved (1.1) | specialist | Upper-middle-income economy · Monarchy · OIC member | easy | 35/24/34/8/13/8/2 | 1 | - | 0.867 | 41 | 0.50 / 0.52 |
| EXP-14 | approved (1.1) | specialist | Island country · Monarchy · OECD member | easy | 28/18/24/13/2/8/3 | 1 | - | 0.867 | 25 | 0.43 / 0.60 |
| EXP-15 | approved (1.1) | specialist | Drives on the left · High-income economy · OIC member | medium | 29/41/41/15/8/6/2 | 1 | - | 0.84 | 48 | 0.56 / 0.59 |
| EXP-16 | approved (1.1) | core | Uses the euro · Area under 1,000 km² · Monarchy | easy | 17/10/27/2/4/9/3 | 1 | - | 0.84 | 19 | 0.38 / 0.44 |
| EXP-17 | approved (1.1) | core | Commonwealth member · Area under 10,000 km² · Monarchy | medium | 24/8/17/12/12/6/8 | 1 | - | 0.948 | 37 | 0.52 / 0.33 |
| EXP-18 | approved (1.1) | specialist | Population under 1 million · Lower-middle-income economy · Monarchy | medium | 16/36/21/4/14/5/2 | 2 | - | 0.84 | 43 | 0.61 / 0.61 |
| EXP-19 | approved (1.1) | specialist | Low-income economy · Area 1 million km² or more · OIC member | medium | 9/15/35/2/10/6/4 | 3 | - | 0.827 | 29 | 0.57 / 0.49 |
| EXP-20 | approved (1.1) | specialist | Commonwealth member · Fewer than 10 people per km² · High-income economy | medium | 37/6/46/2/13/2/3 | 2 | - | 0.714 | 37 | 0.55 / 0.62 |
| EXP-21 | new (2.0) | core | In the Americas · Monarchy · Name of two or more words | medium | 21/27/18/5/5/7/4 | 0 | - | 0.876 | 33 | 0.52 / 0.34 |
| EXP-22 | new (2.0) | core | In Europe · Landlocked · Monarchy | easy | 22/27/28/10/8/3/4 | 0 | - | 0.871 | 27 | 0.45 / 0.43 |
| EXP-23 | new (2.0) | core | Landlocked · NATO member · Name ends in -ia | easy | 32/19/21/2/7/8/3 | 0 | - | 0.839 | 24 | 0.46 / 0.48 |
| EXP-24 | new (2.0) | core | Drives on the left · Area under 1,000 km² · Name of two or more words | medium | 32/6/19/11/7/3/4 | 1 | - | 0.846 | 35 | 0.53 / 0.43 |
| EXP-25 | new (2.0) | core | Commonwealth member · In Eastern Africa · Name ends in -ia | medium | 40/7/28/7/7/2/2 | 0 | - | 0.757 | 39 | 0.48 / 0.48 |
| EXP-26 | new (2.0) | core | Uses the euro · Mediterranean coast · Name ends in -ia | easy | 10/8/27/8/6/4/2 | 0 | - | 0.857 | 10 | 0.44 / 0.41 |
| EXP-27 | new (2.0) | core | Uses the euro · Area under 10,000 km² · Name of two or more words | medium | 19/19/24/5/0/8/2 | 1 | AC | 0.802 | 27 | 0.48 / 0.34 |
| EXP-28 | new (2.0) | core | In Asia · Area under 10,000 km² · Mediterranean coast | medium | 38/26/14/4/3/2/2 | 1 | - | 0.739 | 24 | 0.39 / 0.44 |
| EXP-29 | new (2.0) | core | Landlocked · Area under 50,000 km² · Name of two or more words | easy | 26/42/15/11/3/11/3 | 3 | - | 0.838 | 47 | 0.46 / 0.51 |
| EXP-30 | new (2.0) | core | In Europe · Area under 1,000 km² · Mediterranean coast | medium | 29/18/11/4/9/0/2 | 1 | BC | 0.777 | 16 | 0.49 / 0.49 |
| EXP-31 | new (2.0) | core | Area under 1,000 km² · English is an official language · Name ends in -ia | hard | 7/33/29/15/0/8/2 | 2 | AC | 0.775 | 37 | 0.68 / 0.64 |
| EXP-32 | new (2.0) | core | In Africa · Crossed by the Equator · French is an official language | medium | 31/6/8/4/15/0/3 | 2 | BC | 0.755 | 37 | 0.56 / 0.59 |
| EXP-33 | new (2.0) | core | In Oceania · Drives on the left · Monarchy | easy | 4/29/22/4/0/15/6 | 0 | AC | 0.787 | 29 | 0.50 / 0.51 |
| EXP-34 | new (2.0) | core | In Asia · Island country · Crossed by the Equator | hard | 38/34/9/8/0/2/2 | 1 | AC | 0.686 | 30 | 0.60 / 0.50 |
| EXP-35 | new (2.0) | core | In Africa · Area 1 million km² or more · Mediterranean coast | medium | 40/17/17/8/2/0/2 | 2 | BC | 0.716 | 35 | 0.53 / 0.56 |
| EXP-36 | new (2.0) | core | In Europe · Area under 10,000 km² · French is an official language | medium | 34/24/19/4/3/2/2 | 3 | - | 0.761 | 34 | 0.39 / 0.40 |
| EXP-37 | new (2.0) | core | EU member · Commonwealth member · Mediterranean coast | medium | 19/54/14/0/6/0/2 | 0 | AB, BC | 0.607 | 31 | 0.48 / 0.49 |
| EXP-38 | new (2.0) | core | NATO member · Area under 50,000 km² · Mediterranean coast | medium | 16/52/6/6/6/6/3 | 3 | - | 0.738 | 32 | 0.43 / 0.47 |
| EXP-39 | new (2.0) | core | EU member · Area under 10,000 km² · Crossed by the Equator | hard | 24/28/10/3/0/3/0 | 1 | AC, ABC | 0.663 | 24 | 0.51 / 0.44 |
| EXP-40 | new (2.0) | core | Commonwealth member · Uses the euro · French is an official language | hard | 46/19/15/2/7/4/0 | 2 | ABC | 0.709 | 42 | 0.50 / 0.66 |
| EXP-41 | new (2.0) | core | Area under 1,000 km² · Crossed by the Equator · Spanish is an official language | hard | 22/8/18/2/0/2/0 | 1 | AC, ABC | 0.653 | 30 | 0.66 / 0.61 |
| EXP-42 | new (2.0) | core | In Africa · Area under 10,000 km² · Portuguese is an official language | hard | 45/29/3/3/4/0/2 | 1 | BC | 0.601 | 52 | 0.52 / 0.39 |
| EXP-43 | new (2.0) | core | Fewer than 10 people per km² · Area 1 million km² or more · Spanish is an official language | hard | 6/16/15/6/0/5/0 | 3 | AC, ABC | 0.763 | 18 | 0.62 / 0.67 |
| EXP-44 | new (2.0) | core | Island country · NATO member · French is an official language | hard | 38/26/17/2/5/4/0 | 3 | ABC | 0.726 | 36 | 0.51 / 0.62 |
| EXP-45 | new (2.0) | core | In Western Europe · Mediterranean coast · French is an official language | medium | 4/20/21/0/3/0/2 | 2 | AB, BC | 0.632 | 17 | 0.42 / 0.44 |
| EXP-46 | new (2.0) | core | NATO member · Crossed by the Equator · English is an official language | hard | 29/10/52/0/3/3/0 | 1 | AB, ABC | 0.588 | 37 | 0.52 / 0.40 |
| EXP-47 | new (2.0) | core | Island country · Uses the euro · Baltic Sea coast | hard | 43/18/4/3/0/5/0 | 1 | AC, ABC | 0.581 | 23 | 0.56 / 0.59 |
| EXP-48 | new (2.0) | core | Island country · Mediterranean coast · Portuguese is an official language | hard | 41/20/6/2/3/0/0 | 1 | BC, ABC | 0.573 | 27 | 0.49 / 0.45 |
| EXP-49 | new (2.0) | core | Drives on the left · Area 1 million km² or more · Crossed by the Tropic of Capricorn | medium | 46/21/3/2/3/2/2 | 3 | - | 0.614 | 30 | 0.32 / 0.31 |
| EXP-50 | new (2.0) | core | EU member · Fewer than 10 people per km² · French is an official language | hard | 24/11/20/0/3/2/0 | 3 | AB, ABC | 0.672 | 18 | 0.51 / 0.48 |
| EXP-51 | new (2.0) | core | Population under 1 million · Fewer than 10 people per km² · Portuguese is an official language | hard | 32/10/7/3/2/0/0 | 2 | BC, ABC | 0.601 | 30 | 0.62 / 0.50 |
| EXP-52 | new (2.0) | core | Uses the euro · Area 1 million km² or more · English is an official language | hard | 24/21/50/0/2/6/0 | 3 | AB, ABC | 0.646 | 40 | 0.58 / 0.60 |
| EXP-53 | new (2.0) | core | Area 1 million km² or more · Crossed by the Tropic of Cancer · Portuguese is an official language | hard | 16/5/7/8/2/0/0 | 3 | BC, ABC | 0.733 | 11 | 0.60 / 0.66 |
| EXP-54 | new (2.0) | core | Population under 1 million · Area 1 million km² or more · Crossed by the Equator | hard | 34/23/6/0/3/4/0 | 3 | AB, ABC | 0.63 | 32 | 0.61 / 0.50 |
| EXP-55 | new (2.0) | core | EU member · Crossed by the Tropic of Capricorn · English is an official language | hard | 25/6/51/0/2/4/0 | 2 | AB, ABC | 0.557 | 34 | 0.49 / 0.57 |
| EXP-56 | new (2.0) | core | Fewer than 10 people per km² · Crossed by the Tropic of Cancer · English is an official language | hard | 6/11/51/2/5/2/0 | 3 | ABC | 0.574 | 37 | 0.63 / 0.58 |
| EXP-57 | new (2.0) | core | NATO member · Fewer than 10 people per km² · Crossed by the Tropic of Capricorn | hard | 30/8/7/2/0/3/0 | 2 | AC, ABC | 0.603 | 6 | 0.44 / 0.48 |

## Distinct gameplay of the new challenges

Besides the variety rules (two challenges share at most one reagent), each new challenge is compared with every
other shipped challenge on its high-value answers, the countries in two or three circles, where most points are.
The overlap is the Jaccard index of those answer sets. The largest overlap between two approved pack 1.0 challenges is **0.50**,
and no later challenge may exceed it (checked by `tests/test_pack_v11.py` and enforced in selection by `max_answer_overlap`).
The last column lists fact families that pack 1.0 did not use.

| New challenge | Most similar shipped challenge | Overlap of 2+-circle answers | New fact family used |
|---|---|---|---|
| EXP-12 | EXP-03 | 0.27 | income, oic |
| EXP-13 | EXP-15 | 0.22 | income, monarchy, oic |
| EXP-14 | EXP-33 | 0.42 | monarchy, oecd |
| EXP-15 | EXP-20 | 0.42 | income, oic |
| EXP-16 | EXP-27 | 0.43 | area, monarchy |
| EXP-17 | EXP-33 | 0.50 | area, monarchy |
| EXP-18 | EXP-17 | 0.43 | income, monarchy |
| EXP-19 | EXP-35 | 0.31 | area, income, oic |
| EXP-20 | EXP-15 | 0.42 | income |
| EXP-21 | EXP-14 | 0.34 | monarchy, name |
| EXP-22 | EXP-07 | 0.35 | monarchy |
| EXP-23 | EXP-07 | 0.32 | name |
| EXP-24 | EXP-10 | 0.50 | area, name |
| EXP-25 | EXP-01 | 0.38 | name |
| EXP-26 | EXP-38 | 0.41 | name, sea |
| EXP-27 | EXP-16 | 0.43 | area, name |
| EXP-28 | EXP-34 | 0.28 | area, sea |
| EXP-29 | EXP-27 | 0.39 | area, name |
| EXP-30 | EXP-37 | 0.44 | area, sea |
| EXP-31 | EXP-24 | 0.43 | area, language, name |
| EXP-32 | EXP-03 | 0.24 | language, line |
| EXP-33 | EXP-17 | 0.50 | monarchy |
| EXP-34 | EXP-08 | 0.45 | line |
| EXP-35 | EXP-19 | 0.31 | area, sea |
| EXP-36 | EXP-45 | 0.45 | area, language |
| EXP-37 | EXP-30 | 0.44 | sea |
| EXP-38 | EXP-26 | 0.41 | area, sea |
| EXP-39 | EXP-48 | 0.38 | area, line |
| EXP-40 | EXP-44 | 0.33 | language |
| EXP-41 | EXP-54 | 0.38 | area, language, line |
| EXP-42 | EXP-09 | 0.38 | area, language |
| EXP-43 | EXP-56 | 0.18 | area, language |
| EXP-44 | EXP-50 | 0.33 | language |
| EXP-45 | EXP-36 | 0.45 | language, sea |
| EXP-46 | EXP-11 | 0.18 | language, line |
| EXP-47 | EXP-26 | 0.22 | sea |
| EXP-48 | EXP-09 | 0.40 | language, sea |
| EXP-49 | EXP-55 | 0.36 | area, line |
| EXP-50 | EXP-45 | 0.43 | language |
| EXP-51 | EXP-48 | 0.25 | language |
| EXP-52 | EXP-55 | 0.40 | area, language |
| EXP-53 | EXP-35 | 0.29 | area, language, line |
| EXP-54 | EXP-41 | 0.38 | area, line |
| EXP-55 | EXP-52 | 0.40 | language, line |
| EXP-56 | EXP-57 | 0.40 | language, line |
| EXP-57 | EXP-56 | 0.40 | line |

## Fact families added in packs 1.1 and 2.0

Pack 2.0 adds accessible families (seas, lines of latitude, official languages, name facts). The economic, membership and
demographic families (age, arab_league, fertility, growth, income, life_expectancy, oecd, oic, sex_ratio) are Specialist: only the already approved
challenges that use them remain, in the Archive-only Specialist collection.

Each candidate family was checked for definition, coverage, provenance, licence and uncertainty before use.
Families whose thresholds are too uncertain stay in the knowledge base, but the existing usability rule keeps them out of challenges.

| Family | Fact | Source and licence | Coverage of the 195-country pool | Uncertainty handling | Usable reagents | Used in new challenges |
|---|---|---|---|---|---|---|
| income | World Bank income group (high, upper-middle, lower-middle, low) | World Bank API country metadata, current fiscal-year classification; CC BY 4.0 | 194 of 195 (the Holy See is not classified, so it is VOID) | An official classification, so exact by definition. It is revised every 1 July, so the pack records the snapshot date. | 4 of 4 | 0 |
| area | Surface area thresholds | World Bank AG.SRF.TOTL.K2 (FAO), 2024; CC BY 4.0 | 194 of 195 plus a documented Holy See override | VOID within ±5% of a threshold, which covers measurement differences and disputed territory. | 6 of 6 | 17 |
| monarchy | Head of state is a monarch | Curated list of 43 states; cross-checked with Wikidata P122 | 195 of 195 | Includes elective monarchies (Vatican City, Malaysia, UAE, Cambodia) and Andorra's co-principality. The curated basis column records each case. | 1 of 1 | 3 |
| oecd | OECD member | Curated from the OECD member list (38); cross-checked with Wikidata P463 | 195 of 195 | Membership is a matter of record. No accession since 2021. | 1 of 1 | 0 |
| arab_league | Arab League member | Curated (22; Syria readmitted 2023); cross-checked with Wikidata P463 | 195 of 195 | Membership is a matter of record. | 1 of 1 | 0 |
| oic | OIC member | Curated from oic-oci.org/en/members (57) | 195 of 195 | Membership is a matter of record. Wikidata has no current OIC memberships to compare. | 1 of 1 | 0 |
| sea | Coast on the Mediterranean, Baltic, Black, Caspian or Red Sea | Curated (`curated/geography_v2.csv`) from standard references; cross-checked with Wikidata P206 | 195 of 195 | Coastline is a matter of record. Disputed or occupied coasts (Israel and Jordan on the Red Sea via the Gulf of Aqaba) are VOID. | 5 of 5 | 9 |
| line | Crossed by the Equator, the Tropic of Cancer or the Tropic of Capricorn (mainland or islands) | Curated (`curated/geography_v2.csv`) from standard references | 195 of 195 | Near-miss cases where the line runs along a border or just offshore (Chad, Tonga) are VOID. | 3 of 3 | 11 |
| language | English, French, Spanish or Portuguese is an official (de jure) language at national level | Curated (`curated/geography_v2.csv`); Wikidata P37 used as a cross-check with documented corrections | 195 of 195 | De facto-only languages do not count (French in Mali, Burkina Faso, Niger and Mauritania after constitutional changes). Unsettled cases are VOID. | 4 of 4 | 17 |
| name | Facts about the English short name (two or more words, four letters or fewer, ends in -ia, contains 'land') | Derived from `curated/pool.csv` | 195 of 195 | Exact by construction. Players see the same name the rule is computed from; capped at 8 challenges. | 4 of 4 | 8 |
| fertility | Total fertility rate thresholds | UN WPP 2024, 2023 estimate; CC BY 3.0 IGO | 195 of 195 | VOID within ±0.1 children of a threshold (±0.3 without a recent census). Unusable at every tested threshold: too many countries sit near them. | 0 of 4 | 0 |
| life_expectancy | Life expectancy thresholds | UN WPP 2024, 2023 estimate | 195 of 195 | VOID within ±1 year (±3 without a recent census). Unusable at every tested threshold. | 0 of 4 | 0 |
| sex_ratio | Men per 100 women | UN WPP 2024, 2023 estimate | 195 of 195 | VOID within ±1 (±3 without a recent census). Unusable at every tested threshold. | 0 of 2 | 0 |
| forest | Forest cover thresholds | World Bank AG.LND.FRST.ZS (FAO FRA), 2024; CC BY 4.0 | 194 of 195 (the Holy See has no data, so it is VOID) | VOID within ±2 percentage points, because FAO revises estimates between assessments. Unusable at every tested threshold. | 0 of 5 | 0 |

Official languages were not added in pack 1.1 because Wikidata P37 mixes de jure and de facto status; pack 2.0 adds them
from a curated de jure list instead, with Wikidata only as a cross-check. Considered and not added: highest elevation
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
| EXP-21 | novice | 114.8 | 202.1 | 275.9 | 265.2 |
| EXP-21 | regular | 126.0 | 219.4 | 420.8 | 371.8 |
| EXP-21 | expert | 132.8 | 237.8 | 701.3 | 662.4 |
| EXP-22 | novice | 105.4 | 204.3 | 376.7 | 337.6 |
| EXP-22 | regular | 90.9 | 235.7 | 515.4 | 522.0 |
| EXP-22 | expert | 90.0 | 266.7 | 618.2 | 586.7 |
| EXP-23 | novice | 112.5 | 204.9 | 377.9 | 383.8 |
| EXP-23 | regular | 121.6 | 239.5 | 492.7 | 520.7 |
| EXP-23 | expert | 114.5 | 263.7 | 518.0 | 548.1 |
| EXP-24 | novice | 116.3 | 185.3 | 250.4 | 259.2 |
| EXP-24 | regular | 100.7 | 222.7 | 416.9 | 361.2 |
| EXP-24 | expert | 99.2 | 305.1 | 706.6 | 677.8 |
| EXP-25 | novice | 114.8 | 180.3 | 245.8 | 267.4 |
| EXP-25 | regular | 102.3 | 211.1 | 434.3 | 441.4 |
| EXP-25 | expert | 99.2 | 283.4 | 586.4 | 569.8 |
| EXP-26 | novice | 123.0 | 215.2 | 361.1 | 387.4 |
| EXP-26 | regular | 118.7 | 218.4 | 400.2 | 499.6 |
| EXP-26 | expert | 120.1 | 219.9 | 407.5 | 529.8 |
| EXP-27 | novice | 117.8 | 167.8 | 203.5 | 229.1 |
| EXP-27 | regular | 101.3 | 199.1 | 376.0 | 417.8 |
| EXP-27 | expert | 99.3 | 225.7 | 656.4 | 572.5 |
| EXP-28 | novice | 90.0 | 152.9 | 328.7 | 412.1 |
| EXP-28 | regular | 90.0 | 185.4 | 424.6 | 476.5 |
| EXP-28 | expert | 90.0 | 208.7 | 452.6 | 478.3 |
| EXP-29 | novice | 111.3 | 187.3 | 263.6 | 277.4 |
| EXP-29 | regular | 112.7 | 250.8 | 545.5 | 522.8 |
| EXP-29 | expert | 105.8 | 319.2 | 592.3 | 631.1 |
| EXP-30 | novice | 97.4 | 198.8 | 325.1 | 361.0 |
| EXP-30 | regular | 90.0 | 227.0 | 377.3 | 461.5 |
| EXP-30 | expert | 90.0 | 232.0 | 366.1 | 469.9 |
| EXP-31 | novice | 122.9 | 193.4 | 242.6 | 249.2 |
| EXP-31 | regular | 121.2 | 266.5 | 389.8 | 311.8 |
| EXP-31 | expert | 122.2 | 401.5 | 625.6 | 485.6 |
| EXP-32 | novice | 161.8 | 151.0 | 209.2 | 211.7 |
| EXP-32 | regular | 127.1 | 254.6 | 387.8 | 452.8 |
| EXP-32 | expert | 118.8 | 434.3 | 732.2 | 640.9 |
| EXP-33 | novice | 108.8 | 188.7 | 342.6 | 346.1 |
| EXP-33 | regular | 105.4 | 249.0 | 502.1 | 463.3 |
| EXP-33 | expert | 130.0 | 361.9 | 709.4 | 517.9 |
| EXP-34 | novice | 90.1 | 191.6 | 292.4 | 295.6 |
| EXP-34 | regular | 90.0 | 216.1 | 359.2 | 349.6 |
| EXP-34 | expert | 90.0 | 237.9 | 431.6 | 474.2 |
| EXP-35 | novice | 118.3 | 170.9 | 234.3 | 279.5 |
| EXP-35 | regular | 146.5 | 226.3 | 361.8 | 424.4 |
| EXP-35 | expert | 138.6 | 274.2 | 478.8 | 490.9 |
| EXP-36 | novice | 90.9 | 148.9 | 273.5 | 304.9 |
| EXP-36 | regular | 90.0 | 179.5 | 426.7 | 455.9 |
| EXP-36 | expert | 90.0 | 220.5 | 529.6 | 550.0 |
| EXP-37 | novice | 111.5 | 191.0 | 287.6 | 377.9 |
| EXP-37 | regular | 104.3 | 201.3 | 341.3 | 416.2 |
| EXP-37 | expert | 102.2 | 206.9 | 350.4 | 418.8 |
| EXP-38 | novice | 113.2 | 194.9 | 399.0 | 435.1 |
| EXP-38 | regular | 102.0 | 208.4 | 446.5 | 479.4 |
| EXP-38 | expert | 99.2 | 225.6 | 482.1 | 480.8 |
| EXP-39 | novice | 103.9 | 139.6 | 152.1 | 220.4 |
| EXP-39 | regular | 90.7 | 163.3 | 201.6 | 321.0 |
| EXP-39 | expert | 90.0 | 175.1 | 273.0 | 397.6 |
| EXP-40 | novice | 108.1 | 161.0 | 220.5 | 323.2 |
| EXP-40 | regular | 97.7 | 199.9 | 322.9 | 398.1 |
| EXP-40 | expert | 96.2 | 288.4 | 437.4 | 416.6 |
| EXP-41 | novice | 153.9 | 130.2 | 158.7 | 158.9 |
| EXP-41 | regular | 147.9 | 175.2 | 219.1 | 265.9 |
| EXP-41 | expert | 164.5 | 207.9 | 241.8 | 340.6 |
| EXP-42 | novice | 136.6 | 138.7 | 174.2 | 175.3 |
| EXP-42 | regular | 121.1 | 163.4 | 272.7 | 313.4 |
| EXP-42 | expert | 114.2 | 243.6 | 540.0 | 625.1 |
| EXP-43 | novice | 151.7 | 195.3 | 247.1 | 330.7 |
| EXP-43 | regular | 119.3 | 222.7 | 306.4 | 361.5 |
| EXP-43 | expert | 122.0 | 240.5 | 343.0 | 361.9 |
| EXP-44 | novice | 113.6 | 172.7 | 215.8 | 265.9 |
| EXP-44 | regular | 111.4 | 200.6 | 316.2 | 391.1 |
| EXP-44 | expert | 108.2 | 257.6 | 409.3 | 418.3 |
| EXP-45 | novice | 112.9 | 146.8 | 267.7 | 373.4 |
| EXP-45 | regular | 107.3 | 181.1 | 318.7 | 427.5 |
| EXP-45 | expert | 107.9 | 190.2 | 329.9 | 433.4 |
| EXP-46 | novice | 93.8 | 155.8 | 163.8 | 208.0 |
| EXP-46 | regular | 90.0 | 159.2 | 209.0 | 307.4 |
| EXP-46 | expert | 90.0 | 159.9 | 278.9 | 400.7 |
| EXP-47 | novice | 113.1 | 172.9 | 208.3 | 319.2 |
| EXP-47 | regular | 107.0 | 207.6 | 283.6 | 373.8 |
| EXP-47 | expert | 105.1 | 225.1 | 313.1 | 379.4 |
| EXP-48 | novice | 113.2 | 142.1 | 154.0 | 190.3 |
| EXP-48 | regular | 106.7 | 143.1 | 182.9 | 289.8 |
| EXP-48 | expert | 105.1 | 172.8 | 246.0 | 380.4 |
| EXP-49 | novice | 104.8 | 137.7 | 304.9 | 323.8 |
| EXP-49 | regular | 92.0 | 136.2 | 356.7 | 421.5 |
| EXP-49 | expert | 90.2 | 164.1 | 426.6 | 522.2 |
| EXP-50 | novice | 104.0 | 141.8 | 164.5 | 286.3 |
| EXP-50 | regular | 90.9 | 163.9 | 195.7 | 324.8 |
| EXP-50 | expert | 90.0 | 174.5 | 232.3 | 360.3 |
| EXP-51 | novice | 162.7 | 132.4 | 166.5 | 168.3 |
| EXP-51 | regular | 139.3 | 184.9 | 216.1 | 298.8 |
| EXP-51 | expert | 132.7 | 191.5 | 262.1 | 379.7 |
| EXP-52 | novice | 107.4 | 189.7 | 218.8 | 301.9 |
| EXP-52 | regular | 95.2 | 196.7 | 253.3 | 337.4 |
| EXP-52 | expert | 93.3 | 205.3 | 268.9 | 343.7 |
| EXP-53 | novice | 125.9 | 186.4 | 207.4 | 291.8 |
| EXP-53 | regular | 104.9 | 202.2 | 237.0 | 337.5 |
| EXP-53 | expert | 101.6 | 233.2 | 291.5 | 353.1 |
| EXP-54 | novice | 113.8 | 183.5 | 194.9 | 207.9 |
| EXP-54 | regular | 132.9 | 198.9 | 227.9 | 326.1 |
| EXP-54 | expert | 122.5 | 199.5 | 286.8 | 398.9 |
| EXP-55 | novice | 101.8 | 142.7 | 169.1 | 272.4 |
| EXP-55 | regular | 90.2 | 170.0 | 219.2 | 347.7 |
| EXP-55 | expert | 90.0 | 215.6 | 274.1 | 376.2 |
| EXP-56 | novice | 121.1 | 173.6 | 210.3 | 229.8 |
| EXP-56 | regular | 123.1 | 207.5 | 281.9 | 327.6 |
| EXP-56 | expert | 121.5 | 242.1 | 371.2 | 420.6 |
| EXP-57 | novice | 91.8 | 124.8 | 150.9 | 273.6 |
| EXP-57 | regular | 90.0 | 139.7 | 186.2 | 318.0 |
| EXP-57 | expert | 90.0 | 173.7 | 232.6 | 360.8 |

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
target = 60
max_shared_reagents = 1
max_pair_uses = 1
max_reagent_uses = 8
max_family_uses = 22
max_answer_overlap = 0.5
family_caps = {'name': 8}
max_null_centre_share = 0.4
restarts = 400
difficulty_scale = 11
approved = ['landlocked+drives_left+eastern_africa', 'landlocked+euro+pop_lt_1m', 'africa+landlocked+commonwealth', 'africa+drives_left+sparse_lt_10', 'americas+nato+pop_lt_1m', 'asia+landlocked+sparse_lt_10', 'landlocked+eu+southern_europe', 'asia+drives_left+pop_ge_100m', 'africa+island+eu', 'drives_left+caribbean+pop_lt_1m', 'nato+commonwealth+western_africa', 'commonwealth+income_lower_middle+oic', 'income_upper_middle+monarchy+oic', 'island+monarchy+oecd', 'drives_left+income_high+oic', 'euro+area_lt_1000+monarchy', 'commonwealth+area_lt_10000+monarchy', 'pop_lt_1m+income_lower_middle+monarchy', 'income_low+area_ge_1000000+oic', 'commonwealth+sparse_lt_10+income_high']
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
Owner sign-off: pending for the whole set. EXP-01 to EXP-11 are unchanged from pack 1.0 and EXP-12 to EXP-20 from pack 1.1 (same ids, regions and difficulty labels); EXP-21 to EXP-57 are new in pack 2.0.

