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

async function fullyInView(page, selector) {
  const box = await page.locator(selector).first().boundingBox();
  const vp = page.viewportSize();
  return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width + 0.5 && box.y + box.height <= vp.height + 0.5;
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
  // a refused claim (the region already has answers) leaves claim mode open: close it
  if (await page.locator('.cmd.null').count()) await page.press('#cmd', 'Escape');
  if (shots) await page.screenshot({ path: `${out}${name}-4-play-full.png` });
  await page.waitForTimeout(1200); // let the last answer fly to its region and settle
  // a large board shows answer tags in their regions; a small one shows a tally per region
  const tags = await page.locator('.play .venn .chip:visible').count();
  const tallies = await page.$$eval('.play .badge.tally', (n) => n.filter((x) => getComputedStyle(x).display !== 'none').reduce((s, x) => s + Number(x.textContent), 0));
  const vennW = await page.$eval('.arena-board .venn', (n) => n.getBoundingClientRect().width);
  const placed = vennW >= 540 ? tags + (await page.$$eval('.play .badge.more', (n) => n.reduce((s, x) => s + Number(x.textContent.replace('+', '')), 0))) : tallies;
  check(`${name}: no answer tray`, (await page.locator('.tray').count()) === 0);
  check(`${name}: ${vennW >= 540 ? 'answer tags' : 'tallies'} on the board (venn ${Math.round(vennW)}px)`, placed > 0, `${placed}`);
  check(`${name}: page does not scroll while playing`, (await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)) <= 1);
  check(`${name}: no horizontal scrolling`, (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1);
  check(`${name}: answer bar and tools on screen`, await fullyInView(page, '.arena .cmd') && await fullyInView(page, '.arena-tools'));
  // wide screens: the conditions are nameplates on their circles, on screen and apart
  const plates = await page.$$eval('.clue-tab', (n) => n.map((x) => x.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom })));
  if (plates.length) {
    const vb = await page.$eval('.arena-board .venn-stage', (n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; });
    const vp = page.viewportSize();
    const apart = plates.every((p, i) => plates.every((q, j) => i === j || p.r <= q.l || q.r <= p.l || p.b <= q.t || q.b <= p.t));
    const [a, b, c] = plates;
    const placed = a.r < vb.l + vb.w * 0.2 && b.l > vb.r - vb.w * 0.2 && c.t > vb.t + (vb.b - vb.t) * 0.8;
    check(`${name}: three nameplates on screen, apart, A left / B right / C below`, plates.length === 3 && apart && placed && plates.every((p) => p.l >= 0 && p.r <= vp.width && p.t >= 0 && p.b <= vp.height));
  } else {
    check(`${name}: clue row visible (no nameplates)`, await inViewport(page, '.clue-bar'));
  }
  await page.press('#cmd', 'Control+Enter');
  await page.waitForSelector('[data-testid=recap]');
  await page.waitForTimeout(900);
  const recapScore = await page.textContent('.recap-score strong');
  report.push({ viewport: name, pool: pack.packId, challenge: ch.id, typed: plan.length + 1, chipsOnBoard: placed, recapScore });
  check(`${name} ${ch.id}: answers placed on the board`, placed >= Math.min(plan.length, 3), `${placed} answers`);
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

/**
 * Small phone with the on-screen keyboard open. The page opens at the phone's full height
 * (360x640) and the viewport then shrinks to 360x340, as it does on Android with
 * interactive-widget=resizes-content: the layout must stay in portrait, not turn sideways.
 */
async function keyboardFit() {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  page.on('pageerror', (e) => errors.push(`keyboard: ${e.message}`));
  await page.goto(url);
  await page.click('.classic-btn');
  await page.waitForSelector('[data-testid=play]');
  await page.setViewportSize({ width: 360, height: 340 });
  await page.focus('#cmd');
  await page.waitForTimeout(300);
  check('keyboard-open phone: stays in the portrait layout', (await page.evaluate(() => document.documentElement.classList.contains('phone-landscape'))) === false);
  check('keyboard-open phone: answer bar fully on screen', await fullyInView(page, '.arena .cmd'));
  await page.screenshot({ path: `${out}keyboard-360x340-play.png` });
  check('keyboard-open phone: input visible', await inViewport(page, '#cmd'));
  check('keyboard-open phone: the three conditions visible', await inViewport(page, '.clue-bar'));
  check('keyboard-open phone: top of the diagram visible', await inViewport(page, '.play-venn .venn'));
  await page.close();
}

/** Phones held sideways: board beside a side column; then the keyboard takes most of the height. */
async function landscapeFit() {
  for (const [w, h, kb] of [[844, 390, 200], [740, 360, 180]]) {
    const tag = `landscape-${w}x${h}`;
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
    await page.goto(url);
    await page.click('.classic-btn');
    await page.waitForSelector('[data-testid=play]');
    await page.waitForTimeout(300);
    for (const word of ['india', 'china', 'dog', 'cat', 'eagle']) await typeAnswer(page, word);
    await page.screenshot({ path: `${out}${tag}-play.png` });
    check(`${tag}: sideways layout`, await page.evaluate(() => document.documentElement.classList.contains('phone-landscape')));
    const board = await page.$eval('.arena-board .venn', (n) => n.getBoundingClientRect());
    const cmd = await page.$eval('.arena .cmd', (n) => n.getBoundingClientRect());
    check(`${tag}: board beside the console`, board.right <= cmd.left + 1, `${Math.round(board.right)} / ${Math.round(cmd.left)}`);
    check(`${tag}: diagram at least 70% of the height`, board.height >= h * 0.7, `${Math.round(board.height)}px`);
    for (const sel of ['.clue-bar', '.arena-hud', '.arena .cmd', '.arena-tools']) check(`${tag}: ${sel} fully on screen`, await fullyInView(page, sel));
    check(`${tag}: no scrolling`, (await page.evaluate(() => Math.max(document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth))) <= 1);
    await page.setViewportSize({ width: w, height: kb });
    await page.focus('#cmd');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}${tag}-keyboard.png` });
    for (const sel of ['.clue-bar', '.arena .hud-score', '.arena .cmd']) check(`${tag} + keyboard: ${sel} fully on screen`, await fullyInView(page, sel));
    await page.close();
  }
}

await run('desktop-1440x900', { width: 1440, height: 900 }, { sessions: 3 });
await run('desktop-1920x1080', { width: 1920, height: 1080 }, { sessions: 1, rounds: 5, extras: false });
await run('desktop-1024x768', { width: 1024, height: 768 }, { sessions: 1, rounds: 5, extras: false });
await run('tablet-820x1180', { width: 820, height: 1180 }, { sessions: 1, rounds: 5 });
await run('large-phone-430x932', { width: 430, height: 932 }, { sessions: 1, rounds: 5 });
await run('small-phone-360x640', { width: 360, height: 640 }, { sessions: 1, rounds: 5 });
await run('laptop-1366x768', { width: 1366, height: 768 }, { sessions: 1, rounds: 5, extras: false });
await run('laptop-1280x720', { width: 1280, height: 720 }, { sessions: 1, rounds: 5, extras: false });
await keyboardFit();
await landscapeFit();
await browser.close();
const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ poolsPlayed: [...poolsPlayed], report, checks: { total: checks.length, failed }, errors }, null, 1));
process.exitCode = failed.length || errors.length ? 1 : 0;
