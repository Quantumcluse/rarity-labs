// Visual QA and scripted cross-pool playthroughs against a running server, using the installed Microsoft Edge.
// Usage: node scripts/qa.mjs [url] [outDir]
// Scripted means scripted: answers come from the content packs. This is not human playtesting.
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? fileURLToPath(new URL('../../qa/', import.meta.url));
mkdirSync(out, { recursive: true });
const load = (f) => JSON.parse(readFileSync(new URL(`../../content/${f}.v1.json`, import.meta.url), 'utf8'));
const PACKS = ['countries', 'animals', 'food', 'objects'].map(load);
const TITLE = (p) => (p.packId === 'countries' ? 'Geography' : p.pool.name);
const DECOY = { countries: 'texas', animals: 'unicorn', food: 'foxglove', objects: 'elephant' };
const EDGE = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const MASK = { 1: 'A', 2: 'B', 4: 'C', 3: 'AB', 5: 'AC', 6: 'BC', 7: 'ABC' };
const REGIONS = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'];

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const errors = [];
const report = [];
const checks = [];
const poolsPlayed = new Set();

function check(name, ok, detail = '') {
  checks.push({ name, ok, detail });
}

async function currentChallenge(page, poolName) {
  const a = (await page.textContent('.reagent-label.a')).slice(1);
  const b = (await page.textContent('.reagent-label.b')).slice(1);
  const c = (await page.textContent('.reagent-label.c')).slice(1);
  for (const pack of PACKS.filter((p) => !poolName || TITLE(p).toUpperCase() === poolName.toUpperCase())) {
    const ch = pack.challenges.find((x) => x.reagents[0].label === a && x.reagents[1].label === b && x.reagents[2].label === c);
    if (ch) return { pack, ch };
  }
  throw new Error(`challenge not found: ${a} / ${b} / ${c}`);
}

function members(pack, ch) {
  const by = {};
  pack.entities.forEach((e, i) => {
    const cell = ch.cells[i];
    if (cell !== '0' && cell !== 'v') (by[MASK[cell]] ??= []).push(e);
  });
  return by;
}

async function typeAnswer(page, text) {
  await page.fill('#cmd', text);
  await page.press('#cmd', 'Enter');
  await page.waitForTimeout(80);
}

async function inViewport(page, selector) {
  const box = await page.locator(selector).first().boundingBox();
  const vp = page.viewportSize();
  return !!box && box.y >= 0 && box.y + Math.min(box.height, 40) <= vp.height;
}

/** One experiment from start to recap; returns the pool played. */
async function playRound(page, name, shots) {
  // no intro screen: the experiment starts straight away
  const play = await page.waitForSelector('[data-testid=play]');
  const poolName = (await play.$eval('.pool-badge', (n) => n.textContent)).trim();
  check(`${name}: no screen between experiments`, (await page.locator('[data-testid=intro]').count()) === 0);
  const { pack, ch } = await currentChallenge(page, poolName);
  poolsPlayed.add(pack.packId);
  const by = members(pack, ch);
  const plan = [];
  for (const r of REGIONS) plan.push(...(by[r] ?? []).sort((x, y) => x.pct - y.pct).slice(0, r.length === 1 ? 4 : 3));
  for (const e of plan.slice(0, 5)) await typeAnswer(page, e.name);
  await typeAnswer(page, DECOY[pack.packId]);
  if (shots) await page.screenshot({ path: `${out}${name}-3-play.png` });
  for (const e of plan.slice(5)) await typeAnswer(page, e.name.toLowerCase());
  const target = ch.certifiedEmpty[0] ?? 'ABC';
  await page.fill('#cmd', '');
  await page.press('#cmd', 'Shift+Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press(String(REGIONS.indexOf(target) + 1));
  await page.waitForTimeout(500);
  if (shots) await page.screenshot({ path: `${out}${name}-4-play-full.png` });
  await page.waitForTimeout(1800); // let the last answer fly to its region and drop into the tray
  const placed = await page.locator('.tray-item').count();
  check(`${name}: diagram shows counts only while playing`, (await page.locator('.play .chip').count()) === 0);
  await page.press('#cmd', 'Control+Enter');
  await page.waitForSelector('[data-testid=recap]');
  await page.waitForTimeout(900);
  const recapScore = await page.textContent('.recap-score strong');
  report.push({ viewport: name, pool: pack.packId, challenge: ch.id, typed: plan.length + 1, chipsOnBoard: placed, recapScore });
  check(`${name} ${ch.id}: answers placed in the tray`, placed >= Math.min(plan.length, 3), `${placed} answers`);
  if (shots) await page.screenshot({ path: `${out}${name}-5-recap.png`, fullPage: true });
  await page.keyboard.press('Enter');
  return pack.packId;
}

async function run(name, viewport, { sessions = 1, rounds = 5, extras = true } = {}) {
  const page = await browser.newPage({ viewport });
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[data-testid=title]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}${name}-1-home.png` });
  check(`${name}: PLAY button visible without scrolling`, await inViewport(page, '.play-btn'));
  // Quickfire (PLAY): seven prompts back to back, then the reveal
  await page.click('.play-btn');
  await page.waitForSelector('[data-testid=quick]');
  check(`${name}: Quickfire prompt and input visible`, (await inViewport(page, '.q-clues')) && (await inViewport(page, '#qcmd')));
  for (let p = 0; p < 7; p++) {
    for (const w of ['india', 'dog', 'apple', 'chair', 'tomato', 'cat', 'knife', 'china']) {
      await page.fill('#qcmd', w);
      await page.press('#qcmd', 'Enter');
    }
    if (p === 0) await page.screenshot({ path: `${out}${name}-q1-play.png` });
    await page.press('#qcmd', 'Control+Enter');
    await page.waitForTimeout(120);
  }
  await page.waitForSelector('[data-testid=quick-results]');
  check(`${name}: Quickfire reveal lists seven prompts`, (await page.locator('.qr-item').count()) === 7);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}${name}-q2-results.png`, fullPage: true });
  await page.click('text=Home');
  await page.waitForSelector('[data-testid=title]');
  for (let s = 0; s < sessions; s++) {
    await page.click('.classic-btn');
    const pools = [];
    for (let i = 0; i < rounds; i++) pools.push(await playRound(page, name, s === 0 && i === 0));
    check(`${name} shift ${s + 1}: five experiments, ${new Set(pools).size} pools`, pools.length === rounds, pools.join(','));
    await page.waitForSelector('[data-testid=results]');
    await page.waitForTimeout(1200);
    if (s === 0) await page.screenshot({ path: `${out}${name}-6-results.png`, fullPage: true });
    await page.click('text=Title');
    await page.waitForSelector('[data-testid=title]');
  }
  if (extras) {
    await page.click('text=Archive');
    await page.waitForSelector('[data-testid=archive]');
    await page.screenshot({ path: `${out}${name}-7-archive.png`, fullPage: true });
    // a pool still in the lab is playable from the Archive
    await page.click('role=tab[name=/Everyday Objects/]');
    await page.click('.archive-item >> nth=0');
    await playRound(page, `${name}-archive`, false);
    await page.waitForSelector('[data-testid=results]');
    await page.click('text=Title');
    await page.click('text=Stats');
    await page.waitForSelector('[data-testid=stats]');
    await page.screenshot({ path: `${out}${name}-8-stats.png`, fullPage: true });
    await page.keyboard.press('Escape');
    await page.click('button[aria-label=Settings]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}${name}-9-settings.png` });
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('rarity-labs')));
    report.push({ viewport: name, recentHistory: saved.recent.length, poolRounds: saved.records.poolRounds });
  }
  await page.close();
}

/** Small phone with the on-screen keyboard open: the visible area is about 360x340. */
async function keyboardFit() {
  const page = await browser.newPage({ viewport: { width: 360, height: 340 } });
  page.on('pageerror', (e) => errors.push(`keyboard: ${e.message}`));
  await page.goto(url);
  await page.click('.play-btn');
  await page.waitForSelector('[data-testid=quick]');
  await page.focus('#qcmd');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}keyboard-360x340-quick.png` });
  check('keyboard-open phone: Quickfire input visible', await inViewport(page, '#qcmd'));
  check('keyboard-open phone: Quickfire prompt visible', await inViewport(page, '.q-clues'));
  await page.goto(url);
  await page.click('.classic-btn');
  await page.waitForSelector('[data-testid=play]');
  await page.focus('#cmd');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}keyboard-360x340-play.png` });
  check('keyboard-open phone: input visible', await inViewport(page, '#cmd'));
  check('keyboard-open phone: the three conditions visible', await inViewport(page, '.clue-bar'));
  check('keyboard-open phone: top of the diagram visible', await inViewport(page, '.play-venn .venn'));
  await page.close();
}

await run('desktop-1440x900', { width: 1440, height: 900 }, { sessions: 3 });
await run('tablet-820x1180', { width: 820, height: 1180 }, { sessions: 1, rounds: 5 });
await run('large-phone-430x932', { width: 430, height: 932 }, { sessions: 1, rounds: 5 });
await run('small-phone-360x640', { width: 360, height: 640 }, { sessions: 1, rounds: 5 });
await keyboardFit();
await browser.close();
const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ poolsPlayed: [...poolsPlayed], report, checks: { total: checks.length, failed }, errors }, null, 1));
process.exitCode = failed.length || errors.length ? 1 : 0;
