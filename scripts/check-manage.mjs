// Manages a club in the built game at tablet and phone sizes: picks a team, plays with it and reopens it. Run after `npm run build`.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const out = process.argv[2] ?? '/tmp/shots';
const server = await preview({ preview: { port: 4183 } });
const browser = await chromium.launch({ channel: 'chrome' });
async function manage(name, viewport, league, club) {
  const page = await (await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const look = async (screen) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/m-${name}-${screen}.jpg`, type: 'jpeg', quality: 75 });
    const wide = await page.evaluate(() => [...document.querySelectorAll('main, main button, main span')].filter((e) => e.checkVisibility() && !e.closest('.no-bar, dialog:not([open])') && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().right > innerWidth + 1)).map((e) => e.textContent.slice(0, 40)));
    assert.deepEqual(wide, [], `${name} ${screen}: too wide`);
  };
  const button = (n, exact = false) => page.getByRole('button', { name: n, exact });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem(localStorage.getItem('football-league-game:playing').startsWith('manage:') ? `football-league-game:${localStorage.getItem('football-league-game:playing')}` : 'football-league-game')));
  const tab = (t) => page.getByRole('navigation').getByRole('button', { name: t }).tap();
  await page.goto('http://localhost:4183/');
  // A followed game first, which managing must leave alone.
  await button('Premier League').tap();
  await button('Ipswich').tap();
  await page.waitForTimeout(300);
  const followed = await page.evaluate(() => localStorage.getItem('football-league-game'));
  await tab('More'); await look('more');
  await button('Manage a club').tap(); await look('league');
  await button(league).tap(); await look('club');
  await button(club).tap(); await look('pick');
  // Swap a midfielder for the first player who is not starting.
  const before = (await saved()).manage.eleven;
  await page.locator('.grass button').nth(3).tap(); await look('chosen');
  await page.locator('main li button').first().tap(); await look('swapped');
  const after = (await saved()).manage.eleven;
  assert.equal(before.filter((id) => !after.includes(id)).length, 1, 'exactly one player should change');
  assert.equal(new Set(after).size, 11);
  await tab('Scores'); await look('scores');
  await button('Play matchday 1').tap();
  await page.waitForTimeout(1500);
  await tab('My Team');
  assert.ok(await page.locator('.grass button').first().isDisabled(), 'the team can be changed during a match');
  await tab('Scores');
  await button('Play matchday 2').waitFor({ timeout: 20000 });
  const g = await saved();
  assert.deepEqual(g.rounds[0].find((m) => m.sheet).sheet.eleven, after, 'the chosen team did not play');
  assert.ok(Object.keys(g.manage.energy).length >= 11);
  await page.getByRole('listitem').filter({ hasText: club }).getByRole('button').tap(); await look('sheet');
  assert.ok(await page.getByText('Manager: You').isVisible());
  await button('Back to scores').tap();
  // Tire the team out, then let the assistant choose.
  await page.evaluate(() => { const k = `football-league-game:${localStorage.getItem('football-league-game:playing')}`, s = JSON.parse(localStorage.getItem(k)); s.manage.eleven.forEach((id) => { s.manage.energy[id] = 15; }); localStorage.setItem(k, JSON.stringify(s)); location.reload(); });
  await page.waitForTimeout(500);
  await look('tired-scores');
  await button('Pick your team').tap(); await look('tired');
  await button('Pick for me').tap(); await look('assistant');
  await button('Fixtures').tap(); await look('fixtures');
  assert.equal(await page.evaluate(() => localStorage.getItem('football-league-game')), followed, 'the followed game changed');
  await tab('More'); await button('Follow a team').tap(); await button('Premier League').tap();
  await button('Play matchday 1').waitFor({ timeout: 3000 });
  assert.deepEqual(errors, []);
}
await Promise.all([
  manage('tablet', { width: 1280, height: 800 }, 'Premier League', 'Bournemouth'),
  manage('upright', { width: 800, height: 1280 }, 'La Liga', 'Barcelona'),
  manage('small', { width: 360, height: 640 }, 'Bundesliga', 'Leverkusen'),
  manage('side', { width: 800, height: 360 }, 'Premier League', 'Arsenal'),
]);
await browser.close(); await server.close();
console.log('manage checks passed');
