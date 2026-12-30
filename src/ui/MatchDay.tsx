import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import goal from '../assets/goal.webp';
import miss from '../assets/miss.webp';
import saveArt from '../assets/save.webp';
import { CUPS, STAGES } from '../engine/europe';
import { Game, lineUps, tieWinner, view } from '../engine/season';
import { LineUp, player, shirt } from '../engine/squads';
import { highlights, playback, WATCH_SECONDS, weather } from '../engine/watch';
import { clubs } from '../store';
import { Badge, LeagueBadge, longDate } from './bits';
import { kits, Pitch } from './Pitch';
import { play, setSound, soundOn, startCrowd, stopCrowd, swell } from './sound';

const ART = { goal, save: saveArt, miss };
const WORD = { goal: 'Goal!', save: 'Save!', miss: 'Miss!' };

/** One match: team sheets first, then the 30-second game. */
export function MatchDay({ game, round, home, start, seconds, close }: {
  game: Game; round: number; home: string;
  /** begins (or joins) a game in the current round */
  start: () => void;
  /** moves a game in the current round on */
  seconds: (dt: number) => void;
  close: () => void;
}) {
  const m = game.rounds[round].find((x) => x.home === home)!;
  const [mode, setMode] = useState<'sheet' | 'watch'>('sheet');
  // A game that had already finished is a replay with its own clock.
  const [replay, setReplay] = useState<number | null>(null);
  const [text, setText] = useState('');
  const say = useCallback((s: string) => setText(s), []);
  const lines = useMemo(() => lineUps(game, round, m), [game.seed, round, m.home]); // eslint-disable-line react-hooks/exhaustive-deps
  const sky = useMemo(() => weather(game, round, m), [game.seed, round, m.home]); // eslint-disable-line react-hooks/exhaustive-deps
  const script = useMemo(() => (m.goals ? highlights(game, round, m) : []), [m.goals]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = replay ?? game.watched?.[home] ?? 0;
  const clock = useRef(t);
  clock.current = t;
  const now = playback(script, t);
  const v = view(game, round, m);
  const over = t >= WATCH_SECONDS;

  const tick = useRef(seconds);
  tick.current = replay === null ? seconds : (dt) => setReplay((x) => Math.min(WATCH_SECONDS, (x ?? 0) + dt));
  const running = mode === 'watch' && !over;
  useEffect(() => {
    if (!running) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function step(at) {
      const dt = Math.min(0.25, Math.max(0, at - before) / 1000);
      before = at;
      tick.current(dt);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  // The crowd is on the side of the team you follow, or the home team if yours isn't playing.
  const ours = m.away === game.followed ? 'away' : 'home';
  const flash = now.phase === 'shown' ? now.now : null;
  const building = now.phase === 'build';
  useEffect(() => {
    if (!running || !flash) return;
    if (flash.kind === 'goal') play(flash.side === ours ? 'cheer' : 'boo');
    else play(flash.kind === 'miss' ? 'ooh' : 'ahh', 0.9);
  }, [running, flash?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (running) swell(building); }, [running, building]);
  const wasRunning = useRef(false);
  useEffect(() => {
    if (running) { startCrowd(); wasRunning.current = true; return; }
    if (!wasRunning.current) return;
    wasRunning.current = false;
    if (mode === 'watch') {
      const us = now.goals.filter((g) => g.side === ours).length, them = now.goals.length - us;
      play('fulltime', 0.8);
      if (us !== them) play(us > them ? 'celebrate' : 'boo', 0.9, 1.3);
      stopCrowd(1.5);
    } else stopCrowd();
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopCrowd(), []);
  const [sound, setOn] = useState(soundOn);

  const go = () => {
    startCrowd();
    if (t === 0 || v.status === 'done') play('whistle', 0.7);
    if (mode === 'sheet' && replay !== null && !over) { setMode('watch'); return; }
    if (v.status === 'done') setReplay(0);
    else start();
    setMode('watch');
  };
  const h = clubs.get(m.home)!, a = clubs.get(m.away)!;
  const kit = kits(m.home, m.away);
  const label = mode === 'sheet' && t > 0 && !over ? 'Back to the match' : v.status === 'done' ? 'Watch again' : v.status === 'live' ? `Watch from ${v.minute}'` : 'Kick off';

  if (mode === 'sheet') {
    return (
      <div className="flex h-full flex-col bg-base-200">
        <header className="sky px-4 py-4 text-white">
          {m.cup && <p className="flex items-center justify-center gap-2 pb-3 text-lg"><LeagueBadge id={m.cup} size={30} />{CUPS[m.cup].name}, {STAGES[game.stages![round]!.key].toLowerCase()}</p>}
          <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
            <span className="flex flex-col-reverse items-center justify-end gap-1 text-center text-lg leading-tight font-semibold sm:flex-row sm:gap-3 sm:text-right sm:text-2xl">{h.name}<Badge id={h.id} size={52} /></span>
            <span className="text-xl font-light">v</span>
            <span className="flex flex-col items-center gap-1 text-center text-lg leading-tight font-semibold sm:flex-row sm:gap-3 sm:text-left sm:text-2xl"><Badge id={a.id} size={52} />{a.name}</span>
          </div>
          <dl className="mx-auto grid max-w-5xl grid-cols-3 gap-2 pt-3 text-center text-sm leading-snug sm:gap-4 sm:text-lg">
            <div><dt className="opacity-75 sm:text-base">Ground</dt><dd>{m.ground ?? h.ground}</dd></div>
            <div><dt className="opacity-75 sm:text-base">Kick-off</dt><dd>{longDate(m.date)}, {m.time}</dd></div>
            <div><dt className="opacity-75 sm:text-base">Weather</dt><dd>{sky.sky}, {sky.temp}°C</dd></div>
          </dl>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3 p-3 sm:gap-8 sm:p-4"><Sheet club={h.id} mine={!!game.manage && h.id === game.followed} line={lines.home} kit={kit.home} /><Sheet club={a.id} mine={!!game.manage && a.id === game.followed} line={lines.away} kit={kit.away} /></div>
        </main>
        <footer className="flex justify-center gap-3 border-t border-base-300 bg-white p-3 short:py-1.5">
          <button className="btn px-4 sm:btn-lg max-sm:h-12" onClick={close}>Back to scores</button>
          <button className="btn btn-accent px-4 max-sm:h-12 max-sm:flex-1 sm:btn-lg sm:min-w-52" onClick={go}>{label}</button>
        </footer>
      </div>
    );
  }

  const score = { home: now.goals.filter((g) => g.side === 'home').length, away: now.goals.filter((g) => g.side === 'away').length };
  const shots = script.filter((x) => x.reveal <= t);
  const event = now.now ?? null;
  const bar = event ? kit[event.side] : '#0a2269';
  return (
    <div className="flex h-full flex-col items-center night overflow-y-auto bg-[#061541] text-white">
      <header className="sky grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 py-2 sm:gap-4 sm:px-4 short:py-1">
        <span className="flex flex-col-reverse items-center justify-end gap-1 text-sm font-semibold uppercase sm:flex-row sm:gap-3 sm:text-2xl">{h.short}<Badge id={h.id} size={38} /></span>
        <span className={`whitespace-nowrap rounded-md bg-white px-3 py-1 text-center leading-none sm:px-5 ${over ? 'text-accent' : 'text-black'}`}>
          <span className="block text-3xl font-bold tabular-nums sm:text-4xl short:text-2xl">{score.home} - {score.away}</span><span className="text-base font-semibold tabular-nums">{over ? 'FT' : `${now.minute}'`}</span>
        </span>
        <span className="flex flex-col items-center gap-1 text-sm font-semibold uppercase sm:flex-row sm:gap-3 sm:text-2xl"><Badge id={a.id} size={38} />{a.short}</span>
      </header>
      <div className="flex w-full max-w-[1280px] flex-1 flex-col gap-3 p-3 landscape:flex-row">
        <div className="mx-auto w-full landscape:max-w-[min(100%,calc((100dvh-15rem)*1.474))] short:max-w-[calc((100dvh-8.25rem)*1.474)] short:shrink-0">
          <div className="relative overflow-hidden rounded-lg [container-type:inline-size]">
            <Pitch home={m.home} away={m.away} lines={lines} script={script} clock={clock} sky={sky.sky} say={say} key={replay === null ? 'live' : 'replay'} />
            {flash && <img key={flash.start} src={ART[flash.kind]} alt={WORD[flash.kind]} className="banner absolute left-1/2 top-1/2 w-3/5 rounded-xl border-4 border-white shadow-2xl" />}
            {over && <p className="full-time"><span>Full time</span></p>}
          </div>
          {/* The old management-game commentary bar, in the attacking side's colours. */}
          <p aria-live="off" className={`mt-3 truncate rounded-md border-2 border-white/70 px-2 py-2.5 text-center text-base font-semibold sm:px-4 sm:text-xl short:mt-2 short:py-1 short:text-base ${flash?.kind === 'goal' ? 'goal-bar' : ''}`}
            style={{ background: over ? '#0a2269' : bar, color: event && !over && lightish(bar) ? '#111' : '#fff' }}>
            {over ? (m.pens ? `${clubs.get(tieWinner(game, round, m))!.short} win ${Math.max(...m.pens)}-${Math.min(...m.pens)} on penalties` : `Full time: ${h.short} ${score.home}, ${a.short} ${score.away}`) : text}
          </p>
        </div>
        <aside className="flex flex-1 flex-col gap-3 landscape:min-w-56">
          <div className="flex-1 rounded-md bg-white/10 p-3">
            <h3 className="pb-2 text-lg font-semibold">Goals</h3>
            {now.goals.length === 0 && <p className="opacity-80">None yet</p>}
            <ul className="flex flex-col gap-1.5">{now.goals.map((g, i) => (
              <li key={i} className="flex items-center gap-2 text-lg"><Badge id={m[g.side]} size={22} /><span className="flex-1">{(g.who !== undefined && player(g.who)?.name) || 'Goal'}</span><span className="tabular-nums">{g.minute}'</span></li>))}
            </ul>
          </div>
          <table className="w-full rounded-md bg-white/10 text-center text-lg tabular-nums">
            <tbody>
              {([['Shots', shots], ['On target', shots.filter((x) => x.kind !== 'miss')]] as const).map(([name, list]) => (
                <tr key={name}><td className="w-1/4 py-1.5 font-bold">{list.filter((x) => x.side === 'home').length}</td><td>{name}</td><td className="w-1/4 font-bold">{list.filter((x) => x.side === 'away').length}</td></tr>))}
            </tbody>
          </table>
          <div className="flex gap-2 sm:gap-3 landscape:flex-col">
            <button className="btn flex-1 border-white bg-transparent px-2 text-white max-sm:h-12 sm:btn-lg landscape:flex-none short:btn-md" aria-pressed={sound} onClick={() => { setSound(!sound); setOn(!sound); }}>Sound {sound ? 'on' : 'off'}</button>
            <button className="btn flex-1 border-white bg-transparent px-2 text-white max-sm:h-12 sm:btn-lg landscape:flex-none short:btn-md" onClick={() => setMode('sheet')}>Line-ups</button>
            <button className={`btn flex-1 border-0 px-2 max-sm:h-12 sm:btn-lg landscape:flex-none short:btn-md ${over ? 'btn-accent' : 'bg-white text-primary'}`} onClick={close}>Back to scores</button>
          </div>
        </aside>
      </div>
    </div>
  );
}

const lightish = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) > 150;

function Sheet({ club, mine, line, kit }: { club: string; /** managed by the player */ mine: boolean; line: LineUp; kit: string }) {
  const row = (name: string, no: number, small = false) => (
    <li key={no} className={`flex items-center gap-2 border-b border-base-300/70 leading-tight sm:gap-3 ${small ? 'py-1 text-sm sm:text-base' : 'py-1.5 text-base sm:text-lg'}`}>
      <span className="grid size-7 shrink-0 place-items-center rounded-full border border-black/20 text-sm font-bold" style={{ background: kit, color: lightish(kit) ? '#111' : '#fff' }}>{no}</span>{name}
    </li>
  );
  return (
    <section>
      <h2 className="text-lg font-semibold text-primary sm:text-xl">Starting line-up <span className="inline-block font-normal">{line.shape}</span></h2>
      <p className="border-b border-base-300 pb-1.5 text-base sm:text-lg">Manager: {mine ? 'You' : clubs.get(club)!.manager}</p>
      <ul>{line.eleven.map((p, i) => row(p.full, shirt(line, p, i + 1)))}</ul>
      <h3 className="pt-3 text-lg font-semibold text-primary">Substitutes</h3>
      <ul className="gap-x-6 lg:columns-2">{line.subs.map((p, i) => row(p.full, shirt(line, p, i + 12), true))}</ul>
    </section>
  );
}
