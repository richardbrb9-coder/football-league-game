import { Game, scorers, table } from '../engine/season';
import { player } from '../engine/squads';
import { clubs, league } from '../store';
import { Badge, Heading } from './bits';

export function Table({ game, open }: { game: Game; open: (club: string) => void }) {
  const top = scorers(game).slice(0, 10);
  return (
    <section className="mx-auto max-w-5xl px-4 pb-6">
      <Heading>{league.name}</Heading>
      <table className="table text-lg tabular-nums">
        <thead className="text-base font-normal text-base-content">
          <tr><th className="w-10" /><th>Team</th>{['P', 'W', 'D', 'L'].map((h) => <th key={h} className="px-2 text-center">{h}</th>)}<th className="px-2 text-center">GD</th><th className="px-2 text-center">Pts</th><th className="hidden md:table-cell">Form</th></tr>
        </thead>
        <tbody>
          {table(game, league).map((r, i) => (
            <tr key={r.club} className={`border-base-300 ${r.club === game.followed ? 'bg-primary/10 font-semibold' : ''}`}>
              <td className="py-2 text-right">{i + 1}</td>
              <td className="py-2"><button onClick={() => open(r.club)} className="flex w-full items-center gap-3 text-left uppercase"><Badge id={r.club} size={28} />{clubs.get(r.club)!.short}</button></td>
              {[r.played, r.won, r.drawn, r.lost, r.gf - r.ga].map((n, k) => <td key={k} className="px-2 py-2 text-center">{n}</td>)}
              <td className="px-2 py-2 text-center font-bold">{r.points}</td>
              <td className="hidden py-2 md:table-cell"><Form list={r.form} /></td>
            </tr>
          ))}
        </tbody>
      </table>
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

export function Form({ list }: { list: ('W' | 'D' | 'L')[] }) {
  const colour = { W: 'bg-success', D: 'bg-neutral/70', L: 'bg-accent' };
  return <span className="flex gap-1">{list.slice(-5).map((x, i) => <span key={i} className={`grid size-7 place-items-center rounded-full text-sm font-semibold text-white ${colour[x]}`}>{x}</span>)}</span>;
}
