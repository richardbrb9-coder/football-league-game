import { Game } from './engine/season';
import { ALL_CLUBS, leagueById, LEAGUES } from './engine/leagues';

/** Each league has two saved games, one for following a team and one for managing a club. The Premier League keeps the original name, so games from before the others still open. */
const FIRST = 'football-league-game';
const MANAGE = 'manage:';
const keyFor = (league: string, managing: boolean) => (managing ? `${FIRST}:${MANAGE}${league}` : league === LEAGUES[0].id ? FIRST : `${FIRST}:${league}`);
const CURRENT = `${FIRST}:playing`;

export const leagueOf = (g: Game) => leagueById(g.league);
export const clubs = new Map(ALL_CLUBS.map((c) => [c.id, c]));

export function load(league: string, managing = false): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(keyFor(league, managing)) ?? 'null');
    return g?.version === 1 && Array.isArray(g.rounds) && !!g.manage === managing ? g : null;
  } catch { return null; }
}
/** The game being played last time, or nothing on a new device. */
export function loadLast(): Game | null {
  try {
    const last = localStorage.getItem(CURRENT) ?? LEAGUES[0].id;
    return last.startsWith(MANAGE) ? load(last.slice(MANAGE.length), true) : load(last);
  } catch { return null; }
}
/** Returns false if the device would not store the game. */
export function save(g: Game): boolean {
  try {
    localStorage.setItem(keyFor(g.league, !!g.manage), JSON.stringify(g));
    localStorage.setItem(CURRENT, (g.manage ? MANAGE : '') + g.league);
    return true;
  } catch { return false; }
}
