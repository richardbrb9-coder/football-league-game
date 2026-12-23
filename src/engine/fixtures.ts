import { Rng, shuffle } from './rng';

export type Pairing = [home: string, away: string];

/** Everyone plays everyone home and away. Returns rounds of pairings with home and away games well spread. */
export function doubleRoundRobin(ids: string[], rivals: [string, string][], r: Rng): Pairing[][] {
  let best: Pairing[][] = [];
  let fewest = Infinity;
  for (let i = 0; i < 200 && fewest > 0; i++) {
    const half = circle(shuffle(ids, r));
    const both = half.reduce((n, round) => {
      const home = new Set(round.map((p) => p[0]));
      return n + rivals.filter(([a, b]) => home.has(a) === home.has(b)).length;
    }, 0);
    if (both < fewest) { fewest = both; best = half; }
  }
  const back = best.map((round) => round.map(([h, a]): Pairing => [a, h]));
  return [...best, ...back].map((round) => shuffle(round, r));
}

function circle(ids: string[]): Pairing[][] {
  const n = ids.length;
  const last = n - 1;
  return Array.from({ length: last }, (_, k) => {
    const round: Pairing[] = [k % 2 ? [ids[last], ids[k]] : [ids[k], ids[last]]];
    for (let i = 1; i < n / 2; i++) {
      const a = ids[(k + i) % last];
      const b = ids[(k - i + last) % last];
      round.push(i % 2 ? [b, a] : [a, b]);
    }
    return round;
  });
}
