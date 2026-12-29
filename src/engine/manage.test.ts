import { describe, expect, it } from 'vitest';
import { LEAGUES } from './leagues';
import { autoPick, energyOn, nextMatch, places, sheet, startManaging, stars } from './manage';
import { Game, kickOff, lineUps, newGame, nextSeason, skipRound, table } from './season';
import { SQUADS } from './squads';

const L = LEAGUES[0];
const assistant = (g: Game) => autoPick(g.followed, (id) => energyOn(g.manage!, id, nextMatch(g)?.date));
const reserves = (g: Game) => {
  const left = [...SQUADS[g.followed].players].reverse();
  return places(g.followed).map((pos) => left.splice(Math.max(0, left.findIndex((p) => p.pos === pos)), 1)[0].id);
};
function season(g: Game, choose?: (g: Game) => number[]): Game {
  while (g.round < g.rounds.length) {
    if (choose && g.manage) g = { ...g, manage: { ...g.manage, eleven: choose(g) } };
    g = skipRound(g);
  }
  return g;
}
const points = (choose?: (g: Game) => number[]) => {
  let n = 0;
  for (let s = 0; s < 24; s++) n += table(season(newGame(L, 'bou', s * 77 + 3, !!choose), choose), L).find((r) => r.club === 'bou')!.points;
  return n / 24;
};

describe('managing a club', () => {
  it('has a full, sensible team ready for every club in every league', () => {
    for (const l of LEAGUES) for (const c of l.clubs) {
      const { eleven, par } = startManaging(c.id, newGame(l, c.id, 4).rounds);
      expect(new Set(eleven).size, c.id).toBe(11);
      expect(eleven.every((id) => SQUADS[c.id].players.some((p) => p.id === id))).toBe(true);
      const at = places(c.id);
      expect(SQUADS[c.id].players.find((p) => p.id === eleven[0])!.pos).toBe('GK');
      expect(at).toHaveLength(11);
      expect(par).toBeGreaterThan(1);
      for (const p of SQUADS[c.id].players) { expect(stars(p)).toBeGreaterThanOrEqual(1); expect(stars(p)).toBeLessThanOrEqual(5); }
    }
  });
  it('changes nothing in a followed game', () => {
    const g = newGame(L, 'bou', 8);
    expect(g.manage).toBeUndefined();
    expect(kickOff(g).rounds[0].every((m) => !('sheet' in m))).toBe(true);
  });
  it('plays the chosen team, tires it, and keeps it for watching again', () => {
    let g = newGame(L, 'bou', 5, true);
    const mine = reserves(g);
    g = skipRound({ ...g, manage: { ...g.manage!, eleven: mine } });
    const m = g.rounds[0].find((x) => x.sheet)!;
    const side = m.home === 'bou' ? 'home' : 'away';
    g = { ...g, manage: { ...g.manage!, eleven: assistant(g) } };
    expect(lineUps(g, 0, m)[side].eleven.map((p) => p.id)).toEqual(mine);
    const squad = [...m.sheet!.eleven, ...m.sheet!.subs];
    for (const goal of m.goals!.filter((x) => x.side === side)) expect(squad).toContain(goal.who);
    expect(energyOn(g.manage!, mine[5], m.date)).toBeLessThan(100);
    expect(g.rounds[0].filter((x) => x.sheet)).toHaveLength(1);
  });
  it('rests everyone over the summer and keeps the team', () => {
    const g = season(newGame(L, 'ars', 6, true));
    const next = nextSeason(g, L, 7);
    expect(next.manage!.energy).toEqual({});
    expect(next.manage!.eleven).toEqual(g.manage!.eleven);
    expect(sheet(next).tired).toBe(0);
  });
  it('gives usual results with "Pick for me", and clearly worse ones with the reserves', () => {
    const usual = points();
    expect(Math.abs(points(assistant) - usual)).toBeLessThan(5);
    expect(points(reserves)).toBeLessThan(usual - 12);
  });
});
