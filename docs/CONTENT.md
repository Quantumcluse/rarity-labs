# Content (RARITY LABS V2)

Four pools ship. A pool joins PLAY only when it has at least **50 validated core experiments**; every
pool is playable from the Archive.

| Pool | Pack | Answers | Validated experiments | In PLAY | Review |
|---|---|---|---|---|---|
| Geography | `content/countries.v1.json` 2.0.0 | 195 countries | 57: **50 core** + 7 Specialist | yes | [CHALLENGE_REVIEW.md](CHALLENGE_REVIEW.md), [REGION_REPORT.md](../content/REGION_REPORT.md) |
| Animals | `content/animals.v1.json` | 316 | **53** | yes | [pools/animals.md](pools/animals.md) |
| Food | `content/food.v1.json` | 196 | **50** | yes | [pools/food.md](pools/food.md) |
| Everyday Objects | `content/objects.v1.json` | 373 | **45** | no (in the lab) | [pools/objects.md](pools/objects.md) |

Every experiment passes the same validation, unchanged from pack 1.0:

- centre 2–8 answers, or certified empty (Null designs capped at 40%);
- single regions 3–60 and two-circle regions 2–15;
- at least 35 valid answers, at most 3 VOID entities per experiment and at most 2 empty regions;
- evenness ≥ 0.55; at least 4 Rare-or-rarer answers over at least 2 regions;
- clue correlation ≤ 0.30 bits; farming one overlap earns < 80% of the best strategy;
- a clue is usable only if at most 4 entities are VOID for it.

Variety rules: two experiments share at most one clue, a clue pair is used once, and the overlap of
two- and three-circle answers between any two experiments is at most 0.50 (the pack 1.0 baseline).

## Rules for facts

- **Never invent a fact to fill a region.** When a fact is unclear or contested it is marked uncertain
  (`?tag` in curated pools, `uncertain` in `geography_v2.csv`). That entity is VOID for the clue: the
  game accepts the answer without points or penalty and explains why.
- **No fabricated percentages.** Rarity is an estimated familiarity tier from Wikipedia pageviews
  (and, for curated pools, the number of Wikipedia language editions). It is labelled "est." and is never
  shown as a share of players.
- Definitions are shown in the Archive (pool) and on every clue (detail sentence).

## Geography

The 20 approved experiments (EXP-01..20) ship unchanged: same ids, regions and difficulty labels.

**Accessible clues added in 2.0** (`pipeline/curated/geography_v2.csv`, sourced row by row; see
[PROVENANCE.md](../content/PROVENANCE.md)):

- coasts on the Mediterranean, Baltic, Black, Caspian and Red seas;
- crossed by the Equator, the Tropic of Cancer and the Tropic of Capricorn;
- English, French, Spanish and Portuguese as official (de jure) national languages. De facto status does
  not count, so Mali, Burkina Faso, Niger and Mauritania are "no" for French;
- name facts (two or more words, four letters or fewer, ends in -ia, contains "land"), capped at 8 experiments.

**Specialist collection.** Income group, OECD, OIC, Arab League and demographic families are kept out
of ordinary PLAY. The 7 approved experiments that use them (EXP-12, 13, 14, 15, 18, 19, 20) are marked
`collection: specialist` and stay in the Archive. No new experiment may use these families (the build
filters them out). Core PLAY therefore has 50 Geography experiments.

## Animals

- Clue families: class, where it lives (range), climate, water, diet, body features, legs, pattern and
  colour, behaviour, human use, size and name facts.
- **Gliding is not flight.** "Can fly" means powered flight by flapping wings; flying squirrels, sugar
  gliders and flying fish are "no". "Has wings" is a separate clue (ostriches and penguins count).
- Group names (owl, bat, shark) count for a where-it-lives clue when well-known members typically live
  there. Contested cases are VOID.
- Extinct and mythical animals are excluded with no penalty (dinosaurs) or are decoys (unicorn).

## Food

- **Botanical and culinary classifications are separate families.** "Botanically a fruit" (botany) and
  "Used as a vegetable in the kitchen" (culinary) are different clues, so a tomato can sit in both.
- Families: culinary use, botany, plant part, plant family, origin, growth habit, colour, eaten raw,
  skin, climate, drinks, oils and caffeine.
- Origin and colour cases that vary by variety are VOID.

## Everyday Objects (not yet in PLAY)

- Curated classifications (room, material, power source, size) are labelled as *curated* in each clue's
  definition and decided by a stated rule with examples of edge cases, not by taste. Borderline objects
  are VOID for that clue.
- **Blocker: 45 of 50.** The validation rules are not relaxed to close the gap. The shortfall is structural:
  - Object properties cluster by room and material. Most triples leave regions empty (10,078 rejections)
    or fail evenness (7,519).
  - Adding more objects to fill the intersections pushes common classes such as "Found in the kitchen"
    or "Made mainly of metal" past the region caps (60 for single regions, 15 for two-circle regions).
  - Only 97 of 838 validated candidates have a populated centre, and Null designs are capped at 40%.
  - Five more experiments need about five more independent, objectively decidable clue families and an
    independent review of the curated classifications.
- **M13 research (12 December 2026): still 45.** Nine standards were evaluated. The four with full
  classifications (WIPO Nice class 11, the EU energy label, UK hand-luggage rules and the EU single-use
  plastics ban) add no experiment alongside the existing 45. The best combination with Nice classes
  7, 8 and 21 reaches 48. The pack was not changed. Sources, edge cases and results:
  [M13_OBJECTS_RESEARCH.md](M13_OBJECTS_RESEARCH.md).
- The engine keeps the pool out of PLAY automatically until `coreChallenges(objects) ≥ 50`.

## Curated pool file format (`pipeline/pools/<id>/`)

| File | Content |
|---|---|
| `pool.toml` | id, name, noun, plural, id prefix, definition, accent; optional `[selection]` overrides |
| `properties.csv` | `id,family,label,short,yes,no,detail` (all fields quoted) |
| `entities.psv` | `id\|name\|enwiki article\|aliases;\|tags`: a tag means true, `?tag` means uncertain (VOID), absent means false |
| `decoys.csv` | `label,kind,keys`: wrong-category answers (3-second penalty); kinds are shown with an article |
| `policy.csv` | `label,reason,keys`: excluded answers (no penalty) |
| `familiarity.csv`, `familiarity.meta.json` | cached pageviews and sitelinks (from `fetch-pool`) |

The build fails on a missing or duplicate Wikipedia article, a decoy within typo distance of an answer,
an unknown tag, or more than 8 VOID entities for one clue.
