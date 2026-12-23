import { seasonSlots } from './calendar';
import { League } from './clubs';
import { doubleRoundRobin } from './fixtures';
import { normal, poisson, rng, Rng } from './rng';
import { highlights, playback, secondsAt, WATCH_SECONDS } from './watch';
import { LineUp, lineUp, scorer, startingRatings } from './squads';

export interface Goal { minute: number; side: 'home' | 'away'; /** player id */ who?: number }
export interface Match { home: string; away: string; date: string; time: string; goals: Goal[] | null }
export interface Champion { season: number; club: string; points: number }
export interface Game {
  version: 1;
  league: string;
  season: number;
  /** calendar year the season starts in: only used to work out weekdays, never shown */
  year: number;
  seed: number;
  followed: string;
  ratings: Record<string, number>;
  rounds: Match[][];
  /** the round being played, or next to play; equals rounds.length once the season is over */
  round: number;
  /** seconds into the current round if it has kicked off */
  live: number | null;
  history: Champion[];
  /** seconds watched of games in the current round, by home club */
  watched?: Record<string, number>;
}

export const ROUND_SECONDS = 16;
const MATCH_SECONDS = 6;

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

function buildRounds(league: League, year: number, r: Rng): Match[][] {
  const pairs = doubleRoundRobin(league.clubs.map((c) => c.id), league.rivals, r);
  const slots = seasonSlots(year, r);
  return pairs.map((round, i) => round.map(([home, away], j) => ({ home, away, ...slots[i][j], goals: null })));
}

export function newGame(league: League, followed: string, seed = newSeed()): Game {
  return {
    version: 1, league: league.id, season: 1, year: 2026, seed, followed,
    ratings: startingRatings(Object.fromEntries(league.clubs.map((c) => [c.id, c.touch]))),
    rounds: buildRounds(league, 2026, rng(seed)), round: 0, live: null, history: [],
  };
}

export function nextSeason(game: Game, league: League, seed = newSeed()): Game {
  const r = rng(seed);
  const top = table(game, league)[0];
  // Clubs rise and fall between seasons, so new names reach the top over time.
  const ratings = Object.fromEntries(league.clubs.map((c) => {
    const next = 0.15 + (game.ratings[c.id] - 0.15) * 0.88 + normal(r) * 0.2;
    return [c.id, Math.max(-0.8, Math.min(1.1, next))];
  }));
  return {
    ...game, seed, ratings, season: game.season + 1, year: game.year + 1, round: 0, live: null,
    rounds: buildRounds(league, game.year + 1, r),
    history: [...game.history, { season: game.season, club: top.club, points: top.points }],
  };
}

/** How far above or below their usual level a club is this season. Hidden from the player. */
function form(game: Game): Record<string, number> {
  const r = rng(game.seed ^ 0x5f3759df);
  return Object.fromEntries(Object.keys(game.ratings).sort().map((id) => [id, normal(r) * 0.14]));
}

/** Line-ups for a match. Worked out from the season's seed, so they never need saving. */
export function lineUps(game: Game, round: number, m: Match): { home: LineUp; away: LineUp } {
  const seed = (id: string) => game.seed + round * 7919 + [...id].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7);
  return { home: lineUp(m.home, seed(m.home)), away: lineUp(m.away, seed(m.away)) };
}

function playMatch(m: Match, lines: { home: LineUp; away: LineUp }, season: number, strength: (id: string) => number, r: Rng): Match {
  const gap = strength(m.home) - strength(m.away);
  const goals: Goal[] = [];
  const add = (side: Goal['side'], mean: number) => {
    for (let n = poisson(mean, r); n > 0; n--) {
      const minute = 1 + Math.floor(r() * 90);
      goals.push({ side, minute, who: scorer(lines[side], season, r, minute) });
    }
  };
  add('home', 1.5 * Math.exp(gap * 0.55));
  add('away', 1.2 * Math.exp(-gap * 0.55));
  return { ...m, goals: goals.sort((a, b) => a.minute - b.minute) };
}

/** Decides every result in the round at kick-off, so closing the app part-way cannot change them. */
export function kickOff(game: Game): Game {
  if (game.live !== null || game.round >= game.rounds.length) return game;
  const r = rng(game.seed + 7919 * (game.round + 1));
  const f = form(game);
  const strength = (id: string) => game.ratings[id] + f[id];
  const rounds = game.rounds.map((ms, i) => (i === game.round ? ms.map((m) => playMatch(m, lineUps(game, i, m), game.seed, strength, r)) : ms));
  return { ...game, rounds, live: 0 };
}

export function tick(game: Game, seconds: number): Game {
  if (game.live === null) return game;
  const live = game.live + seconds;
  return live >= ROUND_SECONDS ? { ...game, live: null, round: game.round + 1, watched: undefined } : { ...game, live };
}

/** Opens a game in the current round for watching: from kick-off, or from the minute it has reached. */
export function startWatching(game: Game, home: string): Game {
  const g = kickOff(game);
  if (g.live === null) return g;
  const m = g.rounds[g.round].find((x) => x.home === home)!;
  const v = view(g, g.round, m);
  if (v.status === 'done') return g;
  const from = v.status === 'live' ? secondsAt(highlights(g, g.round, m), v.minute) : 0;
  return { ...g, watched: { ...g.watched, [home]: Math.max(from, g.watched?.[home] ?? 0) } };
}

export function watchTick(game: Game, home: string, seconds: number): Game {
  const t = game.watched?.[home];
  if (t === undefined || t >= WATCH_SECONDS) return game;
  return { ...game, watched: { ...game.watched, [home]: Math.min(WATCH_SECONDS, t + seconds) } };
}

export interface View { status: 'fixture' | 'live' | 'done'; minute: number; home: number; away: number; lastGoal: Goal | null }

/** What the scoreboard shows for a match right now. Kick-off times are staggered across the 16 seconds. */
export function view(game: Game, round: number, m: Match): View {
  const none: View = { status: 'fixture', minute: 0, home: 0, away: 0, lastGoal: null };
  if (!m.goals || round > game.round) return none;
  let minute = 90;
  let status: View['status'] = 'done';
  if (round === game.round) {
    if (game.live === null) return none;
    const kickOffs = [...new Set(game.rounds[round].map((x) => x.date + x.time))].sort();
    const n = kickOffs.length;
    const length = n === 1 ? ROUND_SECONDS : MATCH_SECONDS;
    const start = n === 1 ? 0 : (kickOffs.indexOf(m.date + m.time) * (ROUND_SECONDS - MATCH_SECONDS)) / (n - 1);
    const t = (game.live - start) / length;
    const clock = t < 0 ? 0 : Math.min(90, 1 + Math.floor(t * 90));
    const watched = game.watched?.[m.home];
    if (watched !== undefined && t < 1) {
      const p = playback(highlights(game, round, m), watched);
      if (p.done || p.minute >= clock) {
        const home = p.goals.filter((g) => g.side === 'home').length;
        return { status: p.done ? 'done' : 'live', minute: p.minute, home, away: p.goals.length - home, lastGoal: p.goals.at(-1) ?? null };
      }
    }
    if (t < 0) return none;
    if (t < 1) { status = 'live'; minute = clock; }
  }
  const seen = m.goals.filter((g) => g.minute <= minute);
  const home = seen.filter((g) => g.side === 'home').length;
  return { status, minute, home, away: seen.length - home, lastGoal: seen.at(-1) ?? null };
}

export interface Scorer { player: number; club: string; goals: number }
/** Top scorers this season, counting goals already seen in games in play. */
export function scorers(game: Game): Scorer[] {
  const tally = new Map<number, Scorer>();
  for (let i = 0; i <= game.round && i < game.rounds.length; i++) {
    for (const m of game.rounds[i]) {
      const v = view(game, i, m);
      if (v.status === 'fixture') continue;
      for (const g of m.goals!) {
        if (g.minute > v.minute || g.who === undefined) continue;
        const s = tally.get(g.who) ?? { player: g.who, club: m[g.side], goals: 0 };
        s.goals++;
        tally.set(g.who, s);
      }
    }
  }
  return [...tally.values()].sort((a, b) => b.goals - a.goals);
}

export interface Row { club: string; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number; form: ('W' | 'D' | 'L')[] }

/** League table, including the latest scores of games in play. */
export function table(game: Game, league: League): Row[] {
  const rows = new Map(league.clubs.map((c): [string, Row] =>
    [c.id, { club: c.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, form: [] }]));
  const add = (id: string, f: number, a: number) => {
    const x = rows.get(id)!;
    x.played++; x.gf += f; x.ga += a;
    if (f > a) { x.won++; x.points += 3; x.form.push('W'); }
    else if (f === a) { x.drawn++; x.points++; x.form.push('D'); }
    else { x.lost++; x.form.push('L'); }
  };
  for (let i = 0; i <= game.round && i < game.rounds.length; i++) {
    for (const m of game.rounds[i]) {
      const v = view(game, i, m);
      if (v.status === 'fixture') continue;
      add(m.home, v.home, v.away);
      add(m.away, v.away, v.home);
    }
  }
  const name = new Map(league.clubs.map((c) => [c.id, c.name]));
  return [...rows.values()].sort((a, b) =>
    b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || name.get(a.club)!.localeCompare(name.get(b.club)!));
}
