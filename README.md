# RARITY LABS V2

A fast solo arcade knowledge game. Each experiment loads three conditions (one per glowing circle of a
Venn diagram). You have 60 seconds to type answers (countries, animals, foods…); each lands in the region
where it belongs. The overlaps are worth more, and estimated-rare answers are worth more again.

Press **PLAY** and a five-experiment shift starts at once, mixed across pools and difficulties.

![Play screen](docs/screenshots/play.png)

| | |
|---|---|
| ![Home](docs/screenshots/home.png) | ![Recap](docs/screenshots/recap.png) |
| ![Archive](docs/screenshots/archive.png) | ![Small phone, keyboard open](docs/screenshots/phone-keyboard.png) |

**Documentation:** [architecture](docs/ARCHITECTURE.md) · [content](docs/CONTENT.md) ·
[install](docs/INSTALL.md) · [provenance](content/PROVENANCE.md) · [Geography challenge review](docs/CHALLENGE_REVIEW.md) ·
pool reviews ([animals](docs/pools/animals.md), [food](docs/pools/food.md), [objects](docs/pools/objects.md)) ·
[V2 log](V2_FINAL_LOG.md)

## Quick start: play

Requirements: **Node.js 20 or newer** (developed with Node 26.15 and npm 11.21).
No network connection, account or paid service is needed at runtime; everything runs in the browser.

```powershell
cd web
npm ci
npm run dev          # http://localhost:5173
```

Production build:

```powershell
cd web
npm run build
npm run preview      # http://localhost:4173
```

On this machine Node lives in `D:\tools\node`. If `node` is not found in a fresh shell, run
`$env:Path = "D:\tools\node;$env:Path"` first.

## How to play

- **Score per answer:** one circle 10, two circles 30, all three 80 points, multiplied by estimated
  rarity: Common ×1, Uncommon ×1.5, Rare ×2, Exotic ×3, Anomaly ×5. In one-circle regions the 4th and
  later answers score half; in two-circle regions, the 5th and later. The centre never decays.
- **Full Spectrum:** +100 when every region that has members has at least one of your answers.
- **Null claim:** once per experiment, bet that a region is empty. +60 if the region is *certified*
  empty, −60 if it has members, 0 if it could not be certified either way.
- **Penalties:** only verified decoys (things that are definitely outside the pool, such as Texas for
  countries or a unicorn for animals) cost 3 seconds. Typos, unknown words, duplicates, ambiguous names (*Congo*, *Korea*: you pick),
  VOID answers (data too close to call) and excluded places (*Kosovo*, *Scotland*) cost nothing.
  After 6 unmatched inputs a 0.4 s cooldown applies; there are at most 80 submissions per experiment.
- **Shift:** five experiments from at least three pools (at most two per pool), ordered easy → hard.
  A history-aware selector avoids experiments you played recently (see [architecture](docs/ARCHITECTURE.md)).
- **Archive:** browse every pool, including pools still in the lab and the Geography Specialist
  collection; play a single experiment or a one-pool shift. **Stats** shows records per pool.
- **End of each experiment:** a *Best answers* panel lists the highest-scoring answers that existed,
  ticked where you found them. VOID details and answer flagging sit in collapsed sections.
- **Stars:** 1–3 per experiment for beating the simulated novice, regular and expert players' best
  strategy (the scores the pipeline already ships in every challenge). Your best stars show in the Archive.
- **Streak:** consecutive correct answers build a streak with rising sound pitch. It is feedback only;
  scoring is unchanged and still matches the Python reference exactly.
- **Daily experiment:** the same core experiment for everyone on a given date (from the active pools),
  with a day streak. Only the first attempt of a day is recorded.
- **Lab rank:** lifetime points move you from Intern to Nobel Candidate (eight ranks), shown on Home and
  on the shift report. **Copy result** puts a spoiler-free summary (stars, regions filled, points) on the
  clipboard.

### Controls

| Key | Action |
|---|---|
| `Enter` | Submit an answer / start / continue |
| `Shift`+`Enter` | Null-claim mode; then `1`–`7` or click a region (`Esc` cancels) |
| `1`, `2` | Choose between ambiguous matches |
| `Ctrl`+`Enter` | End the experiment early (the on-screen buttons show these as tooltips) |
| `M` (outside the input) or `Alt`+`M` | Mute or unmute |
| `Esc` | Close settings (the timer pauses while settings are open); back to Home from Archive or Stats |

Settings include sound, volume, motion (follow system, reduced or full) and a pattern mode that adds
hatching to the circles so that they are not distinguished by colour alone. Records, settings, recent
experiments (the last 150, for the selector's cooldowns), per-pool records and flagged answers are
stored in this browser's `localStorage` (key `rarity-labs`, schema version 1; older saves merge in). Use **Export flags** on the shift report to save flags as JSON.

## Content: what ships

| Pool | Answers | Validated experiments | In PLAY |
|---|---|---|---|
| Geography | 195 countries (193 UN members, Holy See, Palestine) | 57: **50 core** + 7 Specialist | yes |
| Animals | 316 | **53** | yes |
| Food | 196 | **50** | yes |
| Everyday Objects | 373 | **45** | not yet: needs 50 (Archive only) |

- A pool joins PLAY at **50 validated core experiments**. Validation rules are identical for every pool and
  unchanged from pack 1.0; nothing was relaxed to reach a count. Why Objects stops at 45:
  [docs/CONTENT.md](docs/CONTENT.md#everyday-objects-not-yet-in-play).
- **Geography 2.0.0** keeps all 20 approved experiments unchanged and adds 37 built on accessible clues:
  seas, lines of latitude, official languages and name facts. Income, OECD, OIC and demographic clues form
  the optional Specialist collection, which never appears in PLAY.
- **Rarity is estimated** from Wikipedia pageviews (and, for curated pools, language editions), labelled
  "est." everywhere. It is a familiarity proxy, not a measure of how often players recall an answer.
  No percentages are invented.
- Sources and policies: [content/PROVENANCE.md](content/PROVENANCE.md), [docs/DATA_POLICY.md](docs/DATA_POLICY.md)
  and the "Sources and uncertainty" section of each pool review.

## Development

### Python pipeline (offline content build)

Requirements: **Python 3.12** (`py -3.12`). Everything stays inside the repository folder.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r pipeline\requirements.txt
.venv\Scripts\python -m pip install -e pipeline --no-deps
cd pipeline
..\.venv\Scripts\python -m pytest -q                 # full suite, 46 tests (about 21 minutes: several deterministic Geography builds)
..\.venv\Scripts\python -m rarity_pipeline build      # rebuild content/ from committed snapshots (no network)
..\.venv\Scripts\python -m rarity_pipeline simulate   # strategy simulation report for the shipped pack
..\.venv\Scripts\python -m rarity_pipeline build-pools  # curated pools: animals, food, objects (no network)
```

`build` is deterministic: the same snapshots and `pipeline/generator.toml` produce byte-identical
output and the same pack hash. Refreshing the source data needs the network and changes the snapshots:

```powershell
..\.venv\Scripts\python -m rarity_pipeline fetch                    # all sources
..\.venv\Scripts\python -m rarity_pipeline fetch wikidata pageviews # selected sources
```

### Web app

```powershell
cd web
npm test             # Vitest: engine golden tests (shared with Python) and UI tests
npm run typecheck
npm run build
npm run qa           # scripted cross-pool shifts at 4 viewports in headless Edge (needs `npm run preview` running)
```

### Everything at once

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1
```

The script runs pytest, Vitest, the typecheck and the production build, and stops at the first failure.

### Layout

```
pipeline/                Python 3.12 offline pipeline
  rarity_pipeline/       fetch, knowledge base, reagents, generator, simulation, export
  curated/               hand-curated, sourced lists (pool, landlocked, islands, geography_v2, aliases, decoys, policy, overrides)
  pools/<id>/            curated pools: pool.toml, properties.csv, entities.psv, decoys, policy, familiarity cache
  data/snapshot/         committed source snapshots + MANIFEST.json (sha256)
  generator.toml         every generator threshold
  tests/                 pytest
content/
  countries.v1.json      Geography pack (hashed, versioned); animals/food/objects.v1.json for curated pools
  fixtures/              golden cases generated by Python and replayed by TypeScript
web/
  src/engine/            pool-independent engine: pack registry, global selector, resolver, scoring, rounds
  src/ui/                Home, Archive, Stats, Play, recap, SVG Venn, audio, storage, styles
  scripts/qa.mjs         Edge-driven playthrough
docs/                    architecture, content, install, data policy, challenge reviews, screenshots
scripts/check.ps1        all automated checks
```

### Python and TypeScript agreement

Python is the reference implementation. The build writes golden fixtures (normalisation, edit
distance, scoring cases, resolver cases, and full scripted rounds on real shipped challenges) and the
TypeScript tests replay them. The two must agree exactly or the tests fail.

## Known limitations (V2)

- **Everyday Objects is not in PLAY** (45 of 50 validated experiments); see [docs/CONTENT.md](docs/CONTENT.md).
  The M13 standards research did not close the gap: [docs/M13_OBJECTS_RESEARCH.md](docs/M13_OBJECTS_RESEARCH.md).
- **No human playtesting yet.** QA is automated: unit and UI tests plus scripted Edge playthroughs at four
  viewports. Difficulty labels come from a simulated player model, not from players.
- **Estimated rarity only.** Observed rarity needs play data and a backend, which are out of scope.
- **Solo and local only.** No accounts, daily mode, sharing or multiplayer. Flags stay on the device until
  exported. The game is hosted on GitHub Pages: https://quantumcluse.github.io/rarity-labs/
- **Curated pools are hand-curated.** Animals, Food and Objects facts follow stated definitions with
  uncertain cases VOID, but they have had one curator. Owner sign-off is pending for all new experiments.
- **Some Geography fact families are unusable** at every tested threshold (fertility, life expectancy,
  sex ratio, forest cover), because too many countries sit within the uncertainty margin.
- **Sound-alike matching** (Double Metaphone) is TypeScript-only and not mirrored in Python.
- **On-screen keyboards.** The play screen compacts itself when a keyboard is open (log and secondary
  controls hide, the diagram scales), checked in Edge with a 360×340 viewport. Real-device behaviour varies
  by browser.
- **Data currency.** Facts reflect the snapshot dates in `PROVENANCE.md`; World Bank income groups change
  every 1 July. The approved list in `generator.toml` makes a rebuild fail rather than silently drop an
  approved experiment.
