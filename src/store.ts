import { PREMIER_LEAGUE } from './engine/clubs';
import { Game } from './engine/season';

const KEY = 'football-league-game';
export const league = PREMIER_LEAGUE;
export const clubs = new Map(league.clubs.map((c) => [c.id, c]));

export function load(): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return g?.version === 1 && Array.isArray(g.rounds) ? g : null;
  } catch { return null; }
}
/** Returns false if the device would not store the game. */
export function save(g: Game): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(g)); return true; } catch { return false; }
}
