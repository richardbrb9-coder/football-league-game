import { useEffect, useRef } from 'react';
import { Game, Goal, Match, table, view, View } from '../engine/season';
import { player } from '../engine/squads';
import { clubs, league } from '../store';
import { Badge, dayMonth, Heading, Score, weekday } from './bits';

/** Goalscorers seen so far, grouped by player. */
function Goals({ m, v, side }: { m: Match; v: View; side: Goal['side'] }) {
  const by = new Map<string, number[]>();
  for (const g of m.goals ?? []) {
    if (g.side !== side || g.minute > v.minute || v.status === 'fixture') continue;
    const name = (g.who !== undefined && player(g.who)?.name) || 'Goal';
    by.set(name, [...(by.get(name) ?? []), g.minute]);
  }
  return <span className="text-sm opacity-85 sm:text-base">{[...by].map(([n, mins]) => `${n} ${mins.map((x) => x + "'").join(', ')}`).join('  ')}</span>;
}

function Fixture({ game, round, m, watch }: { game: Game; round: number; m: Match; watch: (home: string) => void }) {
  const mine = m.home === game.followed || m.away === game.followed;
  return (
    <li><button disabled={round > game.round} onClick={() => watch(m.home)} className={`flex h-16 w-full items-center gap-1.5 rounded-lg border bg-white px-2 enabled:active:bg-base-300 lg:gap-3 lg:px-3 ${mine ? 'border-primary ring-1 ring-primary' : 'border-base-300'}`}>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-right text-sm sm:gap-2 sm:text-base lg:gap-3 lg:text-lg font-medium"><span className="truncate">{clubs.get(m.home)!.short}</span><Badge id={m.home} size={26} /></span>
      <Score m={m} v={view(game, round, m)} />
      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium sm:gap-2 sm:text-base lg:gap-3 lg:text-lg"><Badge id={m.away} size={26} /><span className="truncate">{clubs.get(m.away)!.short}</span></span>
    </button></li>
  );
}

export function DateStrip({ game, round, pick }: { game: Game; round: number; pick: (r: number) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const on = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' });
  }, [round]);
  const current = Math.min(game.round, game.rounds.length - 1);
  return (
    <div className="flex items-center gap-3 px-4 pb-3">
      <button className="btn btn-sm h-11 border-0 bg-white px-5 text-base text-primary" onClick={() => pick(current)}>Now</button>
      <div ref={strip} className="no-bar relative flex flex-1 overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_8%_92%,transparent)]">
        {game.rounds.map((ms, i) => (
          <button key={i} onClick={() => pick(i)} aria-current={i === round || undefined}
            className={`min-w-28 shrink-0 px-3 py-1 leading-tight text-white ${i === round ? 'font-bold' : 'font-light opacity-65'}`}>
            <span className="block text-xl">{[...new Set(ms.map((m) => m.date))].map(weekday).filter((_, k, a) => k === 0 || k === a.length - 1).join('-')}</span>
            <span className="text-base">{dayMonth(ms[0].date)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Scores({ game, round, playing, play, resume, startNext, watch }:
  { game: Game; round: number; playing: boolean; play: () => void; resume: () => void; startNext: () => void; watch: (home: string) => void }) {
  const matches = game.rounds[round];
  const mine = matches.find((m) => m.home === game.followed || m.away === game.followed)!;
  const over = game.round >= game.rounds.length;
  const champion = over ? table(game, league)[0] : null;
  return (
    <>
      <section className="sky px-4 py-4 text-white">
        {champion ? (
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 py-4 text-center">
            <Badge id={champion.club} size={72} />
            <h2 className="text-3xl font-semibold">{clubs.get(champion.club)!.name} are champions!</h2>
            <p className="text-lg opacity-85">{champion.points} points from 38 games</p>
            <button className="btn btn-accent btn-lg" onClick={startNext}>Start next season</button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 sm:flex-row">
            <div className="my-card flex w-full min-w-0 flex-1 items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5">
              <span className="flex min-w-0 flex-1 flex-col gap-2 text-xl font-light uppercase sm:text-2xl">
                {(['home', 'away'] as const).map((side) => <span key={side} className="flex flex-wrap items-center gap-x-3 sm:flex-nowrap"><Badge id={mine[side]} /><span>{clubs.get(mine[side])!.short}</span><span className="flex min-w-0 basis-full pl-11 leading-tight normal-case sm:flex-1 sm:basis-auto sm:pl-0"><Goals m={mine} v={view(game, round, mine)} side={side} /></span></span>)}
              </span>
              <Score m={mine} v={view(game, round, mine)} />
            </div>
            <PlayButton {...{ game, playing, play, resume }} />
          </div>
        )}
      </section>
      <section className="mx-auto max-w-5xl px-2 pb-6 sm:px-4">
        <Heading>{league.name} <span className="inline-block font-light">Matchday {round + 1}</span></Heading>
        {round <= game.round && <p className="pt-2 text-center text-base">Tap a match to see the line-ups and watch it</p>}
        <ul className="grid gap-2 pt-2 md:grid-cols-2">
          {matches.map((m) => <Fixture key={m.home} game={game} round={round} m={m} watch={watch} />)}
        </ul>
      </section>
    </>
  );
}

function PlayButton({ game, playing, play, resume }: { game: Game; playing: boolean; play: () => void; resume: () => void }) {
  const live = game.live !== null;
  return (
    <button className="btn btn-accent h-16 w-full text-xl sm:w-60 disabled:bg-white/20 disabled:text-white" disabled={live && playing} onClick={live ? resume : play}>
      {live ? (playing ? 'Playing…' : 'Resume round') : `Play matchday ${game.round + 1}`}
    </button>
  );
}
