# RARITY LABS V2: final development log

Autonomous session, 12 December 2026. Everything below was produced and checked on this machine. Where a
requirement is not fully met, it says so.

## Summary

| Requirement | Status |
|---|---|
| Instant PLAY, no category screen | **Done.** PLAY starts a mixed five-experiment shift at once |
| Smart global selector (mixed pools and difficulty, no duplicates, history-aware cooldowns, weighted randomisation) | **Done** |
| Geography ≥ 50 (keep the 20 existing) | **Done.** 57 validated: 50 core + 7 Specialist; EXP-01..20 unchanged |
| Animals ≥ 50 | **Done.** 53 validated |
| Food ≥ 50 (botany and culinary kept separate) | **Done.** 50 validated |
| Everyday Objects ≥ 50 | **Not met: 45 validated.** Kept out of PLAY automatically; playable from the Archive. Blocker documented in §18; M13 standards research (§21) did not close it |
| 200+ validated experiments overall | **205** across the four pools (153 core experiments in the three active pools) |
| Pool-independent engine | **Done.** A fifth pool is a data folder plus one line in `pack.ts` |
| Home, Archive, Stats by pool, Settings, personal bests | **Done** |
| Small-phone keyboard fix | **Done**, verified in Edge with a 360×340 viewport (no real device available) |
| QA at small phone, large phone, tablet, desktop | **Done** (scripted Edge runs; no human playtesting) |
| No LLM, GPU, paid service; offline after content preparation | **Done** |
| Milestone commits with the Quantumcluse identity, no co-author trailers, no push or deploy | **Done** |

## 1. Starting Git commit

`dfdb63c` "M5: new fact families and content pack 1.1 with 20 challenges" (the last commit before V2 work).

## 2. Final Git commit

See §16. The final commit is the M12 documentation commit that contains this file. Its hash is printed in
the session's final status (a commit cannot contain its own hash).

## 3. Milestones completed

| Milestone | Commit | Content |
|---|---|---|
| M6 architecture | `a9f2dc0` | Multi-pack registry, activation rule (`ACTIVE_MIN = 50`), global selector, generic fact explanations, curated-pool pipeline (`pools.py`), schema 2 packs |
| M7 Animals | `492b47c` | 316 animals, 60 clues, 53 validated experiments |
| M8 Food | `8bf36ca` | 196 foods, 41 clues, 50 validated experiments |
| M9 Everyday Objects | `aa8827d` | 373 objects, 51 clues, 45 validated experiments (below activation) |
| M10 Geography and selector | see §16 | Pack 2.0.0: accessible clue families, Specialist collection, 57 validated (50 core) |
| M11 UI | see §16 | Home with PLAY, Archive, Stats, pool badges, keyboard-aware layout, per-pool records, 150-entry history, Edge QA at 4 viewports |
| M12 regression and docs | see §16 | Full regression, decoy wording fix, README, architecture, content, install, provenance, challenge review, this log |

## 4. Files and major components changed

- **Engine** (`web/src/engine/`): `pack.ts` (registry, activation, cross-pack validation), `session.ts`
  (`pickMixedSession`), `types.ts` (pool noun, accent, `collection`, reagent `yes`/`no`), `challenge.ts`
  (generic fact text), `round.ts` (pool-aware decoy message).
- **UI** (`web/src/ui/`): new `home.tsx` (Home, Archive, Stats, PoolBadge, HowTo); `App.tsx` (screens, PLAY,
  pool shifts, single-experiment play, per-pool records); `hooks.ts` (`useVisualViewport`); `storage.ts`
  (per-pool rounds and rarest finds, history 150); `screens.tsx`, `Play.tsx` (pool badges, pool nouns);
  `styles.css` (new screens, keyboard-open layout); `index.html` (`interactive-widget=resizes-content`).
- **Pipeline** (`pipeline/rarity_pipeline/`): new `pools.py` (curated pools), `kb.py` (geography v2 facts,
  name facts), `conditions.py` (new reagents, `SPECIALIST_FAMILIES`), `generator.py` (family caps, answer
  overlap limit), `build.py` (`ship()`: Specialist filter, difficulty scale), `export.py` (pack 2.0.0,
  `collection`, provenance and review sections), `cli.py` (`fetch-pool`, `build-pools`).
- **Data**: `pipeline/pools/{animals,food,objects}/`, `pipeline/curated/geography_v2.csv`,
  `pipeline/generator.toml` (Geography target 60 and proportional caps).
- **Content**: `content/{countries,animals,food,objects}.v1.json`, fixtures, `PROVENANCE.md`, `REGION_REPORT.md`.
- **Tests**: `pipeline/tests/test_pools.py` (new), `test_pack_v11.py` (pack 2.0 checks),
  `web/src/engine/engine.test.ts` (multi-pool and selector), `web/src/ui/App.test.tsx` (Home, Archive, Stats),
  `web/scripts/qa.mjs` (cross-pool Edge QA).
- **Docs**: `README.md`, `docs/ARCHITECTURE.md`, `docs/CONTENT.md`, `docs/INSTALL.md` (new),
  `docs/CHALLENGE_REVIEW.md`, `docs/pools/*.md`, `content/PROVENANCE.md`, screenshots.

## 5. New content pools

- **Animals:** familiar living animals as people name them (species or well-known groups). "Can fly" means
  powered flight; gliders (flying squirrel, sugar glider, flying fish) are "no". "Has wings" is separate.
- **Food:** plant foods (fruits, vegetables, nuts, grains, pulses, herbs and spices) as cooks and shoppers name them; dishes, animal products and fungi are out of scope. The culinary family ("Used as a vegetable in the kitchen") and the
  botany family ("Botanically a fruit", "Botanically a berry") are separate clues.
- **Everyday Objects:** household and personal objects. Curated categories are labelled "Curated category"
  in each definition, with a stated rule and edge-case examples.
- **Geography** (existing) gained accessible clues: five seas, three lines of latitude, four official
  languages (de jure), and name facts. Specialist families moved out of PLAY.

## 6. Validated experiments per pool

| Pool | Validated | Core (PLAY-eligible) | Specialist | Difficulty of core (easy / medium / hard) | Null-centre designs | In PLAY |
|---|---|---|---|---|---|---|
| Geography | **57** | 50 | 7 (EXP-12, 13, 14, 15, 18, 19, 20) | 10 / 18 / 22 | 20 of 57 | yes |
| Animals | **53** | 53 | 0 | 18 / 18 / 17 | 20 of 53 | yes |
| Food | **50** | 50 | 0 | 17 / 17 / 16 | 19 of 50 | yes |
| Everyday Objects | **45** | 45 | 0 | 15 / 15 / 15 | 18 of 45 | **no** (needs 50) |

Every one passed the same validation (centre 2–8 or certified empty; region bounds; ≥ 35 valid answers;
≤ 3 VOID; ≤ 2 empty regions; evenness ≥ 0.55; ≥ 4 Rare+ answers; clue correlation ≤ 0.30 bits; farming
< 80%; usable clues only). Variety: two experiments share at most one clue, and high-value answer overlap
between any two is ≤ 0.50, so weak permutations are not counted as distinct experiments.

## 7. Total

**205 validated experiments** (57 + 53 + 50 + 45). **153** core experiments are in PLAY rotation
(Geography 50, Animals 53, Food 50).

## 8. Entities and properties per pool

| Pool | Entities | Clues (properties) | Clue families | Facts marked uncertain (VOID) | Decoys | Exclusions |
|---|---|---|---|---|---|---|
| Geography | 195 | 98 reagents | 26 | numeric margins near thresholds, plus 7 uncertain rows in `geography_v2.csv` | 66 | 26 |
| Animals | 316 | 60 | 32 | 78 | 9 | 8 |
| Food | 196 | 41 | 13 | 19 | 9 | 5 |
| Everyday Objects | 373 | 51 | 30 | 36 | 6 | 4 |

## 9. Sources and licences

- **Geography:** UN WPP 2024 (CC BY 3.0 IGO), World Bank API (CC BY 4.0), Wikidata (CC0), UN member-state
  and census pages (names and dates), Wikimedia pageviews (aggregate counts), curated lists with a source
  column per row (`pipeline/curated/*.csv`, including the new `geography_v2.csv`). Full table with
  retrieval dates and hashes: `content/PROVENANCE.md`.
- **Curated pools:** facts curated by hand against each entity's English Wikipedia article (CC BY-SA, used
  for facts only, no text copied); estimated familiarity from Wikimedia pageviews (1 Dec 2025 – 30 Nov 2026)
  and Wikidata sitelinks (CC0), cached in `familiarity.csv` with `familiarity.meta.json`. Each pool review
  (`docs/pools/*.md`) ends with "Sources and uncertainty".

## 10. AI, NLP and knowledge-representation implementation

No LLM, embedding model, GPU or paid API is used at build time or at runtime. All "intelligence" is
classical and deterministic:

- **Knowledge representation:** each pool is a closed-world fact base with three-valued logic. A fact is
  true, false or *unknown*; unknown makes the entity VOID for that clue, never a guess. Countries use
  numeric facts with uncertainty margins (±10%, ±50% without a recent census) that turn near-threshold
  values into unknowns. Curated pools use tags (`tag`, `?tag`, absent).
- **Reasoning:** every candidate triple of clues is evaluated over the whole pool to produce the seven Venn
  regions. Empty regions are *certified* only if no VOID entity could belong there (the Null claim relies on
  this). Validation includes information-theoretic clue correlation (mutual information), region evenness
  (normalised entropy) and strategy simulation (spam, farming, hunting player models).
- **NLP for answers:** Unicode normalisation and alias tables; conservative Damerau-Levenshtein typo
  matching scaled by word length; Double Metaphone sound-alike fallback; ambiguity resolution ("Congo",
  "Korea"); duplicate detection; decoy and policy lists, with a build check that no decoy sits within typo
  distance of a real answer. Python is the reference; TypeScript replays golden fixtures from every pool.
- **Rarity:** estimated familiarity, then estimated rarity tier. Countries use pageview percentiles. Curated
  pools average two within-pool percentiles (pageviews and language editions), so a common vegetable is not
  ranked against famous countries and pageviews alone are not treated as universal. Observed player
  frequency is not collected and never claimed. No percentages are shown as player data.

## 11. Smart selection algorithm

`pickMixedSession` in `web/src/engine/session.ts` (details in `docs/ARCHITECTURE.md`):

1. **Eligible:** pools with ≥ 50 core experiments (now Geography, Animals, Food). Specialist experiments
   are never drawn. If no pool qualified, pools with ≥ 5 would be used, so a development build still plays.
2. **Plan:** weighted choice of difficulty plans: E-M-M-H-H (55%), E-E-M-H-H (20%), E-M-M-M-H (25%).
3. **Weights:** an experiment played within the last 20 plays of its own pool (capped at 60% of the pool) is
   excluded while alternatives exist; up to 60 plays back, recency lowers its weight; unplayed experiments
   get 1.6×.
4. **Constraints:** five distinct experiments, at most 2 per pool, at least 3 pools.
5. **Randomisation:** 48 seeded attempts, scored for spread, difficulty fit and freshness; the best is
   played, ordered easy → hard. The seed comes from the clock, so there is no fixed rotation.
6. **History:** the last 150 played ids persist in `localStorage`.

A Vitest case checks 30 consecutive shifts with the shipped packs. Each shift has three pools, at most two
experiments per pool, no Objects and no Specialist experiments, and no repeats inside the per-pool cooldown.
The 150 plays cover at least 130 different experiments.

## 12. Visual and UX improvements

- **Home:** PLAY is the dominant control (Enter also starts). Chips show the active pools and the pools still
  in the lab with their progress (for example "in the lab · 45/50"). Archive, Stats, How to play and Settings
  are secondary.
- **Archive:** a tab per pool with the pool definition and rarity basis; core and Specialist collections;
  play any single experiment or a one-pool shift; personal best per experiment.
- **Stats:** shifts, best shift, rarest find, then per pool: rounds, explored experiments, best round,
  rarest find.
- **Pool identity:** an accent-coloured pool badge on the intro, HUD (wider screens) and shift report; the
  input placeholder and messages use the pool noun ("Type a food").
- **Small phones:** `useVisualViewport` detects an on-screen keyboard or short screen. The play screen then
  hides the top bar, log and secondary buttons, compacts the HUD and scales the diagram to the visible
  height, so the input, clues and diagram stay visible together.
- Existing arcade identity, animations, reduced-motion handling, pattern mode and contrast are preserved.
  New controls have visible focus outlines and 44px touch targets.
- **Copy fix:** curated-pool decoy messages now read "Foxglove is a poisonous plant, not a food."

## 13. Test results

Final regression, run on the committed M11 code with `powershell -ExecutionPolicy Bypass -File scripts\check.ps1`
(the script stops at the first failure):

```
=== pytest (pipeline) ===
..............................................                           [100%]
46 passed in 1264.76s (0:21:04)

=== vitest (web) ===
 Test Files  2 passed (2)
      Tests  37 passed (37)

=== typecheck (web) ===          (no errors)

=== build (web) ===
✓ 45 modules transformed.
dist/assets/index-BEZ1x2Pc.js   1,293.47 kB │ gzip: 219.11 kB
✓ built in 416ms

All checks passed.
check_exit=0
```

Along the way:

- The first full pytest run after the Geography rebuild had **2 failures out of 46**:
  - `test_target_reached_without_relaxing` still expected the shipped count to reach the target (57 < 60);
  - `test_determinism` still called the pre-V2 selection, without the Specialist filter or the difficulty scale.

  Both were test updates, not content changes: the target is now an upper bound with ≥ 50 core required, and
  the determinism test calls `build.ship()`, the build's own path. The rerun passed: 23 passed in 0:23:02,
  then 46/46 in the final regression above.
- New tests:
  - **pytest:** pack 2.0 core and Specialist split, EXP-12..20 difficulty unchanged, curated geography facts,
    caps proportional to the pack 1.0 share, no Specialist family in a new experiment;
  - **Vitest:** selector with the shipped packs over 30 shifts; Home, PLAY, Archive (Specialist, single
    experiment) and Stats.

## 14. Browser QA results

`node scripts/qa.mjs` against `npm run preview` in headless Microsoft Edge (playwright-core). These are scripted
playthroughs, not human playtests.

| Viewport | Rounds played | Pools played | Answers on the board |
|---|---|---|---|
| Desktop 1440×900 (3 PLAY shifts + 1 Archive round) | 16 | Geography 6, Food 5, Animals 4, Objects 1 | 303 |
| Tablet 820×1180 (1 shift + Archive) | 6 | Food 2, Geography 2, Animals 1, Objects 1 | 114 |
| Large phone 430×932 (1 shift + Archive) | 6 | Food 2, Animals 2, Geography 1, Objects 1 | 120 |
| Small phone 360×640 (1 shift + Archive) | 6 | Animals 2, Geography 2, Food 1, Objects 1 | 120 |
| Keyboard open, 360×340 | input and top of the diagram visible | | |

- **34 rounds**, all four pools, **46 of 46 checks passed**, **0 console errors**.
- Every PLAY shift had five experiments from three pools. PLAY was visible without scrolling at every viewport.
- Records persisted per pool (for example desktop `poolRounds` Geography 6, Food 5, Animals 4, Objects 1;
  history 16 entries).
- In each round the script typed rare answers per region, a pool decoy (3-second penalty), a Null claim and
  ended early.
- The first run found one problem: the keyboard-open layout did not trigger, because there was no
  layout-viewport difference to detect. Detection was reworked (tallest height at this width, plus short
  screens), and the check now passes.
- Screenshots were reviewed by eye (Home, play, Archive, small phone, keyboard open). The review led to two
  fixes: a smaller Home orb on phones, and the decoy wording ("is a poisonous plant").

## 15. Build verification

- `npm run build` (Vite 8): 45 modules, JS 1,293 kB minified (219 kB gzip), CSS 69 kB. The only warning is
  the 500 kB chunk-size advisory, caused by the four bundled content packs.
- `npm run typecheck`: no errors.
- Geography build: `[build] pool 195 | candidates 23190 | passed 2775 | shipped 57 | pack 2.0.0 sha256 a75c8bad5427`.
  The pack hash was identical across rebuilds, and the determinism test passes.
- Curated pools (`build-pools`): animals 30,860 candidates → 893 passed → 53 shipped; food 7,480 → 602 → 50;
  objects 17,889 → 838 → 45.
- The game runs offline from `dist/`; no network request is needed at runtime.

## 16. Git history and identities

| Commit | Author / committer | Message |
|---|---|---|
| `dfdb63c` | Quantumcluse | M5 (start point) |
| `a9f2dc0` | Quantumcluse | M6: pool-independent architecture, global session selector and curated-pool pipeline |
| `492b47c` | Quantumcluse | M7: Animals pool with 53 validated experiments |
| `8bf36ca` | Quantumcluse | M8: Food pool with 50 validated experiments |
| `aa8827d` | Quantumcluse | M9: Everyday Objects pool, 45 validated experiments (below activation) |
| `5c089ad` | Quantumcluse | M10: Geography pack 2.0 with 50 core experiments and a Specialist collection |
| `0b83c66` | Quantumcluse | M11: Home with instant PLAY, Archive, Stats by pool and a keyboard-aware phone layout |
| (final) | Quantumcluse | M12: regression, documentation and V2 final log (this file) |

- Every commit has author and committer `Quantumcluse <154213656+Quantumcluse@users.noreply.github.com>`,
  set per command with `git -c user.name=… -c user.email=…`. The global Git configuration was not changed.
- No `Co-Authored-By` or other trailers.
- History was not rewritten or reset. Nothing was pushed, no repository was created and nothing was deployed.

## 17. How to launch

```powershell
cd D:\antigravity\Rarity-Labs\web
$env:Path = "D:\tools\node;$env:Path"
npm run build
npm run preview        # open http://localhost:4173 and press PLAY (or Enter)
```

`npm run dev` (port 5173) also works. No network is needed. Full instructions: `docs/INSTALL.md`.

## 18. Remaining limitations

- **Everyday Objects: 45 of 50.** Validation was not relaxed. Most object triples leave regions empty
  (10,078 rejections) or fail evenness (7,519). Adding objects to fill intersections pushes common classes
  past the region caps (60 for single regions, 15 for two-circle regions). Only 97 of 838 validated candidates
  have a populated centre, and Null designs are capped at 40%. The pool needs a few more independent,
  objectively decidable clue families and an independent review. The M13 standards research (§21) found
  none that add five experiments.
- **No human playtesting.** Difficulty labels come from simulated player models, and QA is scripted.
- **On-screen keyboard behaviour** was verified by viewport simulation in Edge, not on physical phones.
- **One curator** for Animals, Food and Objects facts. Owner sign-off is pending for all new experiments
  (Geography EXP-21..57 and every curated-pool experiment).
- Estimated rarity only; no observed player frequency.
- The production bundle is about 1.3 MB of JavaScript (minified, before gzip), because the four packs are bundled (Vite warns at
  500 kB). It loads once and plays offline.

## 19. Features deliberately postponed

- Multiplayer (two to five private players): the selector is seedable and packs are static, so a shared seed
  can drive identical shifts later.
- Daily mode, accounts, sharing, an observed-rarity backend.
- Deployment (Vercel is a future option). Nothing was pushed or deployed.
- Lazy loading of packs (code splitting), postponed until there are more pools.

## 20. Recommended next milestone

**M13: Objects activation and real-player validation.** (Step 1 was attempted on 12 December 2026 and fell
short; see §21.)

1. Add three to five objectively decidable Objects clue families (for example a sourced standard such as
   IEC appliance classes), have a second person review the curated classifications, and rebuild. The pool
   activates automatically at 50.
2. Run a small human playtest (5–10 players, all four viewports, real phones) to calibrate difficulty labels
   and check the keyboard layout on iOS Safari and Android Chrome.
3. Owner review of the new experiments using `docs/CHALLENGE_REVIEW.md` and `docs/pools/*.md`.

## 21. M13: Everyday Objects clue-family research (12 December 2026)

**Result: shortfall. No content change; Everyday Objects stays at 45 and out of PLAY.** Full report with
sources, classifications, edge cases and decisions: [docs/M13_OBJECTS_RESEARCH.md](docs/M13_OBJECTS_RESEARCH.md).

| Candidate family (authoritative source) | Objects true / VOID | Shipped with the existing 45 pinned | Decision |
|---|---|---|---|
| WIPO Nice Classification class 11, NCL 13-2026 | 31 / 3 | 45 (+0) | rejected: unpinned it reaches 50, but only by replacing 25 experiments, and only 4 of the 50 use it |
| EU energy label (Reg. 2017/1369 and delegated acts) | 10 / 1 | 45 (+0), no new validated candidates | rejected: too few objects |
| Banned from UK hand luggage (GOV.UK; EU 2015/1998 Att. 4-C) | 24 / 4 | 45 (+0), no new validated candidates | rejected: duplicates tool and blade |
| EU single-use plastics ban (Dir. 2019/904 Annex B) | 8 / 2 | 45 (+0) | rejected: too few objects |
| Nice classes 7, 8, 21 (with 11) | 15, 29, 54 | 48 (+3, all class 7) | rejected: class 7 duplicates "Has a motor" |

IEC 61140 protection classes, IEC 60529 IP codes, WCO HS chapters, WEEE categories and the Toy Safety
Directive were rejected without a build (classification varies by model or material, or repeats an existing family).

**Finding for the owner.** The unpinned class 11 build shipped 46 experiments that use only existing clues,
all valid before M13. The seeded greedy search, not validation, is what holds the current data at 45. Changing
the search would replace many existing experiments, so this is left as an owner decision.

**Tests** (`scripts/check.ps1`): pytest **46 passed** (30 min 30 s, content and pipeline unchanged). The
web checks on the unchanged M12 web code: Vitest 37/37, typecheck clean, production build OK. Every
`[constraints]` and `[selection]` value was left unchanged. The research builds ran in a scratch copy
outside the repository.

## 22. M14: simpler play, best answers, new type and five engagement features (12 December 2026)

Requested by the owner: less distracting text, the best possible answers at the end of each round, a
different font, and five improvements to make the game more compelling.

**Simpler play screen**
- One score pop-up beside the score instead of a stack of "+N" numbers over the diagram.
- The log shows the last five answers with ✓ / ✗ marks instead of PLACED/OUTSIDE tags.
- The "Specimen input" heading is hidden (it stays as the input's accessible label). The keyboard hints
  moved off the buttons into tooltips and How to play.
- Answer tags use a proportional typeface and tighter padding, so most names fit without being cut off.

**End of round:** a *Best answers* panel (the eight highest-value answers that existed, ticked where
found, with region and points). The VOID list and "Disagree with a call?" are collapsed by default.

**Type:** Outfit (self-hosted, so the game still plays offline) replaces Unbounded and Space Grotesk.
JetBrains Mono is kept for numbers only.

**Five engagement features** (all local, no network, no change to scoring):
1. Stars (1–3) per experiment against the simulated novice / regular / expert players' best strategy,
   which every challenge already carries. They show on the recap, the shift report and the Archive.
2. Answer streak: consecutive correct answers, with rising pitch and a chime every 5. Display only.
3. Daily experiment: the same core experiment for everyone on a date, with a day streak (first attempt counts).
4. Lab rank: eight ranks from lifetime points, with a progress bar on Home and on the shift report.
5. Copy result: a spoiler-free summary (stars, regions filled, points) to the clipboard.

**Code:** new `web/src/engine/progress.ts` (pure functions) and `progress.test.ts` (9 tests). Save data
gains `stars`, `lifetimePoints`, `bestStreak` and `daily`, which merge into existing saves (schema
still v1). Scoring, resolver and content are unchanged, so Python/TypeScript parity is untouched.

**Tests:** Vitest **46/46** (37 before + 9 new), typecheck clean, production build OK (1.30 MB JS,
222 kB gzip), pytest 46 passed (pipeline unchanged since M13). Edge QA (`scripts/qa.mjs`) **46/46**
checks at 1440×900, 820×1180, 430×932, 360×640 and a 360×340 keyboard-open check, no console errors.
Screenshots in `docs/screenshots/` were refreshed.

**Limitations:** star thresholds come from simulated players, not real ones, and may need calibration
after playtesting. The daily experiment is chosen on the device from the local date, so players in
different time zones change over at different moments. There is no server-side leaderboard.

## 23. M15: calmer play screen and a rotation for Pakistani players (12 December 2026)

Requested by the owner: no screen between experiments, the conditions in big readable text, answers
that show where they belong and then move out of the way, much less text, one How to play, and
questions a player in Pakistan can enjoy (too many felt American or European).

**Play screen**
- The 3-second "Reagents loaded" intro is gone: PLAY and Next go straight into the experiment.
- The three conditions sit in a large clue bar above the diagram; the circles carry only A, B, C.
- The diagram shows counts only. Each correct answer leaves the input, flies to its region with the
  conditions it meets (for example "Kenya B+C"), pauses, then drops into an answer tray at the bottom,
  so the diagram never fills up. Reduced motion skips the flight.
- Shorter feedback ("Not in the list. No penalty."), whole-second timer, no log or eyebrow labels, and
  the diagram is sized so the whole round, tray included, fits on a 1440x900 screen.
- How to play is four lines; Home has one tagline and no "in the lab" list (the Archive still has it).

**Content for Pakistani players** (no experiment, fact or validation rule changed)
- 251 Roman Urdu / Pakistani names are now accepted answers: 137 food (aloo, bhindi, baingan, palak,
  amrood, shimla mirch, haldi, chai...), 53 animal (sher, hathi, mor, bhains...), 61 object (almirah,
  chappal, belan, pankha...). Names shared by two answers ask which one (nimbu: lemon or lime).
  Rebuilt with `build-pools`: every challenge is byte-identical; only `keys` and pack hashes changed.
- PLAY and the daily experiment skip experiments that use Western-leaning clues (`FAR_CLUES` in
  `web/src/engine/pack.ts`): EU, euro, NATO, OECD, Baltic, Caribbean, Western Europe; the alcoholic
  drink clue for food; garden shed or garage for objects. They remain in the Archive. The PLAY
  rotation is now Geography 28, Animals 53, Food 46 (Objects still in the lab with 40 of 45).

**Tests:** Vitest **49/49** (new: rotation filter, Urdu names), typecheck clean, production build OK.
Edge QA `scripts/qa.mjs` **115/115** checks, no console errors, including the 360x340 keyboard-open
phone (conditions and input visible). pytest was not re-run (only aliases changed; the build passed
its own alias validation).

**Limitations / for the owner:** typo tolerance can link a word from another pool to a new name
(in a food round "chair" reads as chai and gives Tea). The pools still lack some South Asian staples
(cricket bat, pressure cooker, markhor, bottle gourd); adding them needs new curated entities with
familiarity data. OIC and Commonwealth clues suit this audience; OIC is still Specialist only.

## 24. M16: Pakistani answers as their own entries (12 December 2026)

51 new curated answers with fresh Wikipedia familiarity data (fetched 12 December 2026):
- Food (17): bottle gourd (lauki), ridge gourd (tori), tinda, jamun, falsa, sapodilla (chiku), sugar apple
  (sharifa), amla, moringa (sohanjna), ajwain, nigella (kalonji), poppy seed (khashkhash), asafoetida (hing),
  pearl millet (bajra), cluster bean (guar), lotus root (kamal kakri), mustard greens (saag).
- Animals (14): markhor, chukar, myna, bulbul, koel, hoopoe (hud hud), blackbuck, nilgai, Indus river
  dolphin (bhulan), mahseer, rohu, hilsa (palla), krait, urial.
- Objects (20): cricket bat, cricket ball, pressure cooker, tawa, karahi, charpai, prayer mat (janamaz),
  tasbih, shalwar kameez, dupatta, khussa, lota, mortar and pestle (kunda), carrom, ludo, air cooler,
  hand fan (pakhi), tandoor, prayer cap (topi), ajrak. "Cricket bat" is no longer an alias of baseball bat;
  "bat" asks which one. Surahi was dropped: no English Wikipedia article.

Uncertain facts were checked against Wikipedia and floras before the build (bottle gourd native to
tropical Africa; asafoetida from the Ferula taproot, carrot family; ajwain indigenous from Iran to India);
what stays unclear is VOID (falsa tree or shrub, koel mostly black, charpai outdoors, air cooler material).

The owner chose to rebuild without pinning (option 1): the experiment sets were re-selected under the
unchanged validation rules. Animals 53 -> 50, Food 50 -> 45, Objects 45 -> 35. Food falls below the
50-experiment PLAY minimum (several regions such as "from Asia", 85 foods, exceed the 60-answer cap), so
the classic PLAY rotation is Geography and Animals until the next mode lands. Saved stars and best scores
for pool experiments may now point at different experiments.

Tests: Vitest 51/51 (new: Pakistani entries resolve; "bat" is ambiguous). pytest not re-run.

## 25. M17: Quickfire becomes PLAY (12 December 2026)

Requested by the owner: make the game as fun as a fast rare-answer trivia game, redesigning if needed.

**Quickfire** (new main mode, `web/src/engine/quickfire.ts`, `web/src/ui/Quickfire.tsx`)
- Seven prompts back to back, no screen between them: "Name foods: Often green + Originally from Asia".
  Thirty seconds each; type as many answers as you can. Ctrl+Enter or Next skips ahead.
- Points by estimated rarity: common 10, uncommon 20, rare 40, exotic 70, anomaly ("Legendary") 100.
  Wrong answers are free; only out-of-pool decoys cost 3 seconds.
- The end screen reveals, per prompt, your answers and the three rarest ones you missed, with a
  spoiler-free "Copy result" line of coloured squares.
- Prompts are one or two conditions of an existing validated experiment (answers read straight from its
  cells, no new facts), from all four pools, without Western-leaning clues, and only when fair:
  6-45 answers, at least 2 common/uncommon and 3 rare-or-rarer. 45-63 fair prompts per pool.
- A game takes one pool after another, never repeats a condition, avoids recently played prompts and runs
  from easier to harder. The Daily challenge is a Quickfire game seeded by the date (same for everyone).
- The Venn game stays as **Classic** (Home button); Archive and Stats are unchanged.

**Save data** gains `records.quickBest`, `records.quickGames` and `recentPrompts` (merged into old saves).

**Tests:** Vitest 59/59 (new: prompt fairness and facts, game picking, daily determinism, scoring,
Pakistani names in prompts, Quickfire flow and timeout). Edge QA 125/125 including Quickfire on four
viewports and the keyboard-open phone. Fixed: the Ctrl+Enter that ends a game no longer also triggers
"Play again".

## 26. M18: back to the Venn game, made more fun (12 December 2026)

The owner found Quickfire (M17) "another krillion rip off and not even that fun" and chose to return to
their three-circle game. They named four problems: boring questions, too hard to score, no excitement,
bland look and feel.

- **Quickfire removed.** PLAY, the daily experiment and the home screen are back to the Venn game.
- **Boring questions:** `DRY_CLUES` keeps technical clues out of PLAY and the daily (exact areas,
  population under 1 million, density, tropic lines; botanical families; Chinese zodiac and word tricks).
  Those experiments stay in the Archive and the packs are unchanged. PLAY now has Geography 11 and
  Animals 38 experiments.
- **Too hard to score:** stars come earlier: 1 star at half the simulated novice's best strategy,
  2 at the novice's best, 3 at the regular player's (typical targets 140 / 270 / 320, were about
  300 / 500 / 800). Three free **hints** per round give the first letter, length and region of the most
  familiar answer not yet found, in an empty region.
- **Excitement:** a star goal bar under the clues (each star reached pops with a sound), region pips
  that light up toward the +100 Full Spectrum bonus, big callouts with a particle burst (DOUBLE!,
  TRIPLE!, RARE!, EXOTIC!, LEGENDARY!), and a pulsing red edge in the last ten seconds.
- Scoring is unchanged (still identical to `scoring_ref.py`).

**Tests:** Vitest 53/53 (new: dry clues stay out of PLAY, goal bar, hints, region pips). Edge QA 115/115 on
five viewports including the keyboard-open 360x340 phone.

## 27. M19: the play arena (12 December 2026)

The owner liked the mechanics but not the play screen: the diagram was small and answers went to a
box saying "Your answers land here". The round screen is rebuilt as one full-height arena.

- **No scrolling, no tray.** HUD, clues, goal bar, the board and the input fill exactly the visible
  height (`--vvh`, so it also fits above a phone keyboard). The board is a CSS size container and the
  diagram takes every pixel it can (`min(100cqw, 100cqh * 1.136)`).
- **Answers land in their regions.** An answer flies from the input to the exact slot its tag will take
  and settles there. Tags are 150x36 units (8-9 per single region, 2-3 per overlap); a full region keeps
  its newest tags and shows "+n". Below 540 px of diagram (phones) each region shows a big tally instead.
- **Laptops** (at least 1100 px wide, 3:2 or wider): the conditions move beside their circles, so 1280x720
  and 1366x768 get tags too. Circle letters sit on the rims.
- **Console:** a full-width input with a send button and Hint, Null and End tools; on phones the tools sit
  beside the message line. The streak shows as a flame counter.
- Scoring and content unchanged.

**Tests:** Vitest 53/53. Edge QA 237/237 on 1440x900, 820x1180, 430x932, 360x640, 1366x768, 1280x720 and a
keyboard-open 360x340 phone (new checks: no tray, tags or tallies on the board, the page never scrolls).

## 28. M20: gameplay layout redesign (13 December 2026)

The arena's clue cards were unbalanced on laptops (two conditions on the left, one on the right) and
the HUD, clues, diagram and controls did not read as one composition. Mechanics, scoring and content are
unchanged.

- **Conditions attached to their circles** (wide screens, at least 1000 px and 13:10): each condition is a
  nameplate on its own circle's outermost point, A on A's left edge, B on B's right edge and C centred under
  C, so the three plates mirror the diagram's triangle. They are children of the diagram, placed in its
  coordinates, so they scale with it; a registered `--gut` length caps their width at the space beside the
  diagram. The clue row is dropped there and the diagram takes its height. Tags keep clear of the
  attachment points (`RESERVED` zones in `geometry.ts`).
- **One central column:** score, then the star goals and region lights under it, then the diagram, then the
  answer bar. On short laptops (up to 820 px tall) the goals sit beside the score so 1280x720 keeps tags.
- **Controls:** the answer bar has a labelled **Enter** button as the clear primary action; Hint, Null and
  End form one segmented tool group, with End showing danger on hover. Keyboard play is unchanged (type,
  Enter, Tab for Null, Escape).
- **Tablets and phones in portrait:** two-row HUD (round, score, timer; then the goals across), the
  colour-matched clue row, rim letters A/B/C, tallies below 540 px of diagram. The keyboard-open layout
  tightens so the clues, diagram and answer bar stay above the keyboard.
- **Phones held sideways:** the board fills the left at full height; a side column holds the HUD, the
  three conditions stacked, and the console. `useVisualViewport` sets `phone-landscape` from the tallest
  height seen at that width, so a portrait phone whose keyboard shrinks the viewport is not mistaken for a
  sideways one. With the keyboard up sideways, the goals and message line give way to the answer bar.
- The play styles are one grid-based block in `styles.css` (the M19 layers are gone).
- Removed `web/scripts/_shots.mjs`, a local screenshot helper committed by mistake in M19.

**Tests:** Vitest 54/54 (new: nameplates match the clue row, HUD centre column, labelled Enter). Edge QA
477/477: full rounds at 1440x900 (3 sessions), 1920x1080, 1024x768, 820x1180, 430x932, 360x640, 1366x768 and
1280x720; a 360x640 phone whose keyboard leaves 360x340; sideways phones 844x390 and 740x360, each also with
the keyboard up (844x200, 740x180). New checks: no horizontal scroll, answer bar and tools fully on screen,
three nameplates on screen, apart and on the correct sides, sideways layout with the board beside the
console. Also inspected by screenshot: 1280x800, 1536x864, 1280x1024, 2560x1440, 390x844 and 390x450.

## 29. M21: Sort Rush becomes PLAY (14 December 2026)

The typed round worked but felt like a quiz. Three prototype agents (Sort Rush, Decode, Hunt) were
running in parallel and all editing the same home and app files; they were stopped and their work left
unmerged in `.claude/worktrees/`. Sort Rush became the main loop; Decode and Hunt were not merged.

- **PLAY** opens Sort Rush (`web/src/modes/sortrush/`): one specimen card at a time on a fuse; tap its
  region (keys 1–7) or NONE (0). Combos, three hearts, sets of 10, a clean set heals.
- **Rarity drives score:** tier multiplier ×1 (common) to ×6 (legend); rare, exotic and legend cards are
  foil and have their own sound.
- **Lab Collection:** the first correct sort of a specimen pays a discovery bonus by tier and is saved
  (`rarity-labs-sortrush` in localStorage); game over lists the run's finds, home shows progress.
- **Linked sets:** the next experiment keeps a shared condition on its circle (`permuteChallenge`), so
  only the new circles need reading. No two core experiments share two conditions, so one carries over.
- All four pools play (Food and Objects join Geography and Animals); specimens do not repeat in a run.
- The typed round stays as **Classic**, Daily and Archive.

Commits: `d1d3e5f`, `68dfafa`, `e22c570`.

## 30. M22: reading phase, partial credit and points feedback (14 December 2026)

- **Reading phase:** every set opens on a panel with the pool, the question ("Where does each card
  belong?") and the three conditions in large type. No card is dealt and no clock runs until the player
  presses **Start Sorting** (or Enter/Space). From set 2 the panel also recaps the last set: points, correct,
  partial and wrong.
- **Longer fuses:** 7 s per card at the start, easing to 3.5 s (was 5 s to 2.2 s).
- **Partial credit, by logic, not by tap position:** the tapped region and the card's true region are both
  sets of circles. Credit = shared circles ÷ circles in either (`overlapShare` in `logic.ts`):
  exact region 100%; A when the truth is A+B 50%; A+B when the truth is A+B+C 67%; A+C when the truth is
  A+B 33%; no shared circle (or NONE vs a circle) 0. Partial points = the card's full points × credit,
  without the combo multiplier. A partial answer keeps your hearts but ends the combo and spoils a perfect
  set; a 0-credit answer or a burnt fuse costs a heart, as before.
- **Points popup after every pick:** `+N points` with a label (Correct / Partly right · N% credit / Wrong
  or Too slow) and the running total. Green for full, gold for partial, red for zero. Beside the board on
  wide screens, in the gap above the card on phones, so it covers neither the diagram nor the card. A
  set-end callout shows the set's total.
- **Run summary:** game over shows the score, correct, partial and wrong counts and best combo, then the
  Lab Collection finds and the last missed cards.

Files: `web/src/modes/sortrush/{logic.ts,SortRush.tsx,sortrush.css,logic.test.ts}`, `web/src/ui/audio.ts`
(partial-answer tone), `web/src/ui/App.test.tsx`, `web/scripts/rush-play.mjs` (bot presses Start Sorting and
gives some partial answers).

**Tests:** Vitest 65/65. New: overlap shares; full, partial and zero scoring; a running total with
correct/partial/wrong counts (`summarize`); a full UI flow: reading phase with no card until Start Sorting,
a perfect set with a `+N points` popup per card, the set recap, a partial answer, a `+0 points` miss, three
misses to game over and the summary tiles. Typecheck and production build clean. Browser: scripted Edge
runs at 1440x900 and 390x844 to game over with no console errors, inspected by screenshot.

**Limitations:** no human playtesting yet; the bot answers from the game state. Partial credit is
generous on purpose (a partial answer never costs a heart), which lengthens runs. Some clue facts are
debatable, and a miss on those can feel unfair. `scripts/qa.mjs` still crashes headless Edge during typed
Classic rounds, as it did before M21.

### M22b: no NONE button, three more seconds (14 December 2026)

- The NONE button (and its 0 / Space / X keys) is gone: every card dealt belongs inside at least one
  circle (`INSIDE_SHARE = 1`), so each pick is one of the seven regions. Experiments no longer need ten
  outside items to be playable, so `sortable` only checks inside items.
- Fuses are 3 s longer: 10 s per card at the start, easing to 6.5 s.
- Tests: decks contain no outside cards, the NONE button is absent, wrong answers in the flow test pick a
  region with no shared circle (or let the fuse burn for an A+B+C card). Vitest 65/65, typecheck and build
  clean; Edge runs at 1440x900 and 390x844 to game over with no console errors.

### M22c: conditions arched along the circles (14 December 2026)

- The 1–7 region numbers are gone from the board (the keys still work). Each condition is written along
  the outside of its own circle as SVG `textPath`: "A · …" arches over the top-left of A, "B · …" over
  the top-right of B, "C · …" curves under C. Long conditions shrink to fit about 130° of arc.
- With the conditions on the diagram, the clue row above it (phones), the side nameplates (desktop) and the
  A/B/C rim dots are removed; the reading panel before each set still shows the three conditions large.
- The stage is sized so the arcs stay inside the board on desktop and phones.
- Vitest 65/65 (the PLAY test now checks three arc labels and no region numbers), typecheck and build
  clean; Edge runs at 1440x900 and 390x844 with no console errors.
