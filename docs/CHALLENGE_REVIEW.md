# Challenge review: countries content pack v1

Pack version 1.0.0 · sha256 `67398b1a07eb5825cf497ea5ebb760c11ba7ac6cdd1f398fd85db2e4e11d6fef`

## Outcome

- Candidate triples evaluated (three reagents from three different fact families): **1161**
- Passed every validation check: **145** (of which 14 have a non-empty centre)
- Shipped after the variety rules: **11** (target 20)

### Why fewer than the target of 20

Validation was not relaxed to reach 20. The binding rule is the approved centre size: the centre must
hold 2-8 answers, or be certified empty (a Null design). Only 14 validated candidates have a non-empty centre.
Null-centre designs are capped at 40% of the shipped set, because if most centres were empty a blind
Null claim on the centre would have positive expected value (EV = 60 x (2p - 1)) and reward guessing over knowledge.
Together with the variety rules (two shipped challenges share at most one reagent; a reagent is used at most 5 times) this yields 11 challenges.

Diagnostic only (not applied): 21 further candidates fail *only* because their centre holds exactly one
answer. Allowing a one-answer centre would be a design change to the approved 2-8 rule and needs the owner's decision.

## Rejection reasons (a candidate can fail several checks)

| Check | Candidates failing |
|---|---|
| two-circle region BC holds N | 321 |
| two-circle region AC holds N | 304 |
| two-circle region AB holds N | 269 |
| N Rare-or-rarer answers over N regions | 247 |
| N empty regions | 222 |
| evenness N | 222 |
| N VOID entities | 210 |
| centre holds N | 179 |
| reagents too correlated | 74 |
| single region C holds N | 60 |
| single region B holds N | 56 |
| farming one two-circle region earns N of the best strategy | 33 |
| single region A holds N | 20 |
| N valid answers in total | 16 |
| regions BC are empty but a VOID entity could belong there | 11 |
| regions AC are empty but a VOID entity could belong there | 7 |
| regions A are empty but a VOID entity could belong there | 7 |
| centre is empty but not certified empty | 3 |
| regions AB are empty but a VOID entity could belong there | 2 |
| regions ABC are empty but a VOID entity could belong there | 2 |
| regions AC,ABC are empty but a VOID entity could belong there | 1 |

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

## Shipped challenges

Farming check: the 'farm one' strategy dumps the largest two-circle region, then easy single-circle answers;
it must earn less than 80% of the best strategy for regular and expert player models.

| ID | Reagents | Difficulty | Region counts A/B/C/AB/AC/BC/ABC | VOID | Empty (certified) | Evenness | Rare+ | Farm ratio reg/exp |
|---|---|---|---|---|---|---|---|---|
| EXP-01 | Landlocked · Drives on the left · In Eastern Africa | easy | 31/40/5/5/4/5/4 | 0 | - | 0.754 | 38 | 0.41 / 0.32 |
| EXP-02 | Landlocked · Uses the euro · Population under 1 million | easy | 36/17/28/2/2/3/4 | 1 | - | 0.748 | 37 | 0.31 / 0.24 |
| EXP-03 | In Africa · Landlocked · Commonwealth member | easy | 24/28/35/9/14/0/7 | 0 | BC | 0.847 | 55 | 0.49 / 0.37 |
| EXP-04 | In Africa · Drives on the left · Fewer than 10 people per km² | medium | 36/37/5/12/3/3/2 | 1 | - | 0.739 | 49 | 0.60 / 0.58 |
| EXP-05 | In the Americas · NATO member · Population under 1 million | medium | 22/27/23/2/11/3/0 | 1 | ABC | 0.782 | 32 | 0.59 / 0.77 |
| EXP-06 | In Asia · Landlocked · Fewer than 10 people per km² | hard | 36/30/9/10/0/2/2 | 1 | AC | 0.709 | 21 | 0.59 / 0.55 |
| EXP-07 | Landlocked · EU member · In Southern Europe | medium | 34/15/3/5/5/7/0 | 0 | ABC | 0.735 | 17 | 0.53 / 0.54 |
| EXP-08 | In Asia · Drives on the left · Population 100 million or more | easy | 29/39/7/10/2/0/5 | 3 | BC | 0.723 | 27 | 0.43 / 0.47 |
| EXP-09 | In Africa · Island country · EU member | hard | 48/37/24/6/0/3/0 | 1 | AC, ABC | 0.667 | 54 | 0.57 / 0.70 |
| EXP-10 | Drives on the left · In the Caribbean · Population under 1 million | medium | 30/3/16/2/13/0/8 | 1 | BC | 0.763 | 31 | 0.50 / 0.33 |
| EXP-11 | NATO member · Commonwealth member · In Western Africa | hard | 30/49/11/2/0/5/0 | 0 | AC, ABC | 0.61 | 39 | 0.44 / 0.61 |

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
[rarity]
anomaly_below = 5
exotic_below = 15
rare_below = 35
uncommon_below = 60
```

## Review

Reviewed during the build by the developer for correctness of reagent wording, region membership
(spot-checked against REGION_REPORT.md) and VOID reasons. Owner sign-off: pending.

