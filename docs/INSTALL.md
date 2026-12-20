# Install and run

## Play (no pipeline needed)

Requirements: **Node.js 20 or newer**. The content packs are committed, so the game builds without Python
or network access.

```powershell
cd web
npm ci
npm run dev          # http://localhost:5173
# or a production build
npm run build
npm run preview      # http://localhost:4173
```

The build output in `web/dist/` is a static site (HTML, JS, CSS). It is hosted on GitHub Pages at
https://quantumcluse.github.io/rarity-labs/: `.github/workflows/pages.yml` tests, builds (with
`--base /rarity-labs/`) and deploys it on every push to `main`.

If `node` is not found in a fresh shell, add the folder that contains `node.exe` to `PATH`, for
example `$env:Path = "C:\path\to\node;$env:Path"`.

## Content pipeline (optional, offline)

Requirements: **Python 3.12**.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r pipeline\requirements.txt
.venv\Scripts\python -m pip install -e pipeline --no-deps
cd pipeline
..\.venv\Scripts\python -m rarity_pipeline build          # Geography pack from committed snapshots (about 7 minutes)
..\.venv\Scripts\python -m rarity_pipeline build-pools    # curated pools (animals, food, objects)
..\.venv\Scripts\python -m rarity_pipeline build-pools animals   # one pool
```

Both builds are deterministic and need no network. Only refreshing source data needs it:

```powershell
..\.venv\Scripts\python -m rarity_pipeline fetch               # Geography sources
..\.venv\Scripts\python -m rarity_pipeline fetch-pool animals  # pageviews and sitelinks for a curated pool
```

On Windows consoles set `PYTHONIOENCODING=utf-8` if a report prints non-ASCII names.

## Checks

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1    # pytest, Vitest, typecheck, build
cd web; npm run preview                                         # then, in another shell:
cd web; npm run qa                                              # Edge QA at four viewports
```

`npm run qa` needs Microsoft Edge (set `EDGE_PATH` if it is not in the default location). It plays
scripted shifts across all pools at 1440×900, 820×1180, 430×932 and 360×640, plus a 360×340 view that
stands in for a phone with the keyboard open. It writes screenshots to `qa/` and exits non-zero on a
failed check or a console error. These are scripted runs, not human playtests.
