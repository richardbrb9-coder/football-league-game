import { describe, expect, it } from 'vitest';
import { PREMIER_LEAGUE as L } from './clubs';
import { lineUp, player, SQUADS } from './squads';
import { highlights, playback, WATCH_SECONDS } from './watch';
import { startWatching, watchTick, kickOff, lineUps, scorers, newGame, nextSeason, table, tick, view, Game, ROUND_SECONDS } from './season';

const day = (d: string) => new Date(d).getUTCDay();
const playRound = (g: Game) => tick(kickOff(g), ROUND_SECONDS);
const playSeason = (g: Game) => { while (g.round < g.rounds.length) g = playRound(g); return g; };
const leagueRounds = (g: Game) => g.rounds.filter((_, i) => !g.stages![i]);

describe('fixtures and calendar', () => {
  it('is a fair double round robin across many seeds and years', () => {
    let g = newGame(L, 'ips', 1);
    for (let s = 0; s < 12; s++, g = nextSeason(g, L, s * 31 + 5)) {
      expect(leagueRounds(g)).toHaveLength(38);
      const seen = new Set<string>();
      const venues: Record<string, string> = {};
      for (const round of leagueRounds(g)) {
        expect(round).toHaveLength(10);
        expect(new Set(round.flatMap((m) => [m.home, m.away])).size).toBe(20);
        for (const m of round) {
          seen.add(m.home + m.away);
          venues[m.home] = (venues[m.home] ?? '') + 'H';
          venues[m.away] = (venues[m.away] ?? '') + 'A';
        }
      }
      expect(seen.size).toBe(380);
      for (const v of Object.values(venues)) expect(v).not.toMatch(/HHHH|AAAA/);
    }
  });

  it('runs August to May over 2-3 days a round, with no Christmas games and time to rest', () => {
    let g = newGame(L, 'ips', 2);
    for (let s = 0; s < 14; s++, g = nextSeason(g, L, s)) {
      const all = leagueRounds(g).flat();
      expect(all[0].date.slice(5, 7)).toBe('08');
      expect(all.at(-1)!.date.slice(5, 7)).toBe('05');
      expect(day(all.at(-1)!.date)).toBe(0);
      leagueRounds(g).slice(0, 37).forEach((r) => {
        const days = new Set(r.map((m) => m.date)).size;
        expect(days).toBeGreaterThanOrEqual(2);
        expect(days).toBeLessThanOrEqual(3);
      });
      expect(all.some((m) => /-12-2[45]$/.test(m.date))).toBe(false);
      const last: Record<string, number> = {};
      for (const m of all) for (const id of [m.home, m.away]) {
        const t = Date.parse(`${m.date}T${m.time}Z`);
        if (last[id]) expect((t - last[id]) / 3.6e6).toBeGreaterThanOrEqual(48);
        last[id] = t;
      }
    }
  });
});

describe('playing a round', () => {
  it('finishes everything at exactly 16 seconds and never changes a decided result', () => {
    const g = kickOff(newGame(L, 'ips', 3));
    const before = JSON.stringify(g.rounds[0]);
    const late = tick(g, 15.9);
    expect(late.live).not.toBeNull();
    expect(late.rounds[0].some((m) => view(late, 0, m).status === 'live')).toBe(true);
    const reopened: Game = JSON.parse(JSON.stringify(late));
    const done = tick(kickOff(reopened), 0.2);
    expect(done.round).toBe(1);
    expect(JSON.stringify(done.rounds[0])).toBe(before);
    expect(done.rounds[0].every((m) => view(done, 0, m).status === 'done')).toBe(true);
    expect(table(done, L).every((r) => r.played === 1)).toBe(true);
  });
});

describe('believable results', () => {
  it('favours strong clubs in season one and lets others win over time', () => {
    const first: Record<string, number> = {};
    let goals = 0, homeWins = 0, draws = 0;
    const N = 60;
    for (let s = 0; s < N; s++) {
      const g = playSeason(newGame(L, 'ips', s * 101 + 9));
      const w = table(g, L)[0].club;
      first[w] = (first[w] ?? 0) + 1;
      for (const m of leagueRounds(g).flat()) {
        const h = m.goals!.filter((x) => x.side === 'home').length, a = m.goals!.length - h;
        goals += h + a; if (h > a) homeWins++; if (h === a) draws++;
      }
    }
    const later = new Set<string>();
    for (let s = 0; s < 6; s++) {
      let g = newGame(L, 'ips', s + 500);
      for (let y = 0; y < 10; y++) g = nextSeason(playSeason(g), L, s * 1000 + y);
      g.history.forEach((h) => later.add(h.club));
    }
    const n = N * 380;
    console.log(first, 'goals', (goals / n).toFixed(2), 'home', (homeWins / n).toFixed(2), 'draw', (draws / n).toFixed(2), 'later champions', later.size);
    expect(goals / n).toBeGreaterThan(2.5);
    expect(goals / n).toBeLessThan(3.2);
    expect(((first.ars ?? 0) + (first.mci ?? 0) + (first.liv ?? 0)) / N).toBeGreaterThan(0.7);
    expect(later.size).toBeGreaterThanOrEqual(6);
  });
});

describe('squads', () => {
  it('gives every club a legal line-up from its own squad, every time', () => {
    for (const c of L.clubs) for (let s = 0; s < 60; s++) {
      const { eleven, subs } = lineUp(c.id, s);
      const ids = [...eleven, ...subs].map((p) => p.id);
      expect(eleven).toHaveLength(11);
      expect(eleven.filter((p) => p.pos === 'GK')).toHaveLength(1);
      expect(subs).toHaveLength(9);
      expect(new Set(ids).size).toBe(20);
      expect(ids.every((id) => SQUADS[c.id].players.some((p) => p.id === id))).toBe(true);
    }
  });
  it('credits every goal to someone in that match, and adds up', () => {
    const g = playSeason(newGame(L, 'ips', 12));
    let goals = 0;
    g.rounds.forEach((ms, i) => ms.forEach((m) => m.goals!.forEach((goal) => {
      goals++;
      const line = lineUps(g, i, m)[goal.side];
      expect([...line.eleven, ...line.subs].map((p) => p.id)).toContain(goal.who);
      expect(player(goal.who!)!.pos).not.toBe('GK');
    })));
    expect(scorers(g, 'all').reduce((n, s) => n + s.goals, 0)).toBe(goals);
  });
});

describe('watching a match', () => {
  it('always lasts 30 seconds, in order, and ends on the real result', () => {
    for (let s = 0; s < 8; s++) {
      const g = playSeason(newGame(L, 'ips', s + 40));
      g.rounds.forEach((ms, i) => ms.forEach((m) => {
        const script = highlights(g, i, m);
        expect(script.at(-1)!.end).toBeLessThanOrEqual(WATCH_SECONDS + 1e-6);
        script.forEach((h, k) => { expect(h.start).toBeGreaterThanOrEqual((script[k - 1]?.end ?? 0) - 1e-6); expect(h.reveal).toBeGreaterThan(h.start); });
        expect(script.some((h) => h.kind !== 'goal')).toBe(true);
        const end = playback(script, WATCH_SECONDS);
        expect(end.done).toBe(true);
        expect(end.goals.length).toBe(m.goals!.length);
        let minute = 0;
        for (let t = 0; t <= WATCH_SECONDS; t += 0.5) { const p = playback(script, t); expect(p.minute).toBeGreaterThanOrEqual(minute); minute = p.minute; }
      }));
    }
  });
  it('joins a game in progress at its score, holds the rest of the round, and never goes backwards', () => {
    for (let s = 0; s < 40; s++) {
      let g = tick(kickOff(newGame(L, 'ips', s)), 5);
      for (const m of g.rounds[0]) {
        const before = view(g, 0, m);
        const joined = startWatching(g, m.home);
        const after = view(joined, 0, m);
        if (before.status !== 'fixture') expect([after.home, after.away]).toEqual([before.home, before.away]);
        const end = watchTick(joined, m.home, WATCH_SECONDS);
        expect(end.live).toBe(g.live);
        const v = view(end, 0, m);
        expect(v.status).toBe('done');
        expect(v.home + v.away).toBe(m.goals!.length);
      }
      // Leave a match half way: the clock picks it up without losing goals.
      const home = g.rounds[0][9].home;
      g = watchTick(startWatching(g, home), home, 12);
      let seen = 0;
      while (g.round === 0) { const v = view(g, 0, g.rounds[0][9]); expect(v.home + v.away).toBeGreaterThanOrEqual(seen); seen = v.home + v.away; g = tick(g, 0.1); }
    }
  });
});
