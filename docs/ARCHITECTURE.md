# Architecture (RARITY LABS V2)

RARITY LABS is a static web game. All content is prepared offline by a Python pipeline and shipped as
versioned JSON content packs. At runtime the browser needs no network, account, server, LLM, GPU or
paid service.

```
pipeline/ (Python 3.12, offline)            content/ (JSON, hashed)          web/ (React + Vite + TypeScript)
  countries: snapshots + curated CSVs  ──►    countries.v1.json   ──┐
  curated pools: pipeline/pools/<id>/  ──►    animals.v1.json     ──┼──►  engine/pack.ts  (PACKS registry)
                                              food.v1.json        ──┤        │
                                              objects.v1.json     ──┘        ▼
                                              fixtures/ (golden cases) engine/session.ts (global selector)
                                                                       engine/round.ts, resolver.ts, scoring
                                                                       ui/ (Home, Archive, Stats, Play…)
```

## Content packs

Every pack has the same shape (`web/src/engine/types.ts`, schema 1 or 2):

- `pool`: name, definition, `noun`/`nounPlural` (used in all UI text: "Type an animal"),
  `idPrefix` and an accent colour;
- `entities`: answers with display name, normalised keys, estimated rarity (`pct`, `tier`) and facts;
- `reagents`: the conditions. Each has a label, a detail sentence and, for generic facts, `yes`/`no`
  phrases that the recap uses to explain a placement;
- `challenges`: three reagent ids, the region code of every entity (one character per entity:
  `0` none, `1`–`7` region bitmask, `v` VOID), certified-empty regions, difficulty and `collection`
  (`core` or `specialist`);
- `decoys` (wrong-category answers that cost 3 seconds) and `policy` (excluded answers, no penalty);
- `scoring`, `rarity` (basis sentence and thresholds), `version` and `hash`.

Because region membership is precomputed, the engine never evaluates facts at runtime. The same engine
code plays every pool.

## Engine (`web/src/engine/`)

| Module | Role |
|---|---|
| `normalize.ts`, `metaphone.ts` | input normalisation, Damerau-Levenshtein, sound-alike fallback |
| `resolver.ts` | maps typed text to an entity, decoy, policy exclusion, ambiguity or nothing; one resolver per pack |
| `challenge.ts` | decodes a challenge's region codes; `factText` explains a placement |
| `scoring.ts`, `round.ts` | scoring rules, round state machine, timer penalties, Null claims |
| `pack.ts` | `PACKS` registry, `ACTIVE_MIN = 50`, `coreChallenges`, `isActive`, cross-pack validation |
| `session.ts` | `pickMixedSession` (global selector) and `pickSession` (single pool) |
| `progress.ts` | best possible answers, star thresholds (from each challenge's simulated players), lab ranks, the daily experiment (FNV-1a hash of the date over the active core experiments), day streaks, answer streaks and share text. Pure functions; nothing here affects scoring |

### Adding a fifth pool

1. Create `pipeline/pools/<id>/` with `pool.toml`, `properties.csv`, `entities.psv`, and optionally
   `decoys.csv`, `policy.csv` (format in [CONTENT.md](CONTENT.md)).
2. `python -m rarity_pipeline fetch-pool <id>` (network, once) and `python -m rarity_pipeline build-pools <id>`.
3. Import the new `content/<id>.v1.json` in `web/src/engine/pack.ts` and append it to `PACKS`.

Nothing else changes. The pool appears in the Archive at once and joins PLAY automatically when it has
at least 50 core experiments. The Python and TypeScript tests discover pools from the registry.

### Global selector (`pickMixedSession`)

PLAY starts a five-experiment shift immediately; there is no category screen.

- **Eligible pools:** pools with at least `ACTIVE_MIN` (50) core experiments. Specialist experiments
  are never drawn. If no pool qualifies (a development build), pools with at least 5 experiments are used.
- **Mix:** at most 2 experiments per pool and at least 3 different pools when 3 or more are active.
- **Difficulty:** a weighted choice of plans (easy-medium-medium-hard-hard most often), ordered easy → hard.
- **No duplicates** within a shift.
- **History-aware cooldowns:** the last 150 experiment ids are kept in `localStorage`. An experiment
  played within the last 20 plays *of its own pool* (capped at 60% of that pool) is excluded while
  alternatives exist; up to 60 plays back, recency lowers its weight; never-played experiments get a
  1.6× boost.
- **Weighted randomisation, not a rotation:** 48 seeded attempts are scored for pool spread, difficulty
  fit and freshness, and the best is used. The seed is the clock, so shifts differ every time; tests
  pass a fixed seed.

## UI (`web/src/ui/`)

- `home.tsx`: Home (PLAY, pool chips, Archive, Stats, How to play, Settings), Archive (every pool,
  including pools still in the lab and the Specialist collection; play one experiment or a pool shift)
  and Stats (rounds, explored experiments, best round and rarest find per pool).
- `Play.tsx`, `Venn.tsx`, `screens.tsx`: intro, play, recap and shift report.
- `storage.ts`: versioned save (`rarity-labs`, v1; new fields merge into old saves): best stars per
  experiment, lifetime points, best answer streak and the daily record were added in M14 without a
  version bump.
- Typography: Outfit (self-hosted via `@fontsource/outfit`) for display and body text, JetBrains Mono for
  numbers only (score, timer, counts). Answer tags use the proportional face so more of each name fits.
- `hooks.ts`: `useVisualViewport` sets `--vvh` and a `kb-open` class when an on-screen keyboard (or a short
  landscape screen) leaves little height. The play screen then hides the log and secondary controls and
  scales the diagram to the visible height. The viewport meta uses `interactive-widget=resizes-content`.
- Accessibility: keyboard-first controls, visible focus outlines, `prefers-reduced-motion` plus a manual
  motion setting, a pattern mode so circles are not told apart by colour alone, and text contrast of at
  least 4.5:1 on the dark background.

## Pipeline (`pipeline/rarity_pipeline/`)

- **Countries:** `fetch` (snapshots, network) → `kb` (knowledge base, curated lists, overrides, VOID
  rules) → `conditions` (reagents) → `generator` (every triple validated, then variety-aware selection)
  → `export` (pack, fixtures, provenance, region report, challenge review). `build` is deterministic.
- **Curated pools:** `pools.py` reads a pool folder, validates data integrity (duplicate articles,
  typo-distance collisions between decoys and answers, VOID limits), computes estimated rarity from
  cached pageviews and sitelinks, and runs the same generator and validation.
- **Validation is shared.** Every pool uses the same constraints (`generator.toml [constraints]`); pools
  override only selection-level settings in `pool.toml`.

## Python and TypeScript agreement

Python is the reference implementation. The build writes golden fixtures (normalisation, scoring,
resolver cases per pool, scripted rounds) and the Vitest suite replays them.
