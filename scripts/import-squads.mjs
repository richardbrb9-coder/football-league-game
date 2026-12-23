// Turns the Fantasy Premier League data files into src/data/squads.json.
// Usage: node scripts/import-squads.mjs bootstrap-static.json fixtures.json
import { readFileSync, writeFileSync } from 'node:fs';
const [boot, fixtures] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const OURS = { ARS: 'ars', AVL: 'avl', BOU: 'bou', BRE: 'bre', BHA: 'bha', CHE: 'che', COV: 'cov', CRY: 'cry', EVE: 'eve', FUL: 'ful',
  HUL: 'hul', IPS: 'ips', LEE: 'lee', LIV: 'liv', MCI: 'mci', MUN: 'mun', NEW: 'new', NFO: 'nfo', SUN: 'sun', TOT: 'tot' };
const POS = { 1: 'GK', 2: 'DF', 3: 'MF', 4: 'FW' };
/** Everyday full name: the legal ones can run to five words. */
const KNOWN_AS = { Virgil: 'Virgil van Dijk', Yeremy: 'Yeremy Pino', 'Jocelin.T': 'Jocelin Ta Bi', Solanke: 'Dominic Solanke', Gittens: 'Jamie Gittens' };
function everyday(p) {
  if (KNOWN_AS[p.web_name]) return KNOWN_AS[p.web_name];
  const legal = `${p.first_name} ${p.second_name}`;
  if (p.known_name) return p.known_name;
  if (legal.split(' ').length <= 2) return legal;
  const first = p.first_name.split(' ')[0];
  const last = p.web_name.replace(/^\p{L}{1,2}\./u, '');
  return last.startsWith(first) ? last : `${first} ${last}`;
}
/** Name for the scoreboard: surname only, unless two at the club share it. */
function short(p, squad) {
  const fixed = { 'O.Dango': 'Ouattara', 'Kroupi.Jr': 'Kroupi', 'Tóth.A': 'Tóth', 'Jocelin.T': 'Ta Bi' }[p.web_name];
  if (fixed) return fixed;
  const bare = (q) => q.web_name.replace(/^\p{L}{1,2}\./u, '');
  return squad.some((q) => q !== p && bare(q) === bare(p)) ? p.web_name : bare(p);
}
const out = {};
for (const t of boot.teams) {
  const id = OURS[t.short_name];
  if (!id) throw new Error(`Unknown club ${t.short_name}`);
  const played = fixtures.filter((f) => f.finished && (f.team_h === t.id || f.team_a === t.id));
  const goalDiff = played.reduce((n, f) => n + (f.team_h === t.id ? 1 : -1) * (f.team_h_score - f.team_a_score), 0);
  const squad = boot.elements.filter((p) => p.team === t.id && p.status !== 'u');
  const players = boot.elements
    // u = no longer at the club (sold or out on loan); n = not eligible
    .filter((p) => p.team === t.id && p.element_type in POS && p.status !== 'u')
    .map((p) => ({
      id: p.code, name: short(p, squad), full: everyday(p), pos: POS[p.element_type],
      starts: p.starts, goals: p.goals_scored, value: p.now_cost / 10, ...(p.squad_number ? { no: p.squad_number } : {}),
    }))
    // Leave out fringe academy players: keep the 27 likeliest to play.
    .sort((a, b) => b.starts - a.starts || b.value - a.value)
    .filter((p, i, all) => i < 27 || (p.pos === 'GK' && all.filter((q) => q.pos === 'GK').indexOf(p) < 2))
    .sort((a, b) => 'GK DF MF FW'.indexOf(a.pos) - 'GK DF MF FW'.indexOf(b.pos) || b.starts - a.starts || b.value - a.value);
  out[id] = { played: played.length, goalDiff, players };
}
if (Object.keys(out).length !== 20) throw new Error('Expected 20 clubs');
writeFileSync('src/data/squads.json', '{\n' + Object.entries(out).sort().map(([k, v]) =>
  `"${k}": {"played": ${v.played}, "goalDiff": ${v.goalDiff}, "players": [\n${v.players.map((p) => '  ' + JSON.stringify(p)).join(',\n')}\n]}`).join(',\n') + '\n}\n');
console.log(Object.entries(out).map(([k, v]) => `${k} P${v.played} GD${v.goalDiff} squad ${v.players.length}`).join('\n'));
