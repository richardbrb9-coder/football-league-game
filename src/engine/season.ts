import { seasonDays } from './calendar';
import { ALL_CLUBS, countryOf, EUROPEAN_CLUBS, League, LEAGUES, levelOf } from './leagues';
import { BRACKET, Cup, CUP_SIZE, FINAL_GROUNDS, FIRST_ENTRANTS, leaguePhase, PLACES, ROUTE, Stage } from './europe';
import { asLineUp, Manage, Sheet, sheet, startManaging, tire } from './manage';
import { doubleRoundRobin } from './fixtures';
import { normal, poisson, rng, Rng } from './rng';
import { highlights, playback, secondsAt, WATCH_SECONDS } from './watch';
import { LineUp, lineUp, scorer, startingRatings } from './squads';

export interface Goal { minute: number; side: 'home' | 'away'; /** player id */ who?: number }
export interface Match {
  home: string; away: string; date: string; time: string; goals: Goal[] | null;
  /** European games only: league games leave this out */
  cup?: Cup;
  /** the ground, when it is not the home club's */
  ground?: string;
  /** penalty shoot-out score, when one settled the tie */
  pens?: [home: number, away: number];
  /** the managed club's team, once it has kicked off */
  sheet?: Sheet;
}
export interface Champion { season: number; club: string; points: number; /** European winners */ cl?: string; el?: string }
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
  /** what each round is: null for a league round. Games saved before Europe was added have none until their next season. */
  stages?: (Stage | null)[];
  /** the clubs in each European competition this season */
  cups?: Record<Cup, string[]>;
  /** only when the player manages the club they follow */
  manage?: Manage;
}

const names = new Map(ALL_CLUBS.map((c) => [c.id, c.name]));
const nameOf = (id: string) => names.get(id) ?? id;

export const ROUND_SECONDS = 16;
const MATCH_SECONDS = 6;

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** The season's matchdays: league rounds with the European ones in between. Knockout rounds start empty. */
function buildSeason(league: League, cups: Record<Cup, string[]>, year: number, r: Rng): Pick<Game, 'rounds' | 'stages' | 'cups'> {
  const pairs = doubleRoundRobin(league.clubs.map((c) => c.id), league.rivals, r);
  const phase = { cl: leaguePhase(cups.cl, countryOf, r), el: leaguePhase(cups.el, countryOf, r) };
  const stages: (Stage | null)[] = [];
  let games = 0, europe = 0;
  // Clubs who have just played in Europe get the later kick-offs that weekend.
  const tired = (id: string) => (cups.el.includes(id) ? 2 : cups.cl.includes(id) ? 1 : 0);
  const rounds = seasonDays(year, r, league.calendar).map((day): Match[] => {
    if (!day.europe) {
      const round = pairs[games++];
      if (day.after) round.sort((a, b) => Math.max(...a.map(tired)) - Math.max(...b.map(tired)));
      stages.push(null);
      return round.map(([home, away], j) => ({ home, away, ...day.slots[j], goals: null }));
    }
    const [key, leg] = ROUTE[europe++];
    const stage = { key, leg, dates: day.slots.map((x) => x.date) };
    stages.push(stage);
    return key === 'lp' ? (['cl', 'el'] as const).flatMap((cup) => euroMatches(phase[cup][leg - 1], cup, stage)) : [];
  });
  return { rounds, stages, cups };
}

/** Gives European games their dates: Champions League on Tuesday and Wednesday, Europa League on Thursday. */
function euroMatches(pairs: [string, string][], cup: Cup, stage: Stage): Match[] {
  const half = Math.ceil(pairs.length / 2);
  return pairs.map(([home, away], i) => {
    const second = i >= half;
    const date = stage.key === 'f' ? stage.dates[cup === 'el' ? 0 : 1] : cup === 'el' ? stage.dates[2] : stage.dates[second ? 1 : 0];
    const early = stage.key === 'f' ? false : cup === 'el' ? !second : stage.key !== 'sf' && i % half < half / 4;
    return { home, away, date, time: early ? '17:45' : '20:00', goals: null, cup };
  });
}

const startLevels = () => ({
  ...Object.fromEntries(ALL_CLUBS.map((c) => [c.id, c.start ?? levelOf(c.id)])),
  ...startingRatings(Object.fromEntries(LEAGUES[0].clubs.map((c) => [c.id, c.touch]))),
});

export function newGame(league: League, followed: string, seed = newSeed(), managing = false): Game {
  const season = buildSeason(league, FIRST_ENTRANTS, 2026, rng(seed));
  return {
    version: 1, league: league.id, season: 1, year: 2026, seed, followed, ratings: startLevels(),
    ...season, round: 0, live: null, history: [], ...(managing && { manage: startManaging(followed, season.rounds) }),
  };
}

export function nextSeason(game: Game, league: League, seed = newSeed()): Game {
  const r = rng(seed);
  const last: Record<string, number> = { ...startLevels(), ...game.ratings };
  const order = table(game, league);
  const holders = { cl: cupWinner(game, 'cl'), el: cupWinner(game, 'el') };
  const cups = qualify(game.season === 1 && !game.stages ? null : holders,
    (l) => (l.id === league.id ? order.map((x) => x.club) : finishingOrder(l, last, r)), last, r);
  // Clubs rise and fall between seasons, so new names reach the top over time.
  const ratings = Object.fromEntries(Object.keys(last).map((id) => {
    const usual = levelOf(id);
    const next = usual + (last[id] - usual) * 0.88 + normal(r) * 0.2;
    return [id, Math.max(usual - 0.95, Math.min(usual + 0.95, next))];
  }));
  const season = buildSeason(league, cups, game.year + 1, r);
  return {
    ...game, seed, ratings, season: game.season + 1, year: game.year + 1, round: 0, live: null, watched: undefined,
    ...season, ...(game.manage && { manage: startManaging(game.followed, season.rounds, game.manage.eleven) }),
    history: [...game.history, { season: game.season, club: order[0].club, points: order[0].points, ...holders }],
  };
}

/** Plays another league's season quickly, only to see who finishes where. */
export function finishingOrder(league: League, ratings: Record<string, number>, r: Rng): string[] {
  const form = Object.fromEntries(league.clubs.map((c) => [c.id, ratings[c.id] + normal(r) * 0.14]));
  const points = Object.fromEntries(league.clubs.map((c) => [c.id, r() / 2]));
  for (const { id: h } of league.clubs) for (const { id: a } of league.clubs) {
    if (h === a) continue;
    const [x, y] = means(form[h] - form[a]).map((mean) => poisson(mean, r));
    points[h] += x > y ? 3 : x === y ? 1 : 0;
    points[a] += y > x ? 3 : x === y ? 1 : 0;
  }
  return Object.keys(points).sort((a, b) => points[b] - points[a]);
}

/** Next season's European clubs: by league position, plus the holders, plus the strongest from elsewhere. */
function qualify(holders: Partial<Record<Cup, string>> | null, order: (l: League) => string[], ratings: Record<string, number>, r: Rng): Record<Cup, string[]> {
  const cl: string[] = [], el: string[] = [];
  for (const l of LEAGUES) {
    const { cl: a, el: b } = PLACES[l.id];
    const ids = order(l);
    cl.push(...ids.slice(0, a));
    el.push(...ids.slice(a, a + b));
  }
  // Both winners go into the Champions League, however they did at home.
  for (const id of [holders?.cl, holders?.el]) {
    if (!id || cl.includes(id)) continue;
    if (el.includes(id)) el.splice(el.indexOf(id), 1);
    cl.push(id);
  }
  const rest = EUROPEAN_CLUBS.map((c) => c.id).filter((id) => !cl.includes(id))
    .map((id) => ({ id, s: ratings[id] + normal(r) * 0.15 })).sort((a, b) => b.s - a.s).map((x) => x.id);
  cl.push(...rest.splice(0, CUP_SIZE - cl.length));
  el.push(...rest.splice(0, CUP_SIZE - el.length));
  return { cl, el };
}

/** How far above or below their usual level a club is this season. Hidden from the player. */
function form(game: Game): Record<string, number> {
  const r = rng(game.seed ^ 0x5f3759df);
  return Object.fromEntries(Object.keys(game.ratings).sort().map((id) => [id, normal(r) * 0.14]));
}

/** Line-ups for a match. Worked out from the season's seed, so they never need saving, except for a managed club's. */
export function lineUps(game: Game, round: number, m: Match): { home: LineUp; away: LineUp } {
  const seed = (id: string) => game.seed + round * 7919 + [...id].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7);
  const line = (id: string) => (game.manage && id === game.followed ? asLineUp(id, m.sheet ?? sheet(game)) : lineUp(id, seed(id)));
  return { home: line(m.home), away: line(m.away) };
}

/** Goals each side should expect, given how much stronger the home side is. */
const means = (gap: number, neutral = false): [number, number] =>
  [(neutral ? 1.35 : 1.5) * Math.exp(gap * 0.55), (neutral ? 1.35 : 1.2) * Math.exp(-gap * 0.55)];

function playMatch(m: Match, lines: { home: LineUp; away: LineUp }, season: number, strength: (id: string) => number, r: Rng): Match {
  const gap = strength(m.home) - strength(m.away);
  const goals: Goal[] = [];
  const add = (side: Goal['side'], mean: number) => {
    for (let n = poisson(mean, r); n > 0; n--) {
      const minute = 1 + Math.floor(r() * 90);
      goals.push({ side, minute, who: scorer(lines[side], season, r, minute) });
    }
  };
  const [home, away] = means(gap, !!m.ground);
  add('home', home);
  add('away', away);
  return { ...m, goals: goals.sort((a, b) => a.minute - b.minute) };
}

/** Decides every result in the round at kick-off, so closing the app part-way cannot change them. */
export function kickOff(game: Game): Game {
  if (game.live !== null || game.round >= game.rounds.length) return game;
  const r = rng(game.seed + 7919 * (game.round + 1));
  const f = form(game);
  const picked = game.manage && sheet(game);
  const strength = (id: string) => game.ratings[id] + f[id] + (picked && id === game.followed ? picked.edge : 0);
  const rounds = game.rounds.map((ms, i) => (i === game.round ? ms.map((fixture) => {
    const m = picked && [fixture.home, fixture.away].includes(game.followed) ? { ...fixture, sheet: picked } : fixture;
    const played = playMatch(m, lineUps(game, i, m), game.seed, strength, r);
    const [h, a] = aggregate(game, i, played);
    // No extra time: a tie that is still level goes straight to penalties.
    return decides(game, i) && h === a ? { ...played, pens: shootOut(r) } : played;
  }) : ms));
  return { ...game, rounds, live: 0 };
}

const goalsFor = (m: Match): [number, number] => {
  const home = (m.goals ?? []).filter((g) => g.side === 'home').length;
  return [home, (m.goals ?? []).length - home];
};
/** Whether this round settles its ties: a second leg or a final. */
const decides = (game: Game, round: number) => {
  const s = game.stages?.[round];
  return !!s && s.key !== 'lp' && (s.key === 'f' || s.leg === 2);
};
/** The first game of a two-legged tie, seen from its second. */
export function firstLeg(game: Game, round: number, m: Match): Match | undefined {
  const s = game.stages?.[round];
  return s && s.key !== 'lp' && s.leg === 2 ? game.rounds[round - 1].find((x) => x.home === m.away && x.away === m.home) : undefined;
}
/** Goals over both legs, from the point of view of this game's home and away sides. */
export function aggregate(game: Game, round: number, m: Match): [number, number] {
  const [h, a] = goalsFor(m);
  const first = firstLeg(game, round, m);
  if (!first) return [h, a];
  const [fh, fa] = goalsFor(first);
  return [h + fa, a + fh];
}
function shootOut(r: Rng): [number, number] {
  const score: [number, number] = [0, 0];
  for (let kick = 0; ; kick++) {
    const side = kick % 2;
    if (r() < 0.75) score[side]++;
    const taken = [Math.ceil((kick + 1) / 2), Math.floor((kick + 1) / 2)];
    if (kick < 10) {
      const left = taken.map((n) => 5 - n);
      if (score[0] > score[1] + left[1] || score[1] > score[0] + left[0]) return score;
    } else if (side && score[0] !== score[1]) return score;
    if (kick === 9 && score[0] !== score[1]) return score;
  }
}
/** Who went through, once the deciding game has been played. */
export function tieWinner(game: Game, round: number, m: Match): string {
  const [h, a] = m.pens ?? aggregate(game, round, m);
  return h > a ? m.home : m.away;
}
export function cupWinner(game: Game, cup: Cup): string | undefined {
  const i = game.rounds.length - 1;
  if (game.round <= i || game.stages?.[i]?.key !== 'f') return undefined;
  const m = game.rounds[i].find((x) => x.cup === cup);
  return m && tieWinner(game, i, m);
}

/** The league matchday number of a round, leaving out the European ones. */
export const matchday = (game: Game, round: number) =>
  round + 1 - (game.stages ?? []).slice(0, round).filter(Boolean).length;

/** Fills in the next knockout round once the one before it is settled. */
function draw(game: Game): Game {
  const done = game.stages?.[game.round - 1];
  if (!done || !(done.key === 'lp' ? done.leg === 8 : decides(game, game.round - 1))) return game;
  const next = game.stages!.map((s, i) => ({ s, i })).filter((x) => x.i >= game.round && x.s);
  if (!next.length) return game;
  const key = next[0].s!.key;
  const rounds = [...game.rounds];
  const made: Match[][] = [[], []];
  for (const cup of ['cl', 'el'] as const) {
    let pairs: [string, string][];
    if (key === 'po') {
      const rank = cupTable(game, cup).map((x) => x.club);
      pairs = Array.from({ length: 8 }, (_, i) => [rank[23 - i], rank[8 + i]]);
    } else {
      const through = game.rounds[game.round - 1].filter((m) => m.cup === cup).map((m) => tieWinner(game, game.round - 1, m));
      if (key === 'r16') {
        // Play-off ties are kept in the order of their seeds, 9th to 16th.
        const rank = cupTable(game, cup).map((x) => x.club);
        pairs = BRACKET.map(([top, seed]) => [through[seed - 9], rank[top - 1]]);
      } else pairs = Array.from({ length: through.length / 2 }, (_, i) => [through[i * 2], through[i * 2 + 1]]);
    }
    made[0].push(...euroMatches(pairs, cup, next[0].s!).map((m) => (key === 'f'
      ? { ...m, ground: FINAL_GROUNDS[cup][(game.season - 1) % FINAL_GROUNDS[cup].length] } : m)));
    if (key !== 'f') made[1].push(...euroMatches(pairs.map(([h, a]) => [a, h]), cup, next[1].s!));
  }
  rounds[next[0].i] = made[0];
  if (key !== 'f') rounds[next[1].i] = made[1];
  return { ...game, rounds };
}

/** Finishes the round at once, for European nights without your team. */
export const skipRound = (game: Game): Game => tick(kickOff(game), ROUND_SECONDS);

export function tick(game: Game, seconds: number): Game {
  if (game.live === null) return game;
  const live = game.live + seconds;
  return live >= ROUND_SECONDS ? draw({ ...game, live: null, round: game.round + 1, watched: undefined, ...(game.manage && { manage: tire(game, game.round) }) }) : { ...game, live };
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
/** Top scorers in the league or one European competition, or in everything, counting goals already seen in games in play. */
export function scorers(game: Game, where: Cup | 'league' | 'all' = 'league'): Scorer[] {
  const tally = new Map<number, Scorer>();
  for (let i = 0; i <= game.round && i < game.rounds.length; i++) {
    for (const m of game.rounds[i]) {
      if (where !== 'all' && (m.cup ?? 'league') !== where) continue;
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
export const table = (game: Game, league: League): Row[] => standings(game, league.clubs.map((c) => c.id), undefined);
/** The 36-club table of a European competition's league phase. */
export const cupTable = (game: Game, cup: Cup): Row[] => standings(game, game.cups?.[cup] ?? [], cup);

function standings(game: Game, ids: string[], cup: Cup | undefined): Row[] {
  const rows = new Map(ids.map((id): [string, Row] =>
    [id, { club: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, form: [] }]));
  const add = (id: string, f: number, a: number) => {
    const x = rows.get(id)!;
    x.played++; x.gf += f; x.ga += a;
    if (f > a) { x.won++; x.points += 3; x.form.push('W'); }
    else if (f === a) { x.drawn++; x.points++; x.form.push('D'); }
    else { x.lost++; x.form.push('L'); }
  };
  for (let i = 0; i <= game.round && i < game.rounds.length; i++) {
    if (cup ? game.stages?.[i]?.key !== 'lp' : game.stages?.[i]) continue;
    for (const m of game.rounds[i]) {
      if (m.cup !== cup) continue;
      const v = view(game, i, m);
      if (v.status === 'fixture') continue;
      add(m.home, v.home, v.away);
      add(m.away, v.away, v.home);
    }
  }
  return [...rows.values()].sort((a, b) =>
    b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || nameOf(a.club).localeCompare(nameOf(b.club)));
}
