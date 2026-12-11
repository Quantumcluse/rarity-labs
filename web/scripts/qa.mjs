// Visual QA and scripted playthrough against a running server, using the installed Microsoft Edge.
// Usage: node scripts/qa.mjs [url] [outDir]
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? fileURLToPath(new URL('../../qa/', import.meta.url));
mkdirSync(out, { recursive: true });
const pack = JSON.parse(readFileSync(new URL('../../content/countries.v1.json', import.meta.url), 'utf8'));
const EDGE = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const MASK = { 1: 'A', 2: 'B', 4: 'C', 3: 'AB', 5: 'AC', 6: 'BC', 7: 'ABC' };

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const errors = [];
const report = [];

async function currentChallenge(page) {
  const a = (await page.textContent('.reagent-label.a')).slice(1);
  const b = (await page.textContent('.reagent-label.b')).slice(1);
  const c = (await page.textContent('.reagent-label.c')).slice(1);
  return pack.challenges.find((ch) => ch.reagents[0].label === a && ch.reagents[1].label === b && ch.reagents[2].label === c);
}

function members(ch) {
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
  await page.waitForTimeout(90);
}

async function run(name, viewport, full) {
  const page = await browser.newPage({ viewport });
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[data-testid=title]');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}${name}-1-title.png` });
  await page.click('text=How to play');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}${name}-1b-howto.png`, fullPage: true });
  await page.click('text=Start shift');
  await page.waitForSelector('[data-testid=intro]');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}${name}-2-intro.png` });
  const rounds = full ? 5 : 1;
  for (let i = 0; i < rounds; i++) {
    if (i > 0 || true) await page.keyboard.press('Enter');
    await page.waitForSelector('[data-testid=play]');
    const ch = await currentChallenge(page);
    const by = members(ch);
    // a realistic spread: a few answers per region, rare ones first in the overlaps
    const plan = [];
    for (const r of ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC']) {
      const list = (by[r] ?? []).sort((x, y) => x.pct - y.pct);
      plan.push(...list.slice(0, r.length === 1 ? 5 : 3));
    }
    for (const e of plan.slice(0, 6)) await typeAnswer(page, e.name);
    await typeAnswer(page, 'texas');
    await page.waitForTimeout(150);
    if (i === 0) await page.screenshot({ path: `${out}${name}-3-play-decoy.png` });
    for (const e of plan.slice(6)) await typeAnswer(page, e.name.toLowerCase());
    await typeAnswer(page, 'kyrgistan');
    await typeAnswer(page, 'korea');
    await page.waitForTimeout(200);
    if (i === 0) await page.screenshot({ path: `${out}${name}-4-play-ambiguous.png` });
    await page.keyboard.press('1');
    await page.waitForTimeout(150);
    // null claim on a certified region if there is one, otherwise the centre
    const target = ch.certifiedEmpty[0] ?? 'ABC';
    await page.fill('#cmd', '');
    await page.press('#cmd', 'Shift+Enter');
    await page.waitForTimeout(250);
    if (i === 0) await page.screenshot({ path: `${out}${name}-5-play-null-mode.png` });
    await page.keyboard.press(String(['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'].indexOf(target) + 1));
    await page.waitForTimeout(700);
    if (i === 0) await page.screenshot({ path: `${out}${name}-6-play-full.png` });
    const scoreText = await page.textContent('.hud-score strong');
    await page.press('#cmd', 'Control+Enter');
    await page.waitForSelector('[data-testid=recap]');
    await page.waitForTimeout(1100);
    const recapScore = await page.textContent('.recap-score strong');
    report.push({ viewport: name, round: i + 1, challenge: ch.id, typed: plan.length + 4, hudBeforeEnd: scoreText, recapScore });
    if (i === 0) await page.screenshot({ path: `${out}${name}-7-recap.png`, fullPage: true });
    await page.keyboard.press('Enter');
    if (i < rounds - 1) {
      await page.waitForSelector('[data-testid=intro]');
      await page.waitForTimeout(200);
    }
  }
  if (full) {
    await page.waitForSelector('[data-testid=results]');
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${out}${name}-8-results.png`, fullPage: true });
    const saved = await page.evaluate(() => localStorage.getItem('rarity-labs'));
    report.push({ viewport: name, saved: JSON.parse(saved).records });
  }
  // settings modal
  await page.click('button[aria-label=Settings]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}${name}-9-settings.png` });
  await page.close();
}

await run('desktop', { width: 1440, height: 900 }, true);
await run('mobile', { width: 390, height: 844 }, false);
await run('tablet', { width: 900, height: 1180 }, false);
await browser.close();
console.log(JSON.stringify({ report, errors }, null, 1));
