import { useState } from 'react';
import { Cup, CUPS, PLACES, STAGES } from '../engine/europe';
import { aggregate, cupTable, cupWinner, Game, Match, Row, scorers, table, tieWinner, view } from '../engine/season';
import { player } from '../engine/squads';
import { clubs, leagueOf } from '../store';
import { Badge, Heading, LeagueBadge } from './bits';

/** Coloured edge for the places that lead somewhere. */
type Zone = { from: number; to: number; colour: string; label: string };

export function Table({ game, open }: { game: Game; open: (club: string) => void }) {
  const league = leagueOf(game);
  const mine = (['cl', 'el'] as const).find((c) => game.cups?.[c].includes(game.followed));
  // On a European night, start on the competition being played.
  const [where, show] = useState<Cup | 'league'>(() => (game.live !== null && game.stages?.[game.round] ? mine ?? 'cl' : 'league'));
  const p = PLACES[league.id];
  const zones: Zone[] = where === 'league'
    ? [{ from: 1, to: p.cl, colour: '#1f6feb', label: 'Champions League' }, { from: p.cl + 1, to: p.cl + p.el, colour: '#f28c28', label: 'Europa League' }]
    : [{ from: 1, to: 8, colour: '#1f6feb', label: 'Last 16' }, { from: 9, to: 24, colour: '#f28c28', label: 'Play-offs' }];
  const top = scorers(game, where).slice(0, 10);
  const name = where === 'league' ? league.name : CUPS[where].name;
  return (
    <section className="mx-auto max-w-5xl px-2 pb-6 sm:px-4">
      {game.cups && (
        <div className="grid grid-cols-3 gap-2 pt-3" role="group" aria-label="Competition">
          {(['league', 'cl', 'el'] as const).map((id) => (
            <button key={id} aria-pressed={where === id} onClick={() => show(id)}
              className={`flex min-h-14 items-center justify-center gap-2 rounded-lg border px-1 py-1.5 text-sm leading-tight font-semibold max-sm:flex-col max-sm:gap-1 sm:text-lg ${where === id ? 'border-primary bg-white text-primary ring-1 ring-primary' : 'border-base-300 bg-white/60'}`}>
              <LeagueBadge id={id === 'league' ? league.id : id} size={28} />{id === 'league' ? league.name : CUPS[id].name}
            </button>))}
        </div>
      )}
      <Heading>{name}</Heading>
      {where !== 'league' && <Knockouts game={game} cup={where} />}
      <Standings rows={where === 'league' ? table(game, league) : cupTable(game, where)} zones={zones} followed={game.followed} open={open} />
      <p className="flex flex-wrap gap-x-5 gap-y-1 px-1 pt-3 text-sm sm:text-base">
        {zones.map((z) => <span key={z.label} className="flex items-center gap-2"><span className="size-3.5 rounded-sm" style={{ background: z.colour }} />{z.label}</span>)}
      </p>
      {top.length > 0 && <>
        <Heading>Top scorers</Heading>
        <ol className="gap-x-8 pt-2 md:columns-2">
          {top.map((s) => (
            <li key={s.player} className="flex break-inside-avoid items-center gap-3 border-b border-base-300 py-2 text-lg">
              <Badge id={s.club} size={26} /><span className="flex-1">{player(s.player)?.full ?? 'Former player'}</span><b className="tabular-nums">{s.goals}</b>
            </li>))}
        </ol>
      </>}
    </section>
  );
}

function Standings({ rows, zones, followed, open }: { rows: Row[]; zones: Zone[]; followed: string; open: (club: string) => void }) {
  return (
    <table className="table text-base tabular-nums sm:text-lg">
      <thead className="text-sm font-normal text-base-content sm:text-base">
        <tr><th className="w-7 px-1 sm:w-10 sm:px-4" /><th className="px-1 sm:px-4">Team</th>{['P', 'W', 'D', 'L'].map((h) => <th key={h} className="px-1 text-center sm:px-2">{h}</th>)}<th className="px-1 text-center sm:px-2">GD</th><th className="px-1 text-center sm:px-2">Pts</th><th className="hidden md:table-cell">Form</th></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.club} className={`border-base-300 ${r.club === followed ? 'bg-primary/10 font-semibold' : ''}`}>
            <td className="border-l-4 px-1 py-2 text-right sm:px-4" style={{ borderLeftColor: zones.find((z) => i + 1 >= z.from && i + 1 <= z.to)?.colour ?? 'transparent' }}>{i + 1}</td>
            <td className="px-1 py-2 sm:px-4"><button onClick={() => open(r.club)} className="flex w-full items-center gap-2 text-left text-sm uppercase sm:gap-3 sm:text-lg"><Badge id={r.club} size={28} />{clubs.get(r.club)!.short}</button></td>
            {[r.played, r.won, r.drawn, r.lost, r.gf - r.ga].map((n, k) => <td key={k} className="px-1 py-2 text-center sm:px-2">{n}</td>)}
            <td className="px-1 py-2 text-center font-bold sm:px-2">{r.points}</td>
            <td className="hidden py-2 md:table-cell"><Form list={r.form} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The knockout ties so far, latest stage first. */
function Knockouts({ game, cup }: { game: Game; cup: Cup }) {
  const winner = cupWinner(game, cup);
  // The second leg of each stage lists its ties; the final has only one game.
  const stages = (game.stages ?? []).flatMap((s, i) =>
    (s && s.key !== 'lp' && (s.key === 'f' || s.leg === 2) && game.rounds[i].length ? [{ s, i }] : [])).reverse();
  if (!stages.length) return null;
  return (
    <div className="pb-4">
      {winner && <p className="flex items-center justify-center gap-3 pt-4 text-xl font-semibold"><Badge id={winner} size={48} />{clubs.get(winner)!.name} won it!</p>}
      {stages.map(({ s, i }) => (
        <section key={s.key}>
          <h3 className="pt-4 pb-1 text-lg font-semibold text-primary">{STAGES[s.key]}</h3>
          <ul className="grid gap-x-8 md:grid-cols-2">
            {game.rounds[i].filter((m) => m.cup === cup).map((m) => <TieLine key={m.home} game={game} round={i} m={m} final={s.key === 'f'} />)}
          </ul>
        </section>))}
      <h3 className="pt-5 text-lg font-semibold text-primary">{STAGES.lp}</h3>
    </div>
  );
}

function TieLine({ game, round, m, final }: { game: Game; round: number; m: Match; final: boolean }) {
  // Goals from games already seen, over both legs.
  const seen = (i: number, x: Match): Match => { const v = view(game, i, x); return { ...x, goals: v.status === 'fixture' ? [] : (x.goals ?? []).filter((g) => g.minute <= v.minute) }; };
  const first = final ? undefined : game.rounds[round - 1].find((x) => x.home === m.away && x.away === m.home);
  const started = view(game, round, m).status !== 'fixture' || (!!first && view(game, round - 1, first).status !== 'fixture');
  const rounds = first ? { ...game, rounds: game.rounds.map((ms, i) => (i === round - 1 ? [seen(i, first)] : ms)) } : game;
  const [h, a] = aggregate(rounds, round, seen(round, m));
  const through = view(game, round, m).status === 'done' ? tieWinner(game, round, m) : null;
  const side = (id: string) => <span className={`flex min-w-0 flex-1 items-center gap-2 ${id === m.home ? 'justify-end text-right' : 'flex-row-reverse justify-end'} ${through === id ? 'font-bold' : through ? 'opacity-60' : ''}`}><span className="min-w-0">{clubs.get(id)!.short}</span><Badge id={id} size={24} /></span>;
  return (
    <li className="flex items-center gap-2 border-b border-base-300 py-2 text-sm leading-tight sm:text-lg">
      {side(m.home)}
      <span className="w-14 shrink-0 text-center font-bold tabular-nums">{started ? `${h} - ${a}` : 'v'}{through && m.pens && <span className="block text-xs font-normal">{m.pens[0]}-{m.pens[1]} pens</span>}</span>
      {side(m.away)}
    </li>
  );
}

export function Form({ list }: { list: ('W' | 'D' | 'L')[] }) {
  const colour = { W: 'bg-success', D: 'bg-neutral/70', L: 'bg-accent' };
  return <span className="flex gap-1">{list.slice(-5).map((x, i) => <span key={i} className={`grid size-7 place-items-center rounded-full text-sm font-semibold text-white ${colour[x]}`}>{x}</span>)}</span>;
}
