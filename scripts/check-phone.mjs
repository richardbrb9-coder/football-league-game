// Visits every screen of the built game at phone sizes and fails if anything is cut off. Run after `npm run build`.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const out = process.argv[2] ?? '/tmp/shots';
const server = await preview({ preview: { port: 4181 } });
const browser = await chromium.launch({ channel: 'chrome' });
const problems = [];
async function start(name, viewport) {
  const page = await (await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
  const look = async (screen) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/p-${name}-${screen}.jpg`, type: 'jpeg', quality: 75 });
    const cut = await page.evaluate(() => {
      const bad = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const n = walk.currentNode, el = n.parentElement;
        if (!n.data.trim() || !el.checkVisibility() || el.closest('.no-bar')) continue;
        if (document.querySelector('dialog[open]') && !el.closest('dialog')) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        const b = range.getBoundingClientRect();
        if (b.width && (b.left < -1 || b.right > innerWidth + 1)) bad.push(`off screen: ${n.data.trim()}`);
        const t = el.closest('.truncate');
        if (t && !el.closest('p') && t.scrollWidth > t.clientWidth + 1) bad.push(`shortened: ${n.data.trim()}`);
      }
      for (const e of document.querySelectorAll('main, .overflow-y-auto')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`scrolls sideways: ${e.className.slice(0, 40)}`);
      return [...new Set(bad)];
    });
    problems.push(...cut.map((c) => `${name} ${screen}: ${c}`));
  };
  const tab = (t) => page.getByRole('navigation').getByRole('button', { name: t }).tap();
  return { page, look, tab };
}
/** Every league's teams, fixtures and tables on the narrowest phone, where long club names are tightest. */
async function leagues() {
  const { page, look, tab } = await start('leagues', { width: 360, height: 640 });
  await page.goto('http://localhost:4181/');
  for (const [league, team] of [['La Liga', 'Barcelona'], ['Serie A', 'Roma'], ['Bundesliga', 'Leverkusen'], ['Ligue 1', 'Marseille'], ['Eredivisie', 'PSV']]) {
    await page.getByRole('button', { name: league }).tap(); await look(`${league}-pick`);
    await page.getByRole('button', { name: team }).tap(); await look(`${league}-scores`);
    // Show the first European night.
    await page.evaluate(() => { [...document.querySelectorAll('.no-bar button')].find((b) => b.textContent.includes('EUR')).click(); }); await look(`${league}-europe`);
    await tab('Table'); await look(`${league}-table`);
    await page.getByRole('button', { name: 'Champions League' }).tap(); await look(`${league}-cl`);
    await page.getByRole('button', { name: 'Europa League' }).tap(); await look(`${league}-el`);
    await tab('My Team'); await look(`${league}-team`);
    await tab('More'); await page.getByRole('button', { name: 'Change league' }).tap(); await look(`${league}-change`);
  }
}
async function visit(name, viewport) {
  const { page, look, tab } = await start(name, viewport);
  await page.goto('http://localhost:4181/');
  await look('league');
  await page.getByRole('button', { name: 'Premier League' }).tap();
  await look('pick');
  await page.getByRole('button', { name: 'Bournemouth' }).tap();
  await look('scores');
  // Longest names together: Bournemouth against Sunderland, both ways round.
  await page.evaluate(() => {
    const k = 'football-league-game', g = JSON.parse(localStorage.getItem(k));
    const swap = (from, to) => g.rounds[0].forEach((m) => { for (const s of ['home', 'away']) if (m[s] === from) m[s] = '*'; else if (m[s] === to) m[s] = from; for (const s of ['home', 'away']) if (m[s] === '*') m[s] = to; });
    const m = g.rounds[0].find((x) => x.home === 'bou' || x.away === 'bou');
    swap(m.home === 'bou' ? m.away : m.home, 'sun');
    localStorage.setItem(k, JSON.stringify(g)); location.reload();
  });
  await page.waitForTimeout(500);
  await page.getByRole('listitem').filter({ hasText: 'Bournemouth' }).getByRole('button').tap();
  await look('sheet');
  await page.getByRole('button', { name: 'Kick off' }).tap();
  await page.waitForTimeout(1200);
  await look('watch');
  await page.waitForTimeout(29500);
  await look('fulltime');
  await page.getByRole('button', { name: 'Back to scores' }).tap();
  await page.getByRole('button', { name: 'Play matchday 2' }).waitFor({ timeout: 20000 });
  await look('played');
  await tab('Table'); await look('table');
  await page.getByRole('button', { name: 'Bournemouth' }).first().tap(); await look('club');
  await page.getByRole('button', { name: 'Close' }).first().tap();
  await tab('My Team'); await look('team');
  await tab('More'); await look('more');
}
await Promise.all([leagues(), visit('small', { width: 360, height: 640 }), visit('phone', { width: 412, height: 915 }), visit('side', { width: 800, height: 360 })]);
await browser.close(); await server.close();
console.log(problems.join('\n') || 'phone checks passed');
assert.equal(problems.length, 0);
