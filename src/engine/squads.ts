import data from '../data/squads.json';
import europe from '../data/squads-europe.json';
import { normal, rng, shuffle } from './rng';

export type Position = 'GK' | 'DF' | 'MF' | 'FW';
export interface Player { id: number; name: string; full: string; pos: Position; starts: number; goals: number; value: number; no?: number }
export interface Squad {
  played: number; goalDiff: number; players: Player[];
  /** lines up with three forwards, because its source counts wingers as forwards */
  wide?: boolean;
}
export interface LineUp { shape: string; eleven: Player[]; subs: Player[] }

export const SQUADS = { ...(data as Record<string, Squad>), ...(europe as Record<string, Squad>) };
const everyone = new Map(Object.values(SQUADS).flatMap((s) => s.players).map((p) => [p.id, p]));
export const player = (id: number) => everyone.get(id);

/** Mix of how often someone starts and how good they are. */
const claim = (p: Player, played: number) => (p.starts / Math.max(1, played)) * 6 + p.value;

/** The team a club sends out. The same club, season and round always give the same line-up. */
export function lineUp(club: string, seed: number): LineUp {
  const { players, played, wide } = SQUADS[club];
  const r = rng(seed);
  // A few players miss each game through injury or rest.
  const keen = players.map((p) => ({ p, c: claim(p, played) * (r() < 0.07 ? 0.2 : 0.9 + r() * 0.2) })).sort((a, b) => b.c - a.c).map((x) => x.p);
  const of = (pos: Position) => keen.filter((p) => p.pos === pos);
  const forwards = wide ? 3 : of('FW').length > 1 && r() < 0.25 ? 2 : Math.min(1, of('FW').length);
  const need: Record<Position, number> = { GK: 1, DF: 4, MF: 6 - forwards, FW: forwards };
  const eleven = (['GK', 'DF', 'MF', 'FW'] as const).flatMap((pos) => of(pos).slice(0, need[pos]));
  const rest = keen.filter((p) => !eleven.includes(p));
  const subs = [...rest.filter((p) => p.pos === 'GK').slice(0, 1), ...rest.filter((p) => p.pos !== 'GK').slice(0, 8)];
  return { shape: wide ? '4-3-3' : `4-${need.MF === 5 ? '2-3' : '4'}-${need.FW}`, eleven, subs };
}

/** Shirt number: the real one where everybody's is known, otherwise by place in the line-up. */
export const shirt = (line: LineUp, p: Player, place: number) =>
  ([...line.eleven, ...line.subs].every((x) => x.no) ? p.no! : place);

/** Expected goals per game: this season's record, steadied by what is usual for the position and price. */
function threat(p: Player): number {
  const usual = { GK: 0, DF: 0.04, MF: 0.022 * p.value, FW: Math.min(0.5, 0.055 * p.value) }[p.pos];
  return (p.goals + usual * 6) / (Math.max(p.starts, p.goals * 1.5) + 6);
}
/** Picks who scored; substitutes only count from the hour. `season` gives each player a hotter or colder year, so the top scorer changes. */
export function scorer(line: LineUp, season: number, r: () => number, minute: number): number {
  const weigh = (p: Player, scale: number): [number, number] =>
    [p.id, scale * threat(p) * Math.exp(normal(rng(season ^ Math.imul(p.id, 2654435761))) * 0.35)];
  const odds = [...line.eleven.map((p) => weigh(p, 1)), ...(minute < 60 ? [] : shuffle(line.subs, r).slice(0, 4).map((p) => weigh(p, 0.8)))];
  let left = r() * odds.reduce((n, [, w]) => n + w, 0);
  for (const [id, w] of odds) if ((left -= w) <= 0) return id;
  return odds.at(-1)![0];
}

/** Strength of each Premier League club at the start of a new game: squad quality, results so far this season, and the manager. */
export function startingRatings(managers: Record<string, number>): Record<string, number> {
  const clubs = Object.keys(data);
  const quality = clubs.map((id) => {
    const s = SQUADS[id];
    const best = [...s.players].sort((a, b) => claim(b, s.played) - claim(a, s.played)).slice(0, 15);
    return best.reduce((n, p) => n + p.value, 0);
  });
  const form = clubs.map((id) => SQUADS[id].goalDiff / Math.max(1, SQUADS[id].played));
  const scale = (xs: number[]) => {
    const mean = xs.reduce((a, b) => a + b) / xs.length;
    const sd = Math.sqrt(xs.reduce((n, x) => n + (x - mean) ** 2, 0) / xs.length) || 1;
    return xs.map((x) => (x - mean) / sd);
  };
  const q = scale(quality), f = scale(form);
  return Object.fromEntries(clubs.map((id, i) => [id, 0.15 + 0.21 * q[i] + 0.15 * f[i] + managers[id]]));
}
