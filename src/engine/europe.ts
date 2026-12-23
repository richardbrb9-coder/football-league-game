import { Rng, shuffle } from './rng';

export type Cup = 'cl' | 'el';
export const CUPS: Record<Cup, { name: string; short: string }> = {
  cl: { name: 'Champions League', short: 'Champions Lge' },
  el: { name: 'Europa League', short: 'Europa Lge' },
};
export type StageKey = 'lp' | 'po' | 'r16' | 'qf' | 'sf' | 'f';
export const STAGES: Record<StageKey, string> = {
  lp: 'League phase', po: 'Play-offs', r16: 'Last 16', qf: 'Quarter-finals', sf: 'Semi-finals', f: 'Final',
};
/** What a European matchday holds. `leg` is the matchday in the league phase, and 1 or 2 in the knockouts. */
export interface Stage { key: StageKey; leg: number; /** Tuesday, Wednesday, Thursday; for the finals, Wednesday and Saturday */ dates: string[] }

/** The European matchdays in order. */
export const ROUTE: [StageKey, number][] = [
  ...Array.from({ length: 8 }, (_, i): [StageKey, number] => ['lp', i + 1]),
  ...(['po', 'r16', 'qf', 'sf'] as const).flatMap((k): [StageKey, number][] => [[k, 1], [k, 2]]),
  ['f', 1],
];

/** Neutral grounds for the finals, taken in turn. */
export const FINAL_GROUNDS: Record<Cup, string[]> = {
  cl: ['Metropolitano, Madrid', 'Wembley, London', 'Allianz Arena, Munich', 'San Siro, Milan'],
  el: ['Deutsche Bank Park, Frankfurt', 'Johan Cruyff Arena, Amsterdam', 'Parc des Princes, Paris', 'Hampden Park, Glasgow'],
};

/** Places in the Champions League and Europa League for each league; clubs from elsewhere fill the rest of the 36. */
export const PLACES: Record<string, Record<Cup, number>> = {
  'eng-1': { cl: 5, el: 3 }, 'esp-1': { cl: 5, el: 2 }, 'ita-1': { cl: 4, el: 2 },
  'ger-1': { cl: 4, el: 2 }, 'fra-1': { cl: 3, el: 3 }, 'ned-1': { cl: 2, el: 2 },
};
export const CUP_SIZE = 36;

/** Who really plays in each competition this season, from the six leagues, and the usual visitors from elsewhere. */
export const FIRST_ENTRANTS: Record<Cup, string[]> = {
  cl: ['ars', 'mci', 'mun', 'avl', 'liv', 'es-bar', 'es-rma', 'es-vil', 'es-atm', 'es-bet', 'it-int', 'it-nap', 'it-rom', 'it-com',
    'de-fcb', 'de-bvb', 'de-rbl', 'de-vfb', 'fr-psg', 'fr-len', 'fr-lil', 'nl-psv', 'nl-fey',
    'pt-scp', 'pt-por', 'pt-ben', 'be-clu', 'tr-gal', 'tr-fen', 'ua-sha', 'cz-sla', 'gr-aek', 'gr-oly', 'at-rbs', 'sc-cel', 'rs-crv'],
  el: ['bou', 'sun', 'cry', 'es-cel', 'es-rso', 'it-mil', 'it-juv', 'de-b04', 'de-tsg', 'fr-lyo', 'fr-mar', 'fr-ren', 'nl-aza', 'nl-nec',
    'pt-bra', 'at-stu', 'sc-ran', 'gr-pao', 'ua-dyn', 'ch-yb', 'ch-bas', 'az-qar', 'bg-lud', 'be-gnk', 'be-and', 'be-usg', 'hr-din',
    'dk-fck', 'dk-mid', 'cz-spa', 'cz-plz', 'tr-bes', 'hu-fer', 'se-mal', 'il-mta', 'md-she'],
};

type Pairing = [home: string, away: string];

/** Eight rounds for 36 clubs: eight different opponents each, four at home and four away,
 *  and nobody from their own country. */
export function leaguePhase(ids: string[], country: (id: string) => string, r: Rng): Pairing[][] {
  const n = ids.length;
  const seats = shuffle(ids, r);
  // Rounds of the circle method, as pairs of seat numbers.
  const rounds = shuffle(Array.from({ length: n - 1 }, (_, k) => k), r).slice(0, 8).map((k) => {
    const pairs: [number, number][] = [[k, n - 1]];
    for (let i = 1; i < n / 2; i++) pairs.push([(k + i) % (n - 1), (k - i + n - 1) % (n - 1)]);
    return pairs;
  });
  const meets = seats.map(() => new Set<number>());
  for (const [a, b] of rounds.flat()) { meets[a].add(b); meets[b].add(a); }
  const clashes = (i: number) => [...meets[i]].filter((j) => country(seats[i]) === country(seats[j])).length;
  // Swap seats until no two clubs from one country meet.
  for (let tries = 0; tries < 20000; tries++) {
    const bad = seats.map((_, i) => i).filter((i) => clashes(i) > 0);
    if (!bad.length) break;
    const a = bad[Math.floor(r() * bad.length)], b = Math.floor(r() * n);
    const before = clashes(a) + clashes(b);
    [seats[a], seats[b]] = [seats[b], seats[a]];
    if (clashes(a) + clashes(b) > before) [seats[a], seats[b]] = [seats[b], seats[a]];
  }
  // Walk each closed loop of games, always from home side to away side: that gives everyone four of each.
  const games = rounds.flatMap((ps, round) => ps.map(([a, b]) => ({ a, b, round, used: false })));
  const of = seats.map((_, i) => games.filter((g) => g.a === i || g.b === i));
  const out: Pairing[][] = rounds.map(() => []);
  for (let start = 0; start < n; start++) {
    let at = start;
    for (let g = of[at].find((x) => !x.used); g; g = of[at].find((x) => !x.used)) {
      g.used = true;
      const next = g.a === at ? g.b : g.a;
      out[g.round].push([seats[at], seats[next]]);
      at = next;
    }
  }
  return out;
}

/** Last-16 ties by league phase position. Positions 9 to 16 stand for the winner of that club's play-off. */
export const BRACKET: [number, number][] = [[1, 16], [8, 9], [4, 13], [5, 12], [2, 15], [7, 10], [3, 14], [6, 11]];
