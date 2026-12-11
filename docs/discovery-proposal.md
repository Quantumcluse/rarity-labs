# RARITY LABS: discovery and feasibility proposal

*Discovery phase, 11 December 2026. Nothing was built for this proposal: only read-only environment checks and research on hosting and data sources.*

---

## 0. Environment audit (read-only)

| Item | Finding | Impact |
|---|---|---|
| OS | Windows 11 Pro 10.0.26300, 64-bit | Fine |
| CPU / RAM / GPU | i5-8365U (4 cores / 8 threads), 16 GB RAM, Intel UHD 620 | Fine for everything proposed. A local LLM would be slow, so batch/offline use only. |
| Disk | **C: 12.9 GB free**, D: 33.5 GB free | C: is tight. Keep the project, the Python environment and any models on D:. |
| Project folder | `D:\antigravity\Rarity-Labs` exists and is **empty** | Clean start |
| Python | `python` → 3.12.10. **`py` defaults to 3.14** | Possible mix-up. Create the virtual environment explicitly with `py -3.12 -m venv .venv`. |
| Python packages (global) | fastapi 0.167, uvicorn 0.54, pydantic 2.14, numpy 2.5. sqlite 3.49.1 (built in) | Usable, but the project should still get its own virtual environment |
| **Node.js / npm** | **Not installed** | **Blocker for React/Vite.** Node LTS has to be installed before we start building (needs approval). |
| Git | 2.56.0. The global name and email are already `Quantumcluse` / `154213656+Quantumcluse@users.noreply.github.com` | Correct. Also set them repo-locally when the repo is created. `core.autocrlf` isn't set, so add `.gitattributes`. |
| GitHub CLI | 2.106.1 present | Not needed yet |
| Not installed | uv, Docker, sqlite3 command-line tool, Vercel CLI | None of these is needed for the first version |

---

## Deliverable A: Game design

### A1. Verdict on the original intersection mechanic

It's a promising seed but not a game yet. "Mammal + flies + not a bird" has a single answer family: bats. Most players know two names in it ("bat", "flying fox") and then stall for the rest of the timer. Pure intersections have four structural problems:

1. **Binary answer space.** An entity either fits all the conditions or it doesn't. Small intersections lead to dead air; large ones turn into a typing race.
2. **Hard to tune.** A three-way intersection is often tiny or empty, so difficulty swings wildly.
3. **You can't be partly right.** A good near-miss ("flying squirrel") earns nothing and teaches nothing.
4. **Open-world facts.** "Can fly" isn't a clean property in any public dataset. Validating it fairly needs hand-curated data.

### A2. Alternatives considered

| Concept | What the player does | Why it's not the core |
|---|---|---|
| **Pure intersection hunt** (original) | List things that match every condition | See above: dead air and a binary space |
| **Chain Reaction** | Each answer must share a property with the previous one ("France → [shares a border] → Spain → [same first letter] → Sweden") | Clever knowledge-graph use, but the rules are hard to explain at a glance, rarity is secondary, and it's slow. Good as a later mode. |
| **Rarer or Not** | Pick which of two answers is less common | Quick but shallow: no discovery, no typing, close to a popularity-guessing clone |
| **Link Path** | Connect two entities through the knowledge graph | Too slow and too far from arcade pacing |
| **Grouping puzzle** | Sort 16 items into hidden groups | Too close to existing daily puzzles, and it's one-shot rather than open-ended discovery |
| **⭐ Venn Lab** (recommended) | Drop answers into a three-circle Venn diagram. Each region pays differently, and rarity multiplies. | See below |

### A3. Recommended core: **Venn Lab** (the "Experiment")

**In one sentence:** you get a pool (for example *Countries*) and three **Reagents** (conditions). Every answer you type flies into the region of a three-circle Venn diagram that matches exactly the conditions it satisfies. Answers in more circles score more, rarer answers score more, and filling every region pays a bonus.

This fixes the intersection problem at the root:

- **There's never dead air.** An answer that matches only one condition still scores, so even a novice always has something to type.
- **Depth is still there.** The center region (all three conditions) is a small, high-value target, and experts hunt it.
- **Spatial feedback.** You *see* the knowledge structure fill in, and a near-miss lands somewhere visible instead of being rejected.
- **It's built for reasoning.** Some regions are **empty**. A player can bet that a region is impossible (the **Null Hypothesis** claim), and the game can verify that over a closed, curated pool. That's a deduction mechanic, not just recall.
- **Difficulty is tunable from data.** Region sizes and the popularity of valid answers can be computed for every challenge, so difficulty is measured rather than guessed.

**Vocabulary** (one coherent lab metaphor, used lightly): an answer is a *Specimen*, a condition is a *Reagent*, a round is an *Experiment*, an empty-region bet is a *Null Hypothesis*, and the collection of everything you've found is the *Archive*.

#### The 10 questions

1. **What the player does:** reads three conditions (a 3-second reveal), then types answers for 60 seconds. Optionally, they make one Null Hypothesis claim.
2. **What's on screen:** a large glowing three-circle Venn diagram with condition labels on each circle, a command-line-style input at the bottom, the score top-left, and a draining beaker timer on the right. Found answers sit as small tags inside their regions.
3. **What makes them think:** "What's landlocked *and* African *and* small?" Choosing between quick easy answers and hunting the center. Spotting that a region can't have anything in it.
4. **Interaction:** type, press Enter, repeat. The input never loses focus. Ambiguous answers pop up two choices (press 1 or 2). A Null claim is Shift+Enter, then a region number.
5. **Evaluation:** a deterministic pipeline (Deliverable B) turns the text into an entity ID, then checks it against the knowledge base to find its region. The result is one of: placed / outside every circle / not in this pool / ambiguous / not recognised / duplicate.
6. **Points:** region tier × rarity multiplier, plus bonuses for filling every region and for a correct Null claim (see A4).
7. **Excitement:** the flash when a rare answer lands in the center, a "RARE" stamp, the score rolling up, the diagram filling with colour.
8. **Another round:** the recap shows the **rarest answers you missed** in each region ("Nobody thinks of Lesotho"). That plants the next attempt. Your Archive of every country and element you've found also grows.
9. **Alone:** five-experiment sessions (~6 min), personal bests per pool, the Archive, a daily experiment, and stats.
10. **With friends:** the same challenges played simultaneously in a room, or asynchronously through a challenge link. Answers only you found in the room earn an **Exclusive** bonus.

#### Session structure and mixed difficulty

- A session is **5 experiments of 60 seconds** each, about 6–7 minutes including recaps.
- Difficulty follows a random shape template (for example Medium, Easy, Hard, Medium, Wildcard, or Easy, Hard, Wildcard, Medium, Medium). It never simply ramps up.
- Pools alternate. No challenge repeats within the last N sessions (tracked locally).
- **Wildcard modifiers**, one per session:
  - **Catalyst:** one region glows and pays double.
  - **Two-Reagent Sprint:** two circles, 40 seconds.
  - **Rarity Rush:** only Rare-tier answers and above score.
  - *(Near-term)* **Blind Reagent:** the third condition is hidden and revealed by where your answers land. You *infer* the rule.

### A4. Scoring

| Component | Rule |
|---|---|
| Region tier | 1 circle = **10**, 2 circles = **30**, 3 circles (center) = **80**, outside every circle = 0 (a dull fizzle, no penalty) |
| Rarity multiplier | Common ×1 · Uncommon ×1.5 · Rare ×2 · Exotic ×3 · Anomaly ×5 |
| Spread rule | Only in **single-circle** regions: the first 3 answers score in full, later ones score ×0.5. This stops people farming easy answers. |
| Full Spectrum | +100 if every *non-empty* region has at least one answer |
| Null Hypothesis | One claim per round: +60 if the region really is empty, −60 if not |
| Not in this pool / not recognised | **−3 seconds** on the timer, no points lost. This discourages spam without crushing guessing. |
| Duplicate | 0 points, no penalty. The existing tag pulses so you can see where it is. |
| Streaks | **Visual only.** Rewarding streaks with points would reward typing speed. |

**Why thinking beats typing:** one Rare center answer (80 × 2 = 160) is worth more than ten fast single-circle Common answers (about 3×10 per region with the half-rate tail, roughly 90–110).

### A5. Example rounds

All rarity tiers below are illustrative. Real tiers are computed from data (Deliverable B).

#### Round 1: Countries · Reagents: **A Landlocked** · **B In Africa** · **C Population under 5 million**

Valid center answers: Eswatini, Lesotho, Botswana. The Central African Republic's population estimate sits close to 5 million, so the pipeline's **margin rule** marks it *void* for this challenge (typing it shows "not scored: data too close to call", with no penalty).

| Typed | Understood as | Region | Points |
|---|---|---|---|
| `swaziland` | alias → **Eswatini** | A·B·C | 80 × Rare 2 = **160** |
| `Lesotho` | exact | A·B·C | 80 × 1.5 = **120** |
| `botswanna` | fuzzy match → **Botswana** | A·B·C | 80 × 1 = **80** |
| `ethiopia` | exact | A·B | **30** |
| `mongolia` | exact | A·C | **30** |
| `vatican` | alias → **Vatican City** | A·C | 30 × 1.5 = **45** |
| `the gambia` | leading "the" stripped → **Gambia** | B·C | 30 × 1.5 = **45** |
| `mali` | exact | A·B | **30** |
| `brazil` | Brazil | outside | 0. Recap explains: "not landlocked · not in Africa · pop ≈ 200M+" |
| `texas` | *US state* (from a small decoy list of non-countries) | not in pool | "Texas is a US state, not a country", **−3s** |

**Total: 540.** The recap adds: *"Rarest missed: Andorra (Exotic, A·C), Cabo Verde (Rare, B·C)."*

#### Round 2: Chemical elements · **A Gas at room temperature** · **B Symbol doesn't start with the name's first letter** · **C Atomic number ≤ 20**

A·B and A·B·C are **empty**: every gaseous element's symbol matches its English name. That's the Null Hypothesis setup.

| Typed | Region | Points |
|---|---|---|
| `helium`, `neon` | A·C | 30 + 30 |
| `sodium`, `potassium` | B·C (Na, K) | 30 + 30 |
| `radon` | A only | 10 × 1.5 = 15 |
| `tungsten`, `gold` | B only (W, Au) | 15 + 10 |
| `lithium`, `silicon` | C only | 10 + 10 |
| `brass` | *alloy* (decoy) | "an alloy, not an element", −3s |
| `oganesson` | its state at room temperature is only *predicted* | **void** for this challenge (uncertain fact), no penalty |
| **Null claim on the center (A·B·C)** | correct | **+60** |
| **Full Spectrum** (all 5 non-empty regions filled) | ✓ | **+100** |

**Total: 350.** The interesting part was the *deduction*, not typing speed.

#### Round 3: why open-world pools wait. Animals · **A Mammal** · **B Powered flight** · **C Lays eggs**

`platypus` → A·C (Anomaly-tier fame). `bat` → A·B. `flying squirrel` → A only, with the explanation "glides, no powered flight". The A·B·C center is empty, which makes a good Null bet.

This is fun, but "lays eggs" and "powered flight" aren't reliably in Wikidata (aphids give birth to live young, for example), so this pool needs three-valued, hand-curated facts. **It's a near-term pool, not first-night work.**

#### Round 4: a multiplayer room (three friends, Round 1's challenge)

| Answer | Found by | Points per finder |
|---|---|---|
| Lesotho | P1, P2, P3 | 120 (shared, normal points) |
| Eswatini | P3 only | 160 × **1.5 Exclusive** = 240 |
| Andorra | P2 only | 30 × 3 × 1.5 = 135 |

During the round, each player sees only the opponents' **region-fill dots**, not their answers. The recap reveals everything, with "EXCLUSIVE" stamps. The room-level twist is a race to think of what *your friends* won't.

### A6. Why it's fun rather than educational

The core pleasure is **"I bet nobody else thought of that"**, plus a visible board filling up and a scoring curve that rewards a well-judged risk. The learning happens as a side effect of the "rarest missed" recap. There are no lessons, no paragraphs to read, and the time from title screen to typing is under 5 seconds.

**Honest weaknesses:**

- **Pool fatigue.** Closed pools of about 200 entities get learned. Condition combinations keep them fresh for a while, but long-term retention needs a steady stream of new pools (about 2–4 hours of curation each).
- **Can feel like school.** A Venn diagram risks a classroom feel. The arcade presentation has to work hard to counter that.
- **Reading time.** Three conditions take a moment to read, which is why the 3-second reveal exists.

---

## Deliverable B: AI architecture

The principle: **the AI understands the player and the knowledge. It never decides points on its own.** Every score is a pure function of (dataset version, challenge, typed text), so it's reproducible.

### B1. Answer resolution (natural-language processing), essential

The key design choice is **pool-scoped resolution**. Inputs are matched against the roughly 200 candidates in the current pool plus a small list of decoys, not against "everything". That makes fuzzy matching reliable instead of reckless.

| Stage | Technique | Example |
|---|---|---|
| 1. Normalise | Lowercase, strip accents (Unicode normalisation), strip punctuation and leading articles, collapse whitespace | `"  The Gambia!"` → `gambia`, `Côte d'Ivoire` → `cote divoire` |
| 2. Alias lookup | A precomputed index of Wikidata labels and aliases in several languages, curated aliases, and former names | `swaziland` → Eswatini, `holland` → Netherlands, `quicksilver` → Mercury |
| 3. Fuzzy match | Edit distance with transpositions plus Jaro-Winkler, thresholded **and** requiring a clear gap to the second-best candidate | `kyrgistan` → Kyrgyzstan (accepted), `botswanna` → Botswana |
| 4. Phonetic | Precomputed Double Metaphone sound-alike keys | `chekia` → Czechia |
| 5. Ambiguity | Several candidates score about the same → offer a choice, with no time penalty | `congo` → [1] Republic of the Congo, [2] DR Congo |
| 6. Decoy recognition | Small lists of *related but wrong* entities | `texas` → "US state", `steel` → "alloy" |
| 7. Duplicate check | Compare by **entity ID**, never by text | `Chad`, `chad.`, `CHAD` → one specimen |

**Outcomes:** `PLACED(region)` · `OUTSIDE` · `NOT_IN_POOL(type)` · `AMBIGUOUS(options)` · `VOID(reason)` · `UNRESOLVED` · `DUPLICATE`. That's the three-way valid / invalid / uncertain split, made explicit. `UNRESOLVED` text is logged locally for curation. It's never silently marked wrong, it costs only 3 seconds, and it never awards points.

### B2. Knowledge representation and reasoning, essential

- **Entities:** a Wikidata ID, canonical name, aliases and pool membership.
- **Facts:** typed values (yes/no, number, category, set) with **provenance** (source, retrieval date, verified flag) and a **three-valued** state: true / false / unknown-or-contested.
- **Conditions** are a tiny declarative rule format (`continent ∋ Africa`, `population < 5e6`, `symbol_initial ≠ name_initial`) compiled into checks. Each challenge's 7 regions are **precomputed** over the whole pool, which enables:
  - **Closed-world reasoning:** Null Hypothesis bets can be verified because pool membership and facts are complete for curated pools.
  - **Void handling:** an entity with an *unknown* value for a round's condition is excluded from that round, not marked wrong.
  - **Margin rule:** the generator rejects numeric thresholds that fall within ±5–10% of any entity's value. This removes most real-world data disputes.
  - **Policy rules** for genuinely contested facts (Kosovo, Taiwan, Palestine; Egypt and Turkey spanning two continents) are written down explicitly as overrides with a reason attached.
  - **Taxonomy reasoning** (for the near-term animal pool): follow Wikidata's parent-taxon links so that bat → Chiroptera → Mammalia.

### B3. Procedural challenge generation, essential (offline)

This is constraint search. Enumerate every three-condition combination per pool, compute the region sizes, and score each candidate:

- center size between 2 and 8, or deliberately 0 (a Null round)
- at most one or two empty regions
- conditions not too correlated (measured by mutual information over the pool)
- a spread of popularity among the valid answers
- no margin-rule violations

Difficulty = f(center size, popularity of the valid answers, single-region sizes). The result is hundreds of candidates, filtered to a curated shortlist (about 25 per pool) for the first version.

### B4. Rarity estimation, essential with a learning path

- **Cold start (prior):** Wikipedia pageviews (12-month median, resolved through the Wikidata sitelink so that "Georgia" means the country) converted to a percentile within the pool. The percentile maps to an estimated "share of players who'd think of it".
- **Later (calibration):** a Bayesian blend per challenge. The pageview prior is treated as pseudo-observations and updated with observed rates (how often an answer is found when the challenge is played). This makes rarity **challenge-specific**: Chad is common in "landlocked Africa" but rarer in "French-speaking".
- **Fixed vs. dynamic trade-off:** global rarity is stable but blind to context. Dynamic rarity is accurate but can drift and needs data. So: **rarity tables are frozen per day** (the daily experiment scores everyone identically) and recalibrated between days.
- Thresholds once calibrated: Common ≥40% · Uncommon 20–40% · Rare 8–20% · Exotic 2–8% · Anomaly <2%.

### B5. Optional and future intelligence (honest value check)

| Technique | Verdict |
|---|---|
| **Small embedding model** (model2vec `potion-base-8M`: about 30 MB, MIT licence, CPU-only) | Not needed to resolve names in closed pools, and embeddings handle misspelled proper nouns *worse* than edit distance. **Real uses:** clustering unresolved player inputs into **suggested new aliases** for review, detecting near-duplicate challenges, and helping with open-world animal pools. Near-term. |
| **Machine-learned difficulty** | Regression from challenge features to observed scores once logs exist. Near-term. |
| **Challenge selection** | A bandit algorithm (Thompson sampling) on "fun" signals (finish and replay rates). Long-term. |
| **Local LLM** (via Ollama, small quantised model, batch only) | Offline flavour text such as challenge titles ("Mountain Hermits") and paraphrased condition wording, **reviewed by a human**. Never used for facts or scoring. Optional and long-term, and C: is too tight for models today. |
| **Paid APIs** | Not used anywhere |

---

## Deliverable C: Data and sources

| Source | Use | Licence / terms | Size / limits | Notes |
|---|---|---|---|---|
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) via [Query Service](https://www.wikidata.org/wiki/Wikidata:Data_access) | Entities, facts, aliases | Structured data is **CC0** (no attribution required, but we'll credit it anyway) | 60-second query timeout, about 60 s of processing per 60 s per client, **descriptive User-Agent required** (clients without one can be blocked) | Run once at build time, a few MB per pool. **Never download the full dumps** (100+ GB). |
| [Wikimedia Analytics API (pageviews)](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/documentation/access-policy.html) | Popularity prior | Public | **No fixed published limit**: send requests one at a time, set a User-Agent, back off on HTTP 429 | About 300 requests per pool, cached |
| Natural Earth | Cross-check country geography | Public domain *(verify at fetch time)* | Small | Optional second source |
| [wordfreq](https://github.com/rspeer/wordfreq/blob/master/SUNSET.md) | Name familiarity | Data is **CC BY-SA 4.0** and **frozen at 2021** | Small | **Not recommended for v1.** Share-alike could attach to derived rarity data. Pageviews are cleaner. |
| Wikipedia text | Not stored | CC BY-SA | n/a | We store facts, not prose |
| [model2vec](https://huggingface.co/minishlab/potion-base-8M) | Optional embeddings | MIT | ~30 MB | Near-term |

**Quality strategy ("small and verified beats huge and unreliable"):**

pull from source → normalise into a local SQLite working store → apply a reviewed **overrides file** (each decision with a reason) → run validators (completeness, alias collisions, margin rule, region bounds) → export a **frozen, hash-versioned content pack** (JSON, a few hundred KB) plus `PROVENANCE.md`.

Known pitfalls and how to handle them:

- "Instance of country" includes historical states, so filter to UN members plus observers using an explicit list.
- Continents can have several values (Egypt, Russia).
- Pageviews spike around news events, so use a median rather than a total.
- English-language bias in pageviews; optionally aggregate across language editions later.

Everything runs offline after the build step. **No external request is made when a player submits an answer.**

---

## Deliverable D: Technical architecture

### D1. The key decision: "Python is the lab, TypeScript is the arcade"

```
pipeline/  (Python 3.12, offline)  Wikidata/pageviews → SQLite → reasoning,
                                   generation, rarity → content pack (JSON) + tests
content/   (versioned output)      countries.v1.json, elements.v1.json, PROVENANCE.md
web/       (React + Vite + TS)     src/engine/ (pure TS: resolver, evaluator, scoring,
                                   round state machine, no React)  ·  src/ui/  ·  src/audio/
server/    (later, Node + TS)      multiplayer rooms; imports the same engine
```

**Why:** the game engine runs **in the browser**, so:

- solo and daily modes work with no backend at all, offline, with zero hosting cost and no cold starts
- the frontend deploys to Vercel as a static site
- a later multiplayer server imports the *same* engine, so evaluation is identical by construction

The AI engineering lives in the Python pipeline (entity resolution index, knowledge base, constraint-search generator, rarity model). The runtime resolver in TypeScript is checked against **golden test fixtures** emitted by the pipeline.

**Rejected alternative:** a FastAPI runtime backend for everything. It's a single language, but even solo play would need a running Python server, and deploying it means a free host that sleeps and loses SQLite data on restart (verified for Render below). This is a real fork in the road and needs a decision (see the end).

### D2. Components

| Layer | Choice | Rejected |
|---|---|---|
| Frontend | React + Vite + TypeScript, plain CSS with custom properties, SVG Venn diagram, Motion library only for the score/tag animations | Next.js (no server rendering needed), Tailwind (an arcade look needs bespoke CSS anyway), canvas/WebGL engines (overkill) |
| State | `useReducer` round state machine inside the engine | Redux |
| Matching | Small hand-written, tested edit-distance and Jaro-Winkler functions, plus the `double-metaphone` package (licence to verify) | Fuse.js (generic, harder to reason about thresholds) |
| Pipeline | Python standard library plus `httpx`, `pydantic`, `rapidfuzz` (MIT) for alias-collision analysis, `pytest` | pandas (not needed), spaCy (named-entity recognition adds nothing for pool-scoped input) |
| Persistence | Versioned `localStorage` (records, Archive, daily history, settings) | Any database server |
| Multiplayer (near-term) | Node + the `ws` library, in-memory rooms, server-authoritative evaluation using server time | Socket.IO (unnecessary), Vercel Functions WebSockets (see below) |
| Tests | Vitest (engine), pytest (data invariants), Playwright later | — |

### D3. Hosting, verified as far as possible

| Option | Verdict |
|---|---|
| **Vercel Hobby** (frontend) | ✅ Static site. Hobby is **non-commercial personal use only**. Fine for this project. ([plan](https://vercel.com/docs/plans/hobby), [fair use](https://vercel.com/docs/limits/fair-use-guidelines)) |
| Vercel Functions WebSockets | ❌ for rooms. Public **beta** since June 2026, connections **close at the function's max duration (300 s on Hobby)**, no shared room state across instances. ([docs](https://vercel.com/docs/functions/websockets)) |
| **Local network** | ✅ Phase 1 multiplayer: laptop runs the server, friends on the same Wi-Fi |
| **Render free** web service | ✅ Simplest internet option. **Sleeps after 15 min idle, about 1 min to wake** (show a "Waking the lab…" screen), local files lost on spin-down. Fine for short-lived in-memory rooms. ([docs](https://render.com/docs/free)) |
| **Cloudflare Workers + Durable Objects** (free plan) | ✅ The best structural fit (one object per room, WebSocket hibernation). Free plan has daily request caps (about 100k/day reported). Needs a transport adapter. ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing)) |
| Hugging Face Spaces | ❌ Docker Spaces now require a paid plan per the docs, and free CPU access is reported as inconsistent in 2026 |
| Koyeb free | ⚠️ Free-tier specs conflict across sources. Unverified, so not recommended without testing. |

Global leaderboards would need a hosted database (for example Cloudflare D1). That's long-term, and its free tier should be evaluated when we get there.

### D4. Security and fairness

- Room codes of 5 characters from an alphabet without look-alike characters (no 0/O, 1/I).
- Server-side rate limit (at most about 4 submissions per second) and a cap of 80 submissions per round. Input capped at 48 characters.
- Nicknames are length-limited. React escapes all displayed text.
- Duplicate checks by entity ID. Content-pack version recorded with every score.
- Solo scores are local and can't be trusted, by definition. Only server-evaluated rooms are "competitive".

---

## Deliverable E: Visual and UX direction

**Direction: "Night-Shift Lab".** A dark laboratory where knowledge glows. The look is bioluminescent reagents, graph paper and specimen tags, with arcade energy. It shouldn't feel like a dashboard.

**Colour palette**
- Ink `#0B0E17` background, faint graph-paper grid `#1C2438`
- Three reagent colours: **Acid** `#B6FF3B`, **Plasma** `#FF3DA8`, **Coolant** `#2FD9FF`. Circles overlap with a *screen* blend, so overlapping regions literally mix colours and the center burns **white-hot**. The colour tells you which conditions a region satisfies.
- Rarity: Common slate, Uncommon green, Rare blue, Exotic violet, Anomaly gold with a holographic shimmer. **Pips (1–5) always accompany colour**, so colour-blind players aren't excluded. There's also an optional pattern-fill mode for the circles.

**Typography** (all OFL-licensed, self-hosted): **Unbounded** for display and the logo (wide, arcade), **Space Grotesk** for interface text, **JetBrains Mono** for scores, timer and tags (fixed-width digits).

**Screens** (each one has a job):

1. **Title = menu.** Animated logo, then **PLAY**, **DAILY EXPERIMENT #n** and **LAB ROOM**, with small Archive, Stats and Settings icons. One click to play. First-time players get an interactive "Calibration" round with on-screen hints instead of instructions to read.
2. **Experiment intro** (3 s). The three reagents slam onto their circles one by one.
3. **Play.** Venn diagram in the center, command-line input (`> _`), score top-left, beaker timer on the right, live log on the side.
4. **Recap** (about 8 s, skippable). Full region reveal, ghost tags for the rarest answers you missed, region bonuses.
5. **Session results.** Total score rolls up, personal-best stamp, "rarest find", share button.
6. **Daily.** The same as Play, plus a date stamp and a share result made of emoji (one square per region).
7. **Lobby.** Room code in big monospace type, player avatars, ready lights, connection dots.
8. **Archive/Stats.** Collection grid (a silhouette for anything not yet found), best scores and accuracy per pool.
9. **Settings** is a modal, not a separate screen.

**Feedback.** Nothing blocks the input and every effect lasts 400 ms or less.

| Event | Visual | Sound |
|---|---|---|
| Placed | Tag flies from the input into its region, score pops up | Pitched blip (higher for more circles) |
| Rare and above | Region flashes, rarity stamp, particles. Anomaly adds a short screen glow. | Rising chime per tier |
| Outside every circle | Tag fizzles at the edge, one-line explanation of which conditions failed | Soft fizz |
| Not in pool / not recognised | Input shakes, red "−3s" on the beaker | Low buzz |
| Duplicate | The existing tag pulses where it sits | Muted tick |
| Ambiguous | Two choice chips with [1]/[2] hints | Neutral ping |
| Last 10 s | Beaker bubbles, timer pulses | Ticking |
| Streak | Glow on the input border (cosmetic only) | — |
| Multiplayer | Opponent region dots fill live, grey "reconnecting" pulse, "left" state | — |

**Audio** is synthesised with the browser's Web Audio API (no licensing issues). Sound effects are on by default, music off. Press M to mute, and the setting is remembered.

**Motion and accessibility:**
- `prefers-reduced-motion` swaps flights for fades and removes shake and particles.
- Visible focus rings. Full keyboard play (Enter, Esc, 1/2, Shift+Enter, M).
- Text contrast at least 4.5:1.

**Responsive:** desktop first. On mobile the Venn takes the top ~45%, the input is pinned above the keyboard, and the log collapses into the last three entries.

---

## Deliverable F: First-night development plan

**Prerequisite (needs approval):** install Node.js LTS. Everything else uses what's already installed, plus packages inside the project.

| Milestone | Content | Estimate | Risk |
|---|---|---|---|
| **M0 Scaffold** | git init (repo-local identity, `.gitattributes`), Vite React TS app, Python virtual environment on D:, README | 30 min | Low |
| **M1 Content pipeline** | Countries (UN 193 + 2 observers) and Elements (118): Wikidata pull, overrides, pageviews, validators, generator → about 25 challenges per pool, decoy lists, golden fixtures, pytest | 1.5–2 h | **Medium.** Fallback if Wikidata fetches misbehave: hand-curated CSV for countries (195 rows is manageable). |
| **M2 Engine** | Resolver, evaluator, scoring, round/session state machine, Vitest suite | 1.5 h | Low |
| **M3 Game UI** | Title, intro, play (SVG Venn, input, timer, log, feedback), recap, results, localStorage records | 2–2.5 h | Medium (polish expands to fill the time available) |
| **M4 Daily and polish** | Daily experiment seeded by date, share text, Web Audio sound effects, reduced motion, README | 1 h | Low |

**Total: about 6.5–7.5 hours.** That's a long evening, honestly. If time runs short, cut in this order: sound → share text → Elements pool. Each milestone gets tested and committed separately, with author and committer verified on each commit.

**Testing:**
- pytest checks data invariants: completeness, no alias collisions across different entities, margin rule respected, center sizes within bounds.
- Vitest covers resolver fixtures (`swaziland`, `the gambia`, `ivory coast`, `kyrgistan`, `congo`→ambiguous, `texas`→decoy, `CHAD.`→duplicate), scoring arithmetic (including the example rounds above), and timer/state transitions.
- Typechecking.
- A manual play checklist.

**Expected result:** a polished, playable 6-minute solo session and a daily experiment across two verified pools, with real entity resolution, Null Hypothesis deduction, rarity scoring, recaps and stored records.

**Known limitations of the first version:**
- Rarity uses only the pageview prior (no player data yet).
- No live multiplayer.
- Only two pools.
- Solo scores can be cheated (they're local).

**Postponed:**

| When | What |
|---|---|
| Near-term | Live rooms (local network → Render or Durable Objects), friend challenge links, Archive screen, Animals pool with three-valued facts, Blind Reagent, alias suggestions mined with embeddings, rarity calibration from play data, installable offline app |
| Long-term | Global daily leaderboard (hosted database), learned difficulty, bandit challenge selection, local-LLM flavour text, Chain Reaction mode, more pools (cities, films, sports) |

---

## Deliverable G: Final recommendation

**What it is:** RARITY LABS is a fast arcade game where you drop answers into a glowing three-circle Venn diagram. Every answer scores by how many circles it hits and how rare it is, and you can win big by proving a region is impossible.

**What's distinctive:** the region-tiered Venn board, the Null Hypothesis deduction bet, and colour-mixing visuals that make the knowledge structure visible. It isn't a list-everything game with a timer. It's a board you fill strategically.

**Why it's fun:** there's always something you can type, there's always a harder target, rare finds feel great, the "rarest missed" recap gives you a reason to go again, and the room-level Exclusive bonus is a natural way to beat friends.

**How the AI matters:**
- Pool-scoped entity resolution that understands `swaziland`, `botswanna` and `the gambia` and asks you about `congo`.
- A knowledge base with provenance, three-valued facts and closed-world reasoning that makes Null bets and void handling fair.
- Constraint-search challenge generation with a margin rule against disputed data.
- A measurable rarity model that moves from a pageview prior to Bayesian calibration on player data.
- An LLM never awards points.

**Why it's realistic:** no paid APIs, no GPU, no database server. A static frontend on Vercel, an offline Python pipeline, and a later small Node room server with documented free-hosting trade-offs.

**First playable release:** the Countries and Elements pools, 5-experiment solo sessions, the daily experiment, the full feedback and recap loop, local records, and a documented way to run it.

---

## Open decisions

1. Should the Venn Lab mechanic be the core?
2. Should the game logic run in the browser (Python only for offline data preparation), or should we use a FastAPI backend at runtime?
3. Is it OK to install Node.js LTS? This is the one blocker in the environment.
4. Are Countries and Elements the right two pools for the first night?

---

## Sources

- [Vercel WebSockets docs](https://vercel.com/docs/functions/websockets) · [Vercel Python WebSocket changelog](https://vercel.com/changelog/websocket-support-is-now-available-for-python-functions) · [Independent Vercel WebSocket test](https://dev.classmethod.jp/en/articles/vercel-functions-websocket-public-beta-verification/) · [Vercel Hobby plan](https://vercel.com/docs/plans/hobby) · [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines)
- [Render free tier](https://render.com/docs/free) · [Render sleep/cold starts](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts)
- [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing) · [Durable Objects free tier changelog](https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier) · [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits)
- [Hugging Face Spaces overview](https://huggingface.co/docs/hub/en/spaces-overview) · [HF cpu-basic quota thread](https://discuss.huggingface.co/t/free-cpu-basic-quota-is-0-on-new-account/180764)
- [Koyeb pricing FAQ](https://www.koyeb.com/docs/faqs/pricing) · [Koyeb sleep thread](https://community.koyeb.com/t/deployment-keeps-sleeping/3300)
- [Wikidata data access](https://www.wikidata.org/wiki/Wikidata:Data_access) · [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) · [WDQS User-Agent enforcement ticket](https://phabricator.wikimedia.org/T402959)
- [Wikimedia Analytics API access policy](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/documentation/access-policy.html) · [Pageviews rate-limit discussion](https://phabricator.wikimedia.org/T219857)
- [wordfreq SUNSET notice](https://github.com/rspeer/wordfreq/blob/master/SUNSET.md)
- [potion-base-8M model card](https://huggingface.co/minishlab/potion-base-8M)
