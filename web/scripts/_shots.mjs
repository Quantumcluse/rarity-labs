// Visual review: plays the first experiment with real answers (from the pack data) at several sizes.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const out = process.argv[2];
const PACKS = ['countries', 'animals', 'food', 'objects'].map((p) => JSON.parse(fs.readFileSync(`../content/${p}.v1.json`, 'utf8')));
const MASK = { 1: 'A', 2: 'B', 4: 'C', 3: 'AB', 5: 'AC', 6: 'BC', 7: 'ABC' };
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const sizes = (process.argv[3] ?? 'desk:1440x900,laptop:1280x720,tablet:820x1180,phone:390x844,small:360x640,kb:360x340').split(',');
for (const s of sizes) {
  const [name, dim] = s.split(':');
  const [w, h] = dim.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:4173/');
  await page.waitForTimeout(600);
  await page.click('.play-btn');
  await page.waitForSelector('[data-testid=play]');
  const labels = await page.$$eval('.clue', (n) => n.map((x) => x.textContent.slice(1)));
  let found;
  for (const p of PACKS) for (const c of p.challenges) if (c.reagents.map((r) => r.label).join('|') === labels.join('|')) found = { p, c };
  const by = {};
  found.p.entities.forEach((e, i) => { const m = MASK[found.c.cells[i]]; if (m) (by[m] ??= []).push(e); });
  const plan = [];
  for (const r of ['ABC', 'AB', 'AC', 'BC', 'A', 'B', 'C']) plan.push(...(by[r] ?? []).sort((a, b) => b.pct - a.pct).slice(0, r.length === 1 ? 10 : 3));
  const shotAt = Number(process.argv[4] ?? 14);
  for (const [i, e] of plan.entries()) {
    await page.fill('#cmd', e.name);
    await page.press('#cmd', 'Enter');
    await page.waitForTimeout(90);
    if (i === 2) { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/a-${name}-flight.png` }); }
    if (i === shotAt) break;
  }
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${out}/a-${name}.png` });
  const over = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  console.log(name, 'typed', Math.min(plan.length, shotAt + 1), 'chips', await page.locator('.chip:visible').count(), 'overflow px', over, 'errors', errs.length ? errs : 'none');
  await page.close();
}
await browser.close();
