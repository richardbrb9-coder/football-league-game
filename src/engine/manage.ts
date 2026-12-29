import { LEAGUES } from './leagues';
import type { Game, Match } from './season';
import { LineUp, Player, player, Position, SQUADS } from './squads';

/** Extra details kept when the player manages their club instead of only following it. */
export interface Manage {
  /** player ids in line-up order: goalkeeper, defenders, midfielders, forwards */
  eleven: number[];
  /** how much energy players had left after the match on `date`; anyone missing is full */
  energy: Record<number, number>;
  date: string;
  /** the average rating that counts as this club's usual team: what "Pick for me" would manage over the season's fixtures */
  par: number;
}
/** The team the manager sent out, kept with the match so that it can be watched again. */
export interface Sheet { eleven: number[]; subs: number[]; edge: number; tired: number; wrong: number }

/** Everything that decides how much picking a team matters. Checked by playing many seasons in manage.test.ts. */
const TUNE = {
  /** energy used by one match, and regained every day */
  match: 25, keeper: 8, daily: 2.8,
  /** below this a player starts to play worse, down to `worn` stars worse with nothing left */
  fresh: 80, worn: 2.2,
  tired: 50,
  /** strength gained for each star the average player is better than usual, and the limits */
  star: 0.5, best: 0.4, worst: -0.9,
};

export const SHAPES = { '4-2-3-1': [4, 5, 1], '4-3-3': [4, 3, 3] } as const;
export type Shape = keyof typeof SHAPES;
export const shapeOf = (club: string): Shape => (SQUADS[club].wide ? '4-3-3' : '4-2-3-1');
/** The position each place in the line-up is for. */
export const places = (club: string): Position[] =>
  ['GK', ...SHAPES[shapeOf(club)].flatMap((n, i) => Array.from({ length: n }, () => (['DF', 'MF', 'FW'] as const)[i]))];

/** Share of players below each rating: a few stars, plenty in the middle. */
const SCALE = [[0, 1], [0.12, 1.5], [0.35, 2.5], [0.7, 3.5], [0.92, 4.5], [1, 5]];
let ratings: Map<number, number> | undefined;
/** A player's rating from 1 to 5, compared with others in the same position and league. */
export function rating(p: Player): number {
  if (!ratings) {
    ratings = new Map();
    for (const l of LEAGUES) {
      const all = l.clubs.flatMap((c) => SQUADS[c.id].players);
      for (const pos of ['GK', 'DF', 'MF', 'FW'] as const) {
        const values = all.filter((x) => x.pos === pos).map((x) => x.value).sort((a, b) => a - b);
        for (const x of all) {
          if (x.pos !== pos) continue;
          // Players worth the same share the middle of their range.
          const below = values.filter((v) => v < x.value).length, same = values.filter((v) => v === x.value).length;
          const at = (below + same / 2) / values.length;
          const i = SCALE.findIndex(([share]) => share >= at);
          const [s0, r0] = SCALE[Math.max(0, i - 1)], [s1, r1] = SCALE[i];
          ratings.set(x.id, s1 === s0 ? r1 : r0 + ((at - s0) / (s1 - s0)) * (r1 - r0));
        }
      }
    }
  }
  return ratings.get(p.id) ?? 3;
}
export const stars = (p: Player) => Math.max(1, Math.min(5, Math.round(rating(p))));

/** How good a player would be today in a place: their rating, less for tiredness or the wrong position. */
export function worth(p: Player, place: Position, energy: number): number {
  const order = ['DF', 'MF', 'FW'];
  const wrong = p.pos === place ? 0 : p.pos === 'GK' || place === 'GK' ? 5 : Math.abs(order.indexOf(p.pos) - order.indexOf(place));
  return Math.max(0, rating(p) - wrong - (Math.max(0, TUNE.fresh - energy) / TUNE.fresh) * TUNE.worn);
}

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
const clubMatch = (g: Game, round: number) => g.rounds[round]?.find((m) => m.home === g.followed || m.away === g.followed);
/** The managed club's next match, or the one being played. */
export function nextMatch(g: Game): Match | undefined {
  for (let i = g.round; i < g.rounds.length; i++) { const m = clubMatch(g, i); if (m) return m; }
}
export function energyOn(m: Manage, id: number, date: string | undefined): number {
  const left = m.energy[id];
  return left === undefined || !date || !m.date ? 100 : Math.min(100, left + Math.max(0, days(m.date, date)) * TUNE.daily);
}
export const feeling = (energy: number) => (energy >= TUNE.fresh ? 'Fresh' : energy >= TUNE.tired ? 'OK' : 'Tired');

/** The strongest team for one match, allowing for tired legs. This is "Pick for me". */
export function autoPick(club: string, energy: (id: number) => number): number[] {
  const left = [...SQUADS[club].players];
  const need = places(club);
  const take = (place: Position, list: Player[]) => {
    const best = list.reduce((a, b) => {
      const gap = worth(b, place, energy(b.id)) - worth(a, place, energy(a.id));
      return gap > 1e-9 || (gap > -1e-9 && b.starts > a.starts) ? b : a;
    });
    left.splice(left.indexOf(best), 1);
    return best.id;
  };
  // Fill from players in their own position first, then cover any gaps with whoever is best there.
  const eleven = need.map((place) => { const own = left.filter((p) => p.pos === place); return own.length ? take(place, own) : null; });
  return eleven.map((id, i) => id ?? take(need[i], left.filter((p) => p.pos !== 'GK')));
}

const average = (club: string, eleven: number[], energy: (id: number) => number) =>
  places(club).reduce((n, place, i) => n + worth(player(eleven[i])!, place, energy(eleven[i])), 0) / 11;

/** Takes energy off the players who started a match. */
function after(m: Manage, club: string, eleven: number[], date: string): Manage {
  const energy: Record<number, number> = {};
  for (const p of SQUADS[club].players) {
    const cost = !eleven.includes(p.id) ? 0 : p.pos === 'GK' ? TUNE.keeper : TUNE.match;
    const now = Math.max(0, energyOn(m, p.id, date) - cost);
    if (now < 100) energy[p.id] = now;
  }
  return { ...m, energy, date };
}

/** Everyone rested for a new season, with the usual standard worked out for its fixtures: a club with midweek
 *  European games is not marked down for them, so sensible picking always gives the club its usual results. */
export function startManaging(club: string, rounds: Match[][], eleven = autoPick(club, () => 100)): Manage {
  const rested: Manage = { eleven, energy: {}, date: '', par: 0 };
  let m = rested, total = 0, games = 0;
  for (const { date } of rounds.flat().filter((x) => x.home === club || x.away === club)) {
    const energy = (id: number) => energyOn(m, id, date);
    const pick = autoPick(club, energy);
    total += average(club, pick, energy);
    games++;
    m = after(m, club, pick, date);
  }
  return { ...rested, par: total / games };
}

/** The team as picked now, with the bench filled by the best of the rest and how much stronger or weaker it is than usual. */
export function sheet(g: Game, eleven = g.manage!.eleven): Sheet {
  const m = g.manage!, club = g.followed, date = nextMatch(g)?.date;
  const energy = (id: number) => energyOn(m, id, date);
  const rest = SQUADS[club].players.filter((p) => !eleven.includes(p.id))
    .sort((a, b) => worth(b, b.pos, energy(b.id)) - worth(a, a.pos, energy(a.id)));
  const subs = [...rest.filter((p) => p.pos === 'GK').slice(0, 1), ...rest.filter((p) => p.pos !== 'GK').slice(0, 8)].map((p) => p.id);
  const edge = Math.max(TUNE.worst, Math.min(TUNE.best, (average(club, eleven, energy) - m.par) * TUNE.star));
  const need = places(club);
  return {
    eleven, subs, edge, tired: eleven.filter((id) => feeling(energy(id)) === 'Tired').length,
    wrong: eleven.filter((id, i) => player(id)!.pos !== need[i]).length,
  };
}
export const verdict = (edge: number) => (edge > 0.07 ? 'Stronger than usual' : edge < -0.45 ? 'Much weaker than usual' : edge < -0.07 ? 'Weaker than usual' : 'Your usual strength');

export const asLineUp = (club: string, s: Sheet): LineUp =>
  ({ shape: shapeOf(club), eleven: s.eleven.map((id) => player(id)!), subs: s.subs.map((id) => player(id)!) });

/** Takes energy off everyone who started, once a round is over. */
export function tire(g: Game, round: number): Manage | undefined {
  const m = clubMatch(g, round);
  if (!g.manage || !m?.sheet) return g.manage;
  return after(g.manage, g.followed, m.sheet.eleven, m.date);
}
