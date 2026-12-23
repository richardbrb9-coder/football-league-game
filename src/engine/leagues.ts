import { Club, League, PREMIER_LEAGUE } from './clubs';
import { BUNDESLIGA, ELSEWHERE, EREDIVISIE, LA_LIGA, LIGUE_1, SERIE_A } from './clubs-europe';

export type { Club, League };
export const LEAGUES: League[] = [PREMIER_LEAGUE, LA_LIGA, SERIE_A, BUNDESLIGA, LIGUE_1, EREDIVISIE];
export const leagueById = (id: string): League => LEAGUES.find((l) => l.id === id) ?? PREMIER_LEAGUE;
/** Clubs from other countries, who only play in Europe. */
export const EUROPEAN_CLUBS: (Club & { country: string })[] = ELSEWHERE;
export const ALL_CLUBS: Club[] = [...LEAGUES.flatMap((l) => l.clubs), ...EUROPEAN_CLUBS];

const home = new Map<string, { country: string; level: number }>([
  ...LEAGUES.flatMap((l) => l.clubs.map((c): [string, League] => [c.id, l])),
  ...EUROPEAN_CLUBS.map((c): [string, { country: string; level: number }] => [c.id, { country: c.country, level: c.start! }]),
]);
export const countryOf = (id: string) => home.get(id)!.country;
/** The strength a club drifts back towards over the years. */
export const levelOf = (id: string) => home.get(id)!.level;
