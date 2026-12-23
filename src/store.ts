import { Game } from './engine/season';
import { ALL_CLUBS, leagueById, LEAGUES } from './engine/leagues';

/** Each league has its own saved game. The Premier League keeps the original name, so games from before the others still open. */
const FIRST = 'football-league-game';
const keyFor = (league: string) => (league === LEAGUES[0].id ? FIRST : `${FIRST}:${league}`);
const CURRENT = `${FIRST}:playing`;

export const leagueOf = (g: Game) => leagueById(g.league);
export const clubs = new Map(ALL_CLUBS.map((c) => [c.id, c]));

export function load(league: string): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(keyFor(league)) ?? 'null');
    return g?.version === 1 && Array.isArray(g.rounds) ? g : null;
  } catch { return null; }
}
/** The league being played last time, or nothing on a new device. */
export function loadLast(): Game | null {
  try { return load(localStorage.getItem(CURRENT) ?? LEAGUES[0].id); } catch { return null; }
}
/** Returns false if the device would not store the game. */
export function save(g: Game): boolean {
  try {
    localStorage.setItem(keyFor(g.league), JSON.stringify(g));
    localStorage.setItem(CURRENT, g.league);
    return true;
  } catch { return false; }
}
