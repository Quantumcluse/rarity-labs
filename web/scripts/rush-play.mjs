// Plays Sort Rush in a real browser and saves screenshots. Usage: node scripts/rush-play.mjs <url> <outDir> [w] [h] [missEvery]
import { chromium } from 'playwright-core';
const [url, out, w = '1440', h = '900', missEvery = '9'] = process.argv.slice(2);
const EDGE = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const KEYS = { A: '1', B: '2', C: '3', AB: '4', AC: '5', BC: '6', ABC: '7', OUT: '0' };
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url);
await page.waitForSelector('[data-testid="title"]');
await page.screenshot({ path: `${out}/01-home.png` });
const t0 = Date.now();
await page.keyboard.press('Enter');
await page.waitForSelector('.sr-intro');
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/02-intro.png` });
const st = () => page.evaluate(() => { const g = window.__rush; const s = g.set; const c = s && s.deck[s.index];
  return { phase: g.phase, n: s?.number, idx: s?.index, ans: c?.answer, tier: c?.entity.tier, name: c?.entity.name, lives: g.run.lives, score: g.run.score, streak: g.run.streak, fresh: s?.fresh, labels: s?.ref.challenge.reagents.map(r => r.label) }; });
let firstCard = null, shots = new Set(), dealt = 0, log = [];
while (true) {
  const s = await st();
  if (s.phase === 'over') break;
  if (s.phase === 'intro' && s.n === 2 && !shots.has('link')) { shots.add('link'); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/05-linked-intro.png` }); }
  if (s.phase === 'intro') { await page.waitForTimeout(1500); await page.keyboard.press('Enter'); continue; } // read, then start
  if (s.phase !== 'play') { await page.waitForTimeout(60); continue; }
  if (firstCard === null) firstCard = Date.now() - t0;
  dealt++;
  if (dealt === 3) await page.screenshot({ path: `${out}/03-card.png` });
  if (['rare','exotic','anomaly'].includes(s.tier) && !shots.has('rare')) { shots.add('rare'); await page.screenshot({ path: `${out}/06-rare-card.png` }); }
  await page.waitForTimeout(500 + Math.random() * 500); // human-ish reaction time
  const miss = dealt % +missEvery === 0;
  // every 4th card: a partly right answer when the truth is an overlap (one of its circles)
  const part = !miss && dealt % 4 === 0 && s.ans.length >= 2 && s.ans !== 'OUT';
  const given = miss ? (s.ans === 'A' ? 'B' : 'A') : part ? s.ans[0] : s.ans;
  await page.keyboard.press(KEYS[given]);
  log.push(`${s.n}.${s.idx} ${s.name} [${s.tier}] -> ${s.ans}${miss ? ' MISS' : part ? ' PART ' + given : ''}`);
  if (part && !shots.has('part')) { shots.add('part'); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/09-partial.png` }); }
  if (!miss && s.ans !== 'OUT' && !shots.has('hit')) { shots.add('hit'); await page.waitForTimeout(120); await page.screenshot({ path: `${out}/04-hit.png` }); }
  if (miss && !shots.has('miss')) { shots.add('miss'); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/07-miss.png` }); }
  if (dealt > 400) break;
}
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/08-game-over.png` });
const fin = await st();
console.log(JSON.stringify({ firstCardMs: firstCard, dealt, finalScore: fin.score, errors }, null, 1));
console.log(log.slice(0, 40).join('\n'));
await browser.close();
