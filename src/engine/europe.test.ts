import { describe, expect, it } from 'vitest';
import { CUP_SIZE, FIRST_ENTRANTS, PLACES } from './europe';
import { ALL_CLUBS, countryOf, EUROPEAN_CLUBS, LEAGUES } from './leagues';
import { lineUp, SQUADS } from './squads';
import { highlights, playback, WATCH_SECONDS } from './watch';
import { aggregate, cupTable, cupWinner, finishingOrder, firstLeg, Game, kickOff, matchday, newGame, nextSeason, skipRound, table, tieWinner } from './season';

const playSeason = (g: Game) => { while (g.round < g.rounds.length) g = skipRound(g); return g; };

describe('leagues and clubs', () => {
  it('has six leagues, each club once, with a squad that can always field a legal line-up', () => {
    expect(LEAGUES.map((l) => l.clubs.length)).toEqual([20, 20, 20, 18, 18, 18]);
    expect(new Set(ALL_CLUBS.map((c) => c.id)).size).toBe(ALL_CLUBS.length);
    const everyone = ALL_CLUBS.flatMap((c) => SQUADS[c.id].players.map((p) => p.id));
    expect(new Set(everyone).size).toBe(everyone.length);
    for (const c of ALL_CLUBS) for (let s = 0; s < 40; s++) {
      const { eleven, subs, shape } = lineUp(c.id, s);
      expect(eleven, c.id).toHaveLength(11);
      expect(eleven.filter((p) => p.pos === 'GK'), c.id).toHaveLength(1);
      expect(new Set([...eleven, ...subs]).size).toBe(20);
      expect(shape.split('-').reduce((n, x) => n + Number(x), 0)).toBe(10);
    }
  });
  it('fills both European competitions with 36 different clubs', () => {
    for (const cup of ['cl', 'el'] as const) {
      expect(new Set(FIRST_ENTRANTS[cup]).size).toBe(CUP_SIZE);
      for (const l of LEAGUES) expect(FIRST_ENTRANTS[cup].filter((id) => l.clubs.some((c) => c.id === id)), l.id).toHaveLength(PLACES[l.id][cup]);
    }
    const all = [...FIRST_ENTRANTS.cl, ...FIRST_ENTRANTS.el];
    expect(new Set(all).size).toBe(72);
    expect(EUROPEAN_CLUBS.every((c) => all.includes(c.id))).toBe(true);
  });
});

describe.each(LEAGUES.map((l) => [l.name, l] as const))('%s seasons', (_, league) => {
  it('keep a fair fixture list, a sensible calendar and a complete European route', () => {
    const n = league.clubs.length;
    let g = newGame(league, league.clubs[0].id, 77);
    for (let s = 0; s < 4; s++) {
      const leagueRounds = g.rounds.filter((_, i) => !g.stages![i]);
      expect(leagueRounds).toHaveLength((n - 1) * 2);
      expect(new Set(leagueRounds.flat().map((m) => m.home + m.away)).size).toBe(n * (n - 1));
      expect(g.stages!.filter(Boolean)).toHaveLength(17);
      expect(matchday(g, g.stages!.lastIndexOf(null))).toBe((n - 1) * 2);

      // League phase: 8 different opponents, 4 at home, none from the same country.
      for (const cup of ['cl', 'el'] as const) {
        const games = g.rounds.flat().filter((m) => m.cup === cup);
        expect(games).toHaveLength(144);
        for (const id of g.cups![cup]) {
          const mine = games.filter((m) => m.home === id || m.away === id);
          expect(new Set(mine.map((m) => (m.home === id ? m.away : m.home))).size).toBe(8);
          expect(mine.filter((m) => m.home === id)).toHaveLength(4);
        }
        expect(games.filter((m) => countryOf(m.home) === countryOf(m.away))).toHaveLength(0);
      }

      const end = playSeason(g);
      expect(table(end, league).every((r) => r.played === (n - 1) * 2)).toBe(true);
      expect(cupTable(end, 'cl').every((r) => r.played === 8)).toBe(true);
      const sizes = end.rounds.filter((_, i) => end.stages![i] && end.stages![i]!.key !== 'lp').map((r) => r.length);
      expect(sizes).toEqual([16, 16, 16, 16, 8, 8, 4, 4, 2]);

      // Nobody plays twice within two days, once every tie is known.
      const last: Record<string, number> = {};
      const stamps = end.rounds.flatMap((ms) => ms.map((m) => ({ m, t: Date.parse(`${m.date}T${m.time}Z`) })));
      for (const { m, t } of stamps) for (const id of [m.home, m.away]) {
        if (last[id]) expect((t - last[id]) / 3.6e6, `${id} ${m.date}`).toBeGreaterThanOrEqual(40);
        last[id] = t;
      }
      expect(stamps.some(({ m }) => /-12-2[45]$/.test(m.date))).toBe(false);
      const dates = end.rounds.map((ms) => ms.map((m) => m.date).sort()[0]);
      expect(dates).toEqual([...dates].sort());

      // Winners go through, level ties have penalties, and the winner of each final gets into next season's Champions League.
      end.rounds.forEach((ms, i) => ms.filter((m) => m.pens || firstLeg(end, i, m)).forEach((m) => {
        const [h, a] = aggregate(end, i, m);
        expect(!!m.pens).toBe(h === a);
        if (m.pens) expect(m.pens[0]).not.toBe(m.pens[1]);
        else expect(tieWinner(end, i, m)).toBe(h > a ? m.home : m.away);
      }));
      g = nextSeason(end, league, s * 91 + 3);
      for (const cup of ['cl', 'el'] as const) {
        expect(cupWinner(end, cup)).toBeTruthy();
        expect(g.cups!.cl).toContain(cupWinner(end, cup));
        expect(g.history.at(-1)![cup]).toBe(cupWinner(end, cup));
        expect(new Set(g.cups![cup]).size).toBe(CUP_SIZE);
      }
      expect(new Set([...g.cups!.cl, ...g.cups!.el]).size).toBe(72);
      expect(g.cups!.cl).toEqual(expect.arrayContaining(table(end, league).slice(0, PLACES[league.id].cl).map((r) => r.club)));
    }
  });
});

describe('believable football elsewhere', () => {
  it('has likely champions in each league and in Europe', () => {
    const count = (xs: (string | undefined)[]) => Object.entries(xs.reduce<Record<string, number>>((n, x) => ({ ...n, [x!]: (n[x!] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
    const g = newGame(LEAGUES[0], 'ars', 1);
    let seed = 1;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const l of LEAGUES.slice(1)) {
      const wins = count(Array.from({ length: 60 }, () => finishingOrder(l, g.ratings, r)[0]));
      console.log(l.name, wins);
      expect(wins.length, l.name).toBeGreaterThan(1);
      expect(wins[0][1], l.name).toBeGreaterThan(20);
    }
    const ends = Array.from({ length: 40 }, (_, s) => playSeason(newGame(LEAGUES[0], 'ars', s * 17 + 5)));
    console.log('Champions League', count(ends.map((e) => cupWinner(e, 'cl'))), 'Europa League', count(ends.map((e) => cupWinner(e, 'el'))));
    expect(ends.some((e) => e.rounds.flat().some((m) => m.pens))).toBe(true);
  }, 60_000);
});

describe('games saved before Europe was added', () => {
  it('carry on to the end of their season, then join in', () => {
    const now = newGame(LEAGUES[0], 'ips', 9);
    const keep = now.rounds.map((_, i) => i).filter((i) => !now.stages![i]);
    const { stages, cups, ...rest } = now;
    const old: Game = { ...rest, rounds: keep.map((i) => now.rounds[i]), ratings: Object.fromEntries(LEAGUES[0].clubs.map((c) => [c.id, now.ratings[c.id]])) };
    const end = playSeason(JSON.parse(JSON.stringify(old)));
    expect(end.rounds).toHaveLength(38);
    expect(table(end, LEAGUES[0]).every((r) => r.played === 38)).toBe(true);
    const next = nextSeason(end, LEAGUES[0], 4);
    expect(next.cups!.cl).toEqual(expect.arrayContaining(table(end, LEAGUES[0]).slice(0, 5).map((r) => r.club)));
    expect(playSeason(next).rounds.at(-1)).toHaveLength(2);
  });
});

describe('watching a European tie', () => {
  it('ends on the real result', () => {
    const g = playSeason(newGame(LEAGUES[1], 'es-bar', 12));
    g.rounds.forEach((ms, i) => ms.forEach((m) => {
      const end = playback(highlights(g, i, m), WATCH_SECONDS);
      expect(end.goals.length).toBe(m.goals!.length);
    }));
    expect(kickOff(g)).toBe(g);
  });
});
