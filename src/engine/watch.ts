import { rng } from './rng';
import { Game, Goal, lineUps, Match } from './season';
import { scorer } from './squads';

export const WATCH_SECONDS = 30;

export interface Incident { kind: 'goal' | 'save' | 'miss'; side: Goal['side']; minute: number; who?: number }
/** One highlight: the attack builds from `start`, the outcome shows at `reveal` and clears at `end` (seconds). */
export interface Highlight extends Incident { start: number; reveal: number; end: number }

const BUILD = 1.7;
const BANNER = { goal: 1.7, save: 1.3, miss: 1.3 };
const hash = (s: string) => [...s].reduce((n, ch) => Math.imul(n, 31) + ch.charCodeAt(0), 17);
export const matchSeed = (game: Game, round: number, m: Match) => (game.seed ^ hash(m.home + m.away)) + round * 104729;

const cache = new WeakMap<Match, Highlight[]>();
/** The match as a 30-second script. Goals are the real result; saves and misses are added around them. */
export function highlights(game: Game, round: number, m: Match): Highlight[] {
  const known = cache.get(m);
  if (known) return known;
  const r = rng(matchSeed(game, round, m));
  const lines = lineUps(game, round, m);
  const list: Incident[] = m.goals!.map((g) => ({ ...g, kind: 'goal' }));
  const extras = Math.max(1, 5 - Math.floor(list.length / 2) - (r() < 0.5 ? 1 : 0));
  for (let i = 0, tries = 0; i < extras && tries < 60; tries++) {
    const minute = 3 + Math.floor(r() * 86);
    if (list.some((x) => Math.abs(x.minute - minute) < 5)) continue;
    const side = r() < 0.54 ? 'home' : 'away';
    list.push({ kind: i % 2 ? 'miss' : 'save', side, minute, who: scorer(lines[side], game.seed, r, minute) });
    i++;
  }
  list.sort((a, b) => a.minute - b.minute);
  const busy = list.reduce((n, x) => n + BUILD + BANNER[x.kind], 0);
  const scale = Math.min(1, (WATCH_SECONDS - 4) / busy); // squeeze very high-scoring games to fit
  const free = WATCH_SECONDS - busy * scale;
  let t = 0;
  let before = 0;
  const script = list.map((x) => {
    const start = t + ((x.minute - before) / 90) * free;
    const reveal = start + BUILD * scale;
    t = reveal + BANNER[x.kind] * scale;
    before = x.minute;
    return { ...x, start, reveal, end: t };
  });
  cache.set(m, script);
  return script;
}

export interface Playback { minute: number; goals: Goal[]; now: Highlight | null; phase: 'open' | 'build' | 'shown'; done: boolean }

/** Where the match has got to after `t` seconds of watching. */
export function playback(script: Highlight[], t: number): Playback {
  const goals = script.filter((h) => h.kind === 'goal' && h.reveal <= t);
  const now = script.find((h) => h.start <= t && t < h.end) ?? null;
  if (t >= WATCH_SECONDS) return { minute: 90, goals, now: null, phase: 'open', done: true };
  if (now) return { minute: now.minute, goals, now, phase: t < now.reveal ? 'build' : 'shown', done: false };
  const last = script.filter((h) => h.end <= t).at(-1);
  const next = script.find((h) => h.start > t);
  const [t0, m0] = last ? [last.end, last.minute] : [0, 0];
  const [t1, m1] = next ? [next.start, next.minute] : [WATCH_SECONDS, 90];
  const minute = Math.max(1, Math.min(90, Math.floor(m0 + ((t - t0) / Math.max(0.001, t1 - t0)) * (m1 - m0))));
  return { minute, goals, now: null, phase: 'open', done: false };
}

/** The moment in the script that matches a minute on the clock, for joining a game in progress. */
export function secondsAt(script: Highlight[], minute: number): number {
  let t = 0;
  while (t < WATCH_SECONDS && playback(script, t).minute < minute) t += 0.05;
  // Do not replay a goal that is already on the scoreboard.
  const seen = script.filter((h) => h.kind === 'goal' && h.minute <= minute).at(-1);
  return Math.max(t, seen?.reveal ?? 0);
}

const SKIES = {
  warm: ['Sunny', 'Sunny', 'Sunny spells', 'Cloudy', 'Light rain', 'Breezy'],
  mild: ['Sunny spells', 'Cloudy', 'Cloudy', 'Light rain', 'Heavy rain', 'Windy'],
  cold: ['Clear and cold', 'Cloudy', 'Light rain', 'Heavy rain', 'Windy', 'Foggy', 'Snow'],
};
export function weather(game: Game, round: number, m: Match): { sky: string; temp: number } {
  const r = rng(matchSeed(game, round, m) ^ 0xabcdef);
  const usual = [5, 6, 8, 11, 14, 17, 19, 19, 17, 13, 9, 6][Number(m.date.slice(5, 7)) - 1];
  const list = usual >= 14 ? SKIES.warm : usual >= 9 ? SKIES.mild : SKIES.cold;
  const sky = list[Math.floor(r() * list.length)];
  const late = Number(m.time.slice(0, 2)) >= 17;
  // Nothing is sunny once it is dark.
  const shown = late && /Sunny/.test(sky) ? 'Clear' : sky;
  return { sky: shown, temp: shown === 'Snow' ? 0 : Math.round(usual + r() * 6 - 3 - (late ? 2 : 0)) };
}
