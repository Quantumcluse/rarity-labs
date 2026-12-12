# M13: clue-family research for the Everyday Objects pool

12 December 2026. Goal: find three to five new clue families, each backed by an authoritative standard or
classification, that add at least five *genuinely new* validated experiments to Everyday Objects (45 → 50)
without relaxing any validation or variety rule.

**Outcome: shortfall. The content pack is unchanged.** No candidate family, alone or combined, adds five
new experiments while keeping the existing 45. The best result is 48 (+3), and those three
experiments come from a family that mostly duplicates "Has a motor". Everyday Objects stays at 45 and
out of PLAY.

## Method

1. Shortlist standards that classify whole object types (not individual models) and that a player can
   reason about from a plain-language label.
2. Check each against its official text. Draft a classification of all 373 pool objects: *true*, *false*,
   or VOID where the source does not settle the case (a clue is usable only with at most 4 VOID objects).
3. Rebuild the pool in a scratch copy with the shared generator (`build_pool`, every `[constraints]` and
   `[selection]` value unchanged) and count shipped experiments in two ways:
   - **unpinned**, which is how the curated pools are normally built, and
   - **pinned**, with the 45 existing experiments fixed in `[selection] approved`, so that only
     experiments that fit *alongside* them count. This is the test of "genuinely new".
4. Implement only a family that passes the pinned test. None did.

Each scratch build takes about 6–7 minutes. The baseline rebuild reproduced the committed pack exactly
(838 validated, 45 shipped, 18 Null designs).

## Candidate families

### 1. WIPO Nice Classification, class 11 (strongest candidate)

- **Source.** Nice Classification, 13th edition, version 2026 (NCL 13-2026, in force 1 January 2026),
  class headings with explanatory notes and the alphabetical list of goods:
  <https://nclpub.wipo.int/enfr/?explanatory_notes=show&lang=en&menulang=en&notion=class_headings&version=20260101>
  and `https://nclpub.wipo.int/enfr/?classtype=goods&lang=en&letter=<X>&menulang=en&notion=alphabetical&pagination=no&version=20260101`.
- **Meaning.** Class 11 is "Apparatus and installations for lighting, heating, cooling, steam generating,
  cooking, drying, ventilating, water supply and sanitary purposes." Trademark offices worldwide use it
  to file goods, and every good belongs to exactly one class.
- **Objects (31 true).** Lamp, light bulb, torch, lantern, fairy lights, night light, head torch, heater,
  fan heater, air conditioner, fan, fridge, oven, microwave, toaster, kettle, coffee maker, air fryer,
  waffle iron, barbecue, hair dryer, tumble dryer, bathtub, shower, toilet, sink, hot water bottle
  (each has a verbatim class 11 list entry, e.g. "kettles, electric" 110303, "toasters" 110171,
  "toilets" 110105, "hot water bottles" 110302, "electric torches" 110051). Heater and fan heater are
  covered by "heating apparatus, electric" (110082). Rice cooker, slow cooker, sandwich toaster and
  camping stove have no entry of their own and rest on the heading ("apparatus … for cooking").
- **VOID (3).** Iron, lighter and glow stick: no class 11 entry, and their own class (8, 34, unknown)
  could not be read verbatim.
- **Notable "no" answers (official, but surprising).** Dishwashers and washing machines are class 7
  ("dishwashers" 070231, "washing machines [laundry]" 070234). Hair straighteners are class 8
  ("hair straightening irons" 080300). Candles are class 4. Non-electric pans and kettles are class 21.
  An answer outside every circle scores 0 with no time cost, so a surprise costs a player only the miss.
- **Venn clue.** "Apparatus for lighting, heating, cooling, cooking or water". It crosses the room and
  kind families (toilet and toaster share a circle), which is what the pool lacks.
- **Result.** Usable (31 true, 3 VOID). Validated candidates rise from 838 to 884.
  - Unpinned: **50** shipped, but 25 of the existing 45 are replaced and only **4** of the 50 use the new
    clue (`heat+motor+nice11`, `rb+liq+nice11`, `rk+btn+nice11`, `kit+lid+nice11`). The other 46 use
    only existing clues and were already valid before. The new reagent changes the candidate set, and
    the seeded multi-start greedy search lands on a different, larger arrangement.
  - Pinned: **45** shipped (+0). No class 11 experiment fits beside the existing set: each one shares
    too many high-value answers with the existing heat, mains and kitchen experiments (overlap above
    0.5) or uses up a reagent pair.
- **Decision.** Not implemented. Reaching 50 by replacing 25 experiments, only 4 of them from the new
  family, is a selection reshuffle, not five new experiments.

### 2. EU energy label

- **Source.** Regulation (EU) 2017/1369 and its delegated acts. The Commission product list
  (<https://energy-efficient-products.ec.europa.eu/product-list_en>) marks which groups carry a label.
  Scopes were checked in the legal texts:
  - Delegated Regulation (EU) 2023/1669 (smartphones and slate tablets, from 20 June 2025),
    <https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1669>: cordless phones are
    out of scope, and a slate tablet needs a 7.0–17.4 inch screen.
  - Regulation 2015/1186 Art. 1, <https://www.legislation.gov.uk/eur/2015/1186/article/1>:
    "shall not apply to: (a) electric local space heaters".
  - Regulation 626/2011 Art. 1–2, <https://www.legislation.gov.uk/eur/2011/626/article/1>: covers
    vapour-compression air conditioners only, not fans.
  - Regulation 65/2014 Art. 1(2)(b), <https://www.legislation.gov.uk/eur/2014/65/article/1>:
    excludes ovens with a microwave heating function.
  - Regulation 2019/2015 Art. 3, <https://www.legislation.gov.uk/eur/2019/2015/article/3>: the label is
    on light sources, not on luminaires.
  - Vacuum cleaners have no label (the product list shows ecodesign only).
- **Meaning.** The product must be sold with the A–G energy label.
- **Objects (10 true).** Fridge, washing machine, tumble dryer, dishwasher, oven, television, mobile
  phone, tablet, light bulb, air conditioner. VOID: computer (the monitor is labelled, the computer is not).
- **Venn clue.** "Sold with an EU energy label". It is intuitive (people know labelled white goods), but
  small.
- **Result.** The generator ran with a draft that had four VOIDs. These were resolved later from the
  texts above, and the resolution does not change the size problem. It added **0** validated candidates
  (838 → 838). With only 10 objects, nearly every triple leaves a region empty or uneven.
- **Decision.** Rejected (too few objects).

### 3. Banned from hand luggage (UK airport security)

- **Source.** GOV.UK "Hand luggage restrictions at UK airports" item tables:
  <https://www.gov.uk/hand-luggage-restrictions/work-tools>,
  <https://www.gov.uk/hand-luggage-restrictions/sports-equipment>,
  <https://www.gov.uk/hand-luggage-restrictions/personal-items>,
  <https://www.gov.uk/hand-luggage-restrictions/electronic-devices-and-electrical-items>.
  Background: EU Implementing Regulation 2015/1998 Attachment 4-C
  (<https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32015R1998>, as adopted, with
  6 cm rules for knives, scissors and tools). The UK copy omits that chapter.
- **Meaning.** Not allowed in the cabin on a UK flight. The tables name screwdriver, hammer, pliers,
  spanner, saw, drill, corkscrew, golf clubs, darts, baseball and cricket bats, and knives with a sharp
  or pointed blade. They explicitly allow spoons, tweezers, nail clippers, knitting needles, umbrellas,
  hair dryers and small scissors.
- **Objects (24 true, 4 VOID).** VOID: scissors and secateurs (the 6 cm blade rule depends on the item),
  pizza cutter (not named), lighter (allowed only on your person). Garden tools rest on "tool with a
  blade or shaft longer than 6cm", which is literal but odd.
- **Result.** Added **0** validated candidates. It is mostly the union of "A DIY or garden tool" and
  "Has a blade", so every triple duplicates an existing pairing or empties a region.
- **Decision.** Rejected (redundant, edge cases near the VOID limit).

### 4. EU single-use plastics ban

- **Source.** Directive (EU) 2019/904, Annex Part B
  (<https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0904>): cotton bud sticks,
  cutlery, plates, straws, beverage stirrers, balloon sticks, and expanded-polystyrene food and drink
  containers and cups.
- **Meaning.** The single-use plastic version of the object may not be sold in the EU.
- **Objects (8 true).** Cotton bud, straw, fork, knife, spoon, chopsticks, plate, paper plate.
  VOID: cup and paper cup (only polystyrene cups are banned).
- **Result.** Added 10 validated candidates, **0** shipped.
- **Decision.** Rejected (too few objects; it largely repeats kitchenware and single-use).

### 5. Follow-up: Nice classes 7, 8 and 21

These were tested as one family alongside class 11 (each good is in exactly one class), using a draft
classification that has not been checked against the list:

- class 7 "machines, power-operated tools": 15 objects;
- class 8 "hand tools, cutlery, razors": 29 objects, 4 VOID;
- class 21 "household or kitchen utensils": 54 objects, 4 VOID.

The result was **48** pinned (+3), all three from class 7 (`cut+lid+nice7`, `wheel+btn+nice7`,
`mains+clean+nice7`). Class 7 is almost a subset of "Has a motor", and the three new experiments are
among the weakest by evenness (0.66–0.67). Classes 8 and 21 largely repeat "Has a blade", "A DIY or
garden tool" and "Kitchenware or tableware", and they contributed nothing. Rejected.

### Considered and rejected without a build

| Standard | Why not |
|---|---|
| IEC 61140 protection classes (Class I earthed, II double-insulated, III SELV) | Set per model, not per object type (kettles are usually Class I, hair dryers usually Class II, but either can vary). It cannot be read from an object's name, and players cannot reason about it. |
| IEC 60529 IP ratings | Per product. |
| WCO Harmonized System chapters | Many headings depend on material (a cup is 69, 70, 39 or 73 by material), so they duplicate the material family. The function-based chapters duplicate the kind family and Nice. |
| WEEE Directive categories (2012/19/EU Annex III) | A subset of "Needs electricity", split into categories too small to use. |
| EU Toy Safety Directive scope | It mostly equals "A toy, game or sports item", and its Annex I exclusions turn on fine details (saddle height, body mass). |

## Why the standards do not close the gap

- The bottleneck is the **variety rules**, not validation. 838 candidates already pass every check, but
  two shipped experiments may share at most one clue, a clue appears in at most 8 experiments, and two
  experiments may share at most half their high-value answers.
- An authoritative product classification lands on the same object groups the pool already uses
  (appliances, tools, kitchenware), so its experiments overlap existing ones on high-value answers.
  Small, very objective lists (energy label, plastics ban) are too small to fill seven regions.
- What the pool needs are families that cut *across* kind and room, are objectively decidable, and have
  30–80 objects. Class 11 is the only one found, and on its own it does not fit beside the existing set.

## Finding for the owner: the selection search

The unpinned class 11 build shipped 46 experiments that use only existing clues, all valid before M13.
So the existing data supports more than 45 experiments under the unchanged rules. The seeded greedy
search (`restarts = 400`) found 45. This was **not** acted on:

- changing the search (more restarts, another seed or an exact solver) changes which experiments ship and
  would replace many of the current 45;
- reaching 50 that way would activate the pool through a search change, not through new content, which
  is not what M13 was asked to do.

Whether to allow a stronger search is an owner decision. It would need its own review of the replacement
experiments.

## What would be needed next

- Two or three more cross-cutting families with 30–80 objects each, from sources that classify object
  *types*. Candidates not yet checked: GS1 Global Product Classification bricks, and UNSPSC.
  Both need a licence check before use.
- Or an owner decision on the selection search (above).
- In both cases, a second reviewer for the curated classifications.

## Tests

The content pack, pipeline and web code are unchanged by M13, so the committed pack hashes are unchanged.
The full regression (`scripts/check.ps1`) was rerun on this commit. See `V2_FINAL_LOG.md` §21.
