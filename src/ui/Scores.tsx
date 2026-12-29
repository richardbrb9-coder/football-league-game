import { useEffect, useRef } from 'react';
import { CUPS, STAGES } from '../engine/europe';
import { aggregate, cupWinner, firstLeg, Game, Goal, Match, matchday, table, tieWinner, view, View } from '../engine/season';
import { sheet, verdict } from '../engine/manage';
import { player } from '../engine/squads';
import { clubs, leagueOf } from '../store';
import { reasons } from './Eleven';
import { Badge, dayMonth, Heading, LeagueBadge, Score, weekday } from './bits';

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
    </button><Tie game={game} round={round} m={m} /></li>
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
        {game.rounds.map((ms, i) => {
          const dates = [...new Set(ms.length ? ms.map((m) => m.date) : game.stages![i]!.dates)].sort();
          return <button key={i} onClick={() => pick(i)} aria-current={i === round || undefined}
            className={`min-w-28 shrink-0 px-3 py-1 leading-tight text-white ${i === round ? 'font-bold' : 'font-light opacity-65'}`}>
            <span className="block text-xl">{dates.map(weekday).filter((_, k, a) => k === 0 || k === a.length - 1).join('-')}</span>
            <span className="flex items-center gap-1.5 text-base">{game.stages?.[i] && <span className="rounded-sm bg-white/90 px-1 text-xs font-bold text-primary">EUR</span>}{dayMonth(dates[0])}</span>
          </button>;
        })}
      </div>
    </div>
  );
}

/** Under a knockout game: the score over both legs, and who went through. */
function Tie({ game, round, m }: { game: Game; round: number; m: Match }) {
  const stage = game.stages?.[round];
  const v = view(game, round, m);
  if (!stage || stage.key === 'lp' || (!firstLeg(game, round, m) && stage.key !== 'f')) return null;
  const [h, a] = aggregate(game, round, { ...m, goals: (m.goals ?? []).filter((g) => v.status !== 'fixture' && g.minute <= v.minute) });
  const through = v.status === 'done' ? clubs.get(tieWinner(game, round, m))!.short : null;
  const text = [firstLeg(game, round, m) && `${h}-${a} over two legs`, through && (stage.key === 'f' ? `${through} win the cup` : `${through} go through`)].filter(Boolean).join(', ');
  return text ? <p className="pt-1 text-center text-sm opacity-80">{text}</p> : null;
}

const byTime = (a: Match, b: Match) => (a.date + a.time).localeCompare(b.date + b.time);

export function Scores({ game, round, playing, play, skip, resume, startNext, watch, team }:
  { game: Game; round: number; playing: boolean; play: () => void; skip: () => void; resume: () => void; startNext: () => void; watch: (home: string) => void; /** opens the team picking screen */ team: () => void }) {
  const league = leagueOf(game);
  const matches = game.rounds[round];
  const stage = game.stages?.[round];
  const mine = matches.find((m) => m.home === game.followed || m.away === game.followed);
  const over = game.round >= game.rounds.length;
  const champion = over ? table(game, league)[0] : null;
  const picked = !game.manage || !mine ? null : mine.sheet ?? (round === game.round ? sheet(game) : null);
  const away = game.stages?.[game.round] && !game.rounds[game.round].some((m) => m.home === game.followed || m.away === game.followed);
  return (
    <>
      <section className="sky px-4 py-4 text-white">
        {champion ? (
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 py-4 text-center">
            <Badge id={champion.club} size={72} />
            <h2 className="text-3xl font-semibold">{clubs.get(champion.club)!.name} are champions!</h2>
            <p className="text-lg opacity-85">{champion.points} points from {champion.played} games</p>
            {(['cl', 'el'] as const).map((cup) => { const w = cupWinner(game, cup); return w && <p key={cup} className="flex items-center gap-2 text-lg"><Badge id={w} size={28} />{clubs.get(w)!.name} won the {CUPS[cup].name}</p>; })}
            <button className="btn btn-accent btn-lg" onClick={startNext}>Start next season</button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 sm:flex-row">
            {mine ? (
              <div className="my-card flex w-full min-w-0 flex-1 items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5">
                <span className="flex min-w-0 flex-1 flex-col gap-2 text-xl font-light uppercase sm:text-2xl">
                  {(['home', 'away'] as const).map((side) => <span key={side} className="flex flex-wrap items-center gap-x-3 sm:flex-nowrap"><Badge id={mine[side]} /><span>{clubs.get(mine[side])!.short}</span><span className="flex min-w-0 basis-full pl-11 leading-tight normal-case sm:flex-1 sm:basis-auto sm:pl-0"><Goals m={mine} v={view(game, round, mine)} side={side} /></span></span>)}
                </span>
                <Score m={mine} v={view(game, round, mine)} />
              </div>
            ) : <p className="flex-1 text-center text-lg sm:text-left">{matches.length ? `${clubs.get(game.followed)!.short} aren't playing in this round.` : 'The teams for this round are not known yet.'}</p>}
            <div className="flex w-full flex-col gap-2 sm:w-60">
              <PlayButton {...{ game, playing, play, resume }} />
              {game.manage && game.live === null && !away && <button className="btn h-12 border-white bg-transparent text-lg text-white" onClick={team}>Pick your team</button>}
              {away && game.live === null && <button className="btn border-white bg-transparent text-white" onClick={skip}>Skip to the results</button>}
            </div>
          </div>
        )}
        {picked && !champion && <p className="mx-auto max-w-5xl pt-3 text-center text-lg sm:text-left">Your team: <b>{verdict(picked.edge).toLowerCase()}</b>{reasons(picked) && ` (${reasons(picked)})`}</p>}
      </section>
      <section className="mx-auto max-w-5xl px-2 pb-6 sm:px-4">
        {round <= game.round && !over && <p className="pt-3 text-center text-base">Tap a match to see the line-ups and watch it</p>}
        {stage ? (game.cups!.el.includes(game.followed) ? ['el', 'cl'] as const : ['cl', 'el'] as const).map((cup) => (
          <div key={cup}>
            <Heading><span className="flex flex-wrap items-center justify-center gap-x-2"><LeagueBadge id={cup} size={34} />{CUPS[cup].name} <span className="font-light">{STAGES[stage.key]}{stage.key === 'lp' ? ` ${stage.leg}` : stage.key === 'f' ? '' : stage.leg === 1 ? ', first leg' : ', second leg'}</span></span></Heading>
            {matches.length === 0 && <p className="py-4 text-center text-lg">To be decided</p>}
            <ul className="grid gap-2 pt-2 md:grid-cols-2">
              {matches.filter((m) => m.cup === cup).sort(byTime).map((m) => <Fixture key={m.home} game={game} round={round} m={m} watch={watch} />)}
            </ul>
          </div>
        )) : (
          <>
            <Heading>{league.name} <span className="inline-block font-light">Matchday {matchday(game, round)}</span></Heading>
            <ul className="grid gap-2 pt-2 md:grid-cols-2">
              {matches.map((m) => <Fixture key={m.home} game={game} round={round} m={m} watch={watch} />)}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

function PlayButton({ game, playing, play, resume }: { game: Game; playing: boolean; play: () => void; resume: () => void }) {
  const live = game.live !== null;
  const stage = game.stages?.[game.round];
  return (
    <button className="btn btn-accent h-16 w-full text-xl disabled:bg-white/20 disabled:text-white" disabled={live && playing} onClick={live ? resume : play}>
      {live ? (playing ? 'Playing…' : 'Resume round') : stage ? (stage.key === 'f' ? 'Play the finals' : 'Play European night') : `Play matchday ${matchday(game, game.round)}`}
    </button>
  );
}
