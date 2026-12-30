import { useState } from 'react';
import { CUPS, STAGES } from '../engine/europe';
import { cupTable, Game, table, tieWinner, view } from '../engine/season';
import { clubs, leagueOf } from '../store';
import { Badge, dayMonth, Heading, LeagueBadge, longDate, weekday } from './bits';
import { Eleven } from './Eleven';
import { Form } from './Table';

const ordinal = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

export function MyTeam({ game, change, squad, open, pick }: { game: Game; pick: (eleven: number[]) => void; change: () => void; squad: () => void; open: (round: number) => void }) {
  const [showing, show] = useState<'pick' | 'season'>(game.manage ? 'pick' : 'season');
  const club = clubs.get(game.followed)!;
  const rows = table(game, leagueOf(game));
  const pos = rows.findIndex((r) => r.club === club.id);
  const row = rows[pos];
  const mine = game.rounds.map((ms, i) => ({ i, m: ms.find((m) => m.home === club.id || m.away === club.id)! })).filter((x) => x.m);
  const next = mine.find((x) => x.i >= game.round);
  const cup = (['cl', 'el'] as const).find((x) => game.cups?.[x].includes(club.id));
  const cupPlace = cup ? cupTable(game, cup).findIndex((r) => r.club === club.id) + 1 : 0;
  const cupStarted = !!cup && mine.some(({ i, m }) => m.cup && view(game, i, m).status !== 'fixture');
  const last = mine.filter((x) => x.m.cup).at(-1);
  const stage = last && game.stages?.[last.i];
  const finished = !!last && view(game, last.i, last.m).status === 'done';
  const cupNews = !stage ? '' : stage.key === 'lp'
    ? (finished && game.round > last.i ? `finished ${ordinal(cupPlace)} of 36 and went out` : cupStarted ? `${ordinal(cupPlace)} of 36 in the league phase` : 'in the league phase')
    : !finished ? `in the ${STAGES[stage.key].toLowerCase()}`
    : tieWinner(game, last.i, last.m) === club.id ? 'winners!' : `went out in the ${STAGES[stage.key].toLowerCase()}`;
  const versus = next && `${clubs.get(next.m.home === club.id ? next.m.away : next.m.home)!.short} ${next.m.ground ? '(final)' : next.m.home === club.id ? 'at home' : 'away'}`;
  return (
    <>
      {game.manage ? (
        // Kept short, so that the pitch below fits on the screen.
        <section className="sky px-4 pb-3 text-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2">
            <Badge id={club.id} size={48} />
            <div className="min-w-0 flex-1 leading-tight"><h2 className="text-xl font-semibold sm:text-2xl">{club.name}</h2>
              <p className="text-base opacity-85">{row.played > 0 && `${ordinal(pos + 1)}, ${row.points} points. `}{next && `Next: ${versus}, ${weekday(next.m.date)} ${dayMonth(next.m.date)}`}</p></div>
            <div role="group" aria-label="Show" className="grid w-full grid-cols-2 gap-1 rounded-full bg-white/15 p-1 sm:w-72">
              {([['pick', 'Pick team'], ['season', 'Fixtures']] as const).map(([id, name]) => (
                <button key={id} aria-pressed={showing === id} onClick={() => show(id)} className={`min-h-11 rounded-full text-lg font-semibold ${showing === id ? 'bg-white text-primary' : ''}`}>{name}</button>))}
            </div>
          </div>
        </section>
      ) : <section className="sky px-4 py-4 text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-4">
          <Badge id={club.id} size={76} />
          <div className="flex-1"><h2 className="text-3xl font-semibold">{club.name}</h2><p className="text-lg opacity-85">{club.ground}</p><p className="text-lg opacity-85">Manager: {club.manager}</p></div>
          {row.played > 0 && <div className="flex items-center gap-6"><p className="text-xl"><b className="text-3xl">{ordinal(pos + 1)}</b> with {row.points} points</p><Form list={row.form} /></div>}
          <button className="btn border-0 bg-white text-primary" onClick={squad}>Squad</button>
          <button className="btn border-white bg-transparent text-white" onClick={change}>Change team</button>
        </div>
      </section>}
      {showing === 'pick' && <Eleven game={game} pick={pick} />}
      <section hidden={showing === 'pick'} className="mx-auto max-w-5xl px-4 pb-6">
        {next && <p className="pt-5 text-center text-lg">Next: <b>{clubs.get(next.m.home === club.id ? next.m.away : next.m.home)!.name}</b> {next.m.ground ? 'in the final' : next.m.home === club.id ? 'at home' : 'away'}{next.m.cup && !next.m.ground ? ` in the ${CUPS[next.m.cup].name}` : ''}, {longDate(next.m.date)} at {next.m.time}</p>}
        {cup && <p className="flex items-center justify-center gap-2 pt-4 text-center text-lg"><LeagueBadge id={cup} size={34} /><span>{CUPS[cup].name}: {cupNews}</span></p>}
        {game.manage && <p className="pt-4 text-center"><button className="btn btn-primary" onClick={squad}>See your squad</button></p>}
        <Heading>Season fixtures</Heading>
        <ul className="gap-x-8 md:columns-2">
          {mine.map(({ i, m }) => {
            const home = m.home === club.id;
            const other = home ? m.away : m.home;
            const v = view(game, i, m);
            const [us, them] = home ? [v.home, v.away] : [v.away, v.home];
            return (
              <li key={i} className="break-inside-avoid">
                <button onClick={() => open(i)} className="flex w-full items-center gap-2 border-b sm:gap-3 border-base-300 py-2 text-left text-base lg:text-lg">
                  <span className="w-20 shrink-0 text-sm opacity-80 lg:w-28 lg:text-base">{weekday(m.date)} {dayMonth(m.date)}</span>
                  <Badge id={other} size={26} />
                  <span className="min-w-0 flex-1 truncate">{clubs.get(other)!.short} <span className="text-sm opacity-75">({m.ground ? 'N' : home ? 'H' : 'A'})</span></span>
                  {m.cup && <LeagueBadge id={m.cup} size={22} />}
                  {v.status === 'fixture' ? <span className="text-base opacity-80">{m.time}</span>
                    : <span className={`font-bold tabular-nums ${v.status === 'live' ? 'text-black' : 'text-accent'}`}>{v.status === 'done' && (us > them ? 'W ' : us < them ? 'L ' : 'D ')}{v.home} - {v.away}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
