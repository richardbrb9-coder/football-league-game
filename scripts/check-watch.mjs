// Watches matches in the built game at Android tablet size. Run after `npm run build`.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const out = process.argv[2] ?? '/tmp/shots';
const server = await preview({ preview: { port: 4180 } });
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
async function open(viewport) {
  const page = await (await browser.newContext({ viewport, hasTouch: true })).newPage();
  // Note each sound as it starts, by its length.
  await page.addInitScript(() => {
    window.heard = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.heard.push([+this.buffer.duration.toFixed(1), this.loop]); return start.apply(this, a); };
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://localhost:4180/');
  await page.getByRole('button', { name: 'Premier League' }).tap();
  await page.getByRole('button', { name: 'Spurs' }).tap();
  return page;
}
const shot = (page, n) => page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('football-league-game')));

async function wholeMatch() {
  const page = await open({ width: 1280, height: 800 });
  await page.getByRole('listitem').filter({ hasText: 'Spurs' }).getByRole('button').tap();
  await page.waitForTimeout(200);
  await shot(page, 'w1-sheet');
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Kick off' }).tap();
  const seen = new Set();
  let n = 0;
  while (!(await page.getByText('Full time:').count())) {
    assert.ok(Date.now() - t0 < 40000, 'match never ended');
    const alt = await page.locator('img.banner').getAttribute('alt', { timeout: 60 }).catch(() => null);
    if (alt && !seen.has(alt)) { seen.add(alt); await page.waitForTimeout(400); await shot(page, `w2-${alt.slice(0, 4)}`); }
    if (n++ % 25 === 5) await shot(page, `w3-play${Math.floor(n / 25)}`);
    await page.waitForTimeout(60);
  }
  console.log('watched for', (Date.now() - t0) / 1000, 'seconds; saw', [...seen].join(' '));
  assert.ok(Math.abs((Date.now() - t0) / 1000 - 30) < 1.5);
  const g = await saved(page);
  const m = g.rounds[0].find((x) => x.home === 'tot' || x.away === 'tot');
  const want = ['home', 'away'].map((s) => m.goals.filter((x) => x.side === s).length).join(' - ');
  assert.ok((await page.locator('header').innerText()).includes(want), 'final score differs from the result');
  for (let i = 0; i < 5; i++) { await page.waitForTimeout(i ? 1600 : 700); await shot(page, `w4-ft${i}`); }
  const heard = await page.evaluate(() => window.heard);
  console.log('sounds started:', JSON.stringify(heard), 'highlights seen:', seen.size);
  assert.ok(heard.some(([, loop]) => loop) && heard.length >= 4, 'sounds missing');
  await page.getByRole('button', { name: 'Back to scores' }).tap();
  await page.waitForTimeout(1200);
  await shot(page, 'w5-back');
  await page.getByRole('button', { name: 'Play matchday 2' }).waitFor({ timeout: 20000 });
  await page.getByRole('listitem').filter({ hasText: 'Spurs' }).getByRole('button').tap();
  await page.getByRole('button', { name: 'Watch again' }).tap();
  await page.waitForTimeout(1500);
  assert.equal((await saved(page)).round, 1, 'a replay changed the season');
}
async function joinAndLeave() {
  const page = await open({ width: 800, height: 1280 });
  await page.getByRole('button', { name: 'Play matchday 1' }).tap();
  await page.waitForTimeout(5500);
  await page.locator('li button:has(.text-black)').last().tap();
  await page.waitForTimeout(200);
  await shot(page, 'w6-sheet-portrait');
  await page.getByRole('button', { name: /Watch from/ }).tap();
  await page.waitForTimeout(3000);
  await shot(page, 'w7-portrait');
  await page.getByRole('button', { name: 'Line-ups' }).tap();
  await page.getByRole('button', { name: 'Back to the match' }).tap();
  await page.waitForTimeout(800);
  await page.goBack(); // Android's back button
  await page.getByRole('button', { name: 'Play matchday 2' }).waitFor({ timeout: 20000 });
}
await Promise.all([wholeMatch(), joinAndLeave()]);
assert.deepEqual(errors, []);
console.log('watch checks passed');
await browser.close(); await server.close();
