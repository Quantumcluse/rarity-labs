# RARITY LABS v0.1

A fast solo arcade knowledge game. Each experiment loads three conditions (one per glowing circle of a
Venn diagram). You have 60 seconds to type countries; each lands in the region where it belongs. The
overlaps are worth more, and estimated-rare answers are worth more again.

![Play screen](docs/screenshots/play.png)

| | |
|---|---|
| ![Title](docs/screenshots/title.png) | ![Recap](docs/screenshots/recap.png) |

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
- **Penalties:** only verified decoys (things that are definitely not countries, such as Texas or
  Paris) cost 3 seconds. Typos, unknown words, duplicates, ambiguous names (*Congo*, *Korea*: you pick),
  VOID answers (data too close to call) and excluded places (*Kosovo*, *Scotland*) cost nothing.
  After 6 unmatched inputs a 0.4 s cooldown applies; there are at most 80 submissions per experiment.
- **Shift:** five experiments ordered easy → hard; the next shift prefers experiments you have not
  played recently.

### Controls

| Key | Action |
|---|---|
| `Enter` | Submit an answer / start / continue |
| `Shift`+`Enter` | Null-claim mode; then `1`–`7` or click a region (`Esc` cancels) |
| `1`, `2` | Choose between ambiguous matches |
| `Ctrl`+`Enter` | End the experiment early |
| `M` (outside the input) or `Alt`+`M` | Mute or unmute |
| `Esc` | Close settings (the timer pauses while settings are open) |

Settings include sound, volume, motion (follow system, reduced or full) and a pattern mode that adds
hatching to the circles so that they are not distinguished by colour alone. Records, settings, recent
experiments and flagged answers are stored in this browser's `localStorage` (key `rarity-labs`, schema
version 1). Use **Export flags** on the shift report to save flags as JSON.

## Content: what ships

- **Pool:** the 193 UN member states plus the Holy See and Palestine (195 countries).
- **Challenges:** **20** validated experiments (content pack 1.1.0). 7,033 candidate triples were
  evaluated and 885 passed every validation check. The variety rules and the approved centre size
  (2–8 answers, or certified empty, with Null-centre designs capped at 40%) are unchanged from pack 1.0.
  The 11 pack 1.0 experiments (EXP-01 to EXP-11) ship unchanged. The 9 new ones (EXP-12 to EXP-20) come
  from fact families added in pack 1.1: World Bank income group, surface area, monarchy, OECD and OIC
  membership. See [docs/CHALLENGE_REVIEW.md](docs/CHALLENGE_REVIEW.md).
- **Region membership** for every experiment, generated from the data:
  [content/REGION_REPORT.md](content/REGION_REPORT.md).
- **Sources and policies:** [content/PROVENANCE.md](content/PROVENANCE.md) and
  [docs/DATA_POLICY.md](docs/DATA_POLICY.md). These cover UN WPP 2024 population (2023 estimate), the
  census-based reliability rule (Eritrea is VOID near population thresholds), Caspian-only coasts
  counting as landlocked, UN M49 continents, Wikidata facts with documented overrides, World Bank income
  groups and FAO surface area (CC BY 4.0), curated OECD, Arab League, OIC and monarchy lists cross-checked
  against Wikidata, and pageview-based rarity.
- **Rarity is estimated** from English Wikipedia pageviews (1 Dec 2025 – 30 Nov 2026) and labelled
  "est." everywhere. It is a familiarity proxy, not a measure of how often players recall an answer.

## Development

### Python pipeline (offline content build)

Requirements: **Python 3.12** (`py -3.12`). Everything stays inside the repository folder.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r pipeline\requirements.txt
.venv\Scripts\python -m pip install -e pipeline --no-deps
cd pipeline
..\.venv\Scripts\python -m pytest -q                 # 30 tests
..\.venv\Scripts\python -m rarity_pipeline build      # rebuild content/ from committed snapshots (no network)
..\.venv\Scripts\python -m rarity_pipeline simulate   # strategy simulation report for the shipped pack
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
npm run qa           # scripted playthrough and screenshots in headless Edge (needs `npm run preview` running)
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
  curated/               hand-curated, sourced lists (pool, landlocked, islands, aliases, decoys, policy, overrides)
  data/snapshot/         committed source snapshots + MANIFEST.json (sha256)
  generator.toml         every generator threshold
  tests/                 pytest
content/
  countries.v1.json      the content pack the game loads (hashed, versioned)
  fixtures/              golden cases generated by Python and replayed by TypeScript
web/
  src/engine/            normalise, resolver, challenge decoding, scoring, round and session logic
  src/ui/                React screens, SVG Venn, audio, storage, styles
  scripts/qa.mjs         Edge-driven playthrough
docs/                    data policy, challenge review, discovery proposal, screenshots
scripts/check.ps1        all automated checks
```

### Python and TypeScript agreement

Python is the reference implementation. The build writes golden fixtures (normalisation, edit
distance, scoring cases, resolver cases, and full scripted rounds on real shipped challenges) and the
TypeScript tests replay them. The two must agree exactly or the tests fail.

## Known limitations (v0.1)

- **Some candidate fact families are unusable.** Fertility, life expectancy, sex ratio and forest cover
  were evaluated and kept in the knowledge base. At every tested threshold they put too many countries
  within the uncertainty margin, so the existing usability rule (at most 4 VOID countries) excludes them.
- **Estimated rarity only.** Observed rarity (how often real players find an answer) needs play data
  and a backend, which are out of scope for v0.1.
- **Solo and local only.** No accounts, daily mode, sharing or multiplayer (R14). Flags stay on the
  device until exported.
- **Countries pool only.** The Elements pool is out of scope.
- **Sound-alike matching** (Double Metaphone) is a TypeScript-only last resort after exact and typo
  matching. It is covered by curated resolver cases, but Python does not mirror it.
- **Desktop-first keyboard play.** Touch devices work (tap regions for Null claims, tap choices), but
  the on-screen keyboard covers part of the Venn on small phones; a compact reagent strip stays above
  the input.
- **Data currency.** Facts reflect the snapshot dates in `PROVENANCE.md` (for example NATO has 32 members, and 26 pool countries use the euro:
  21 euro-area members including Bulgaria plus 5 other users). World Bank income groups are revised every 1 July.
  Rebuilding with fresh snapshots may change challenges. The approved list in `generator.toml` makes the build fail
  rather than silently drop an approved experiment.
- **Owner sign-off pending** for the challenge set, including the 9 new experiments (see the review document).
