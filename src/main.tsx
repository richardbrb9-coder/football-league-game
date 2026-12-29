import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { Game, kickOff, newGame, nextSeason, skipRound, startWatching, tick, watchTick } from './engine/season';
import { leagueById } from './engine/leagues';
import { leagueOf, load, loadLast, save } from './store';
import { Icon } from './ui/bits';
import { Club } from './ui/Club';
import { MatchDay } from './ui/MatchDay';
import { More } from './ui/More';
import { MyTeam } from './ui/MyTeam';
import { PickLeague } from './ui/PickLeague';
import { PickTeam } from './ui/PickTeam';
import { DateStrip, Scores } from './ui/Scores';
import { Table } from './ui/Table';

const TABS = [['scores', 'Scores'], ['table', 'Table'], ['team', 'My Team'], ['more', 'More']] as const;
type Tab = (typeof TABS)[number][0];
const tabFromHash = (): Tab => TABS.find(([id]) => '#' + id === location.hash)?.[0] ?? 'scores';

const lastRound = (g: Game | null) => (g ? Math.min(g.round, g.rounds.length - 1) : 0);

function App() {
  const [game, setGame] = useState<Game | null>(loadLast);
  const [playing, setPlaying] = useState(false);
  /** the picking screens: the list of leagues, or the teams of one league, for following or managing */
  const [picking, setPicking] = useState<{ managing: boolean; league?: string } | null>(() => (game ? null : { managing: false }));
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [round, setRound] = useState(() => lastRound(game));
  const [match, setMatch] = useState<{ round: number; home: string } | null>(null);
  const [club, setClub] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const scroller = useRef<HTMLElement>(null);

  // Tabs live in the address, so Android's back button moves between them.
  useEffect(() => {
    const on = () => { setTab(tabFromHash()); if (location.hash !== '#match') setMatch(null); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [tab]);

  // Save about once a second during a round, and at every other change.
  const second = game?.live == null ? null : Math.floor(game.live) + Object.values(game.watched ?? {}).reduce((n, x) => n + Math.floor(x), 0) * 100;
  const latest = useRef(game);
  latest.current = game;
  useEffect(() => { if (latest.current) setUnsaved(!save(latest.current)); },
    [game?.league, game?.round, game?.season, game?.seed, game?.followed, game?.manage, second]);

  const live = game?.live != null;
  useEffect(() => {
    if (!playing || !live || match) return; // the round waits while one match is open
    let before = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(0.25, Math.max(0, now - before) / 1000); // pauses if the app is put away
      before = now;
      setGame((g) => g && tick(g, dt));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, live, match]);

  const go = (t: Tab) => { location.hash = t; };
  const openGame = (g: Game) => { setPlaying(false); setGame(g); setRound(lastRound(g)); setPicking(null); };
  if (!game || picking) {
    const managing = !!picking?.managing;
    const same = (id: string) => game?.league === id && !!game.manage === managing;
    if (!picking?.league) {
      return <PickLeague managing={managing} setManaging={(on) => setPicking({ managing: on })} current={game && same(game.league) ? game.league : undefined} cancel={game ? () => setPicking(null) : undefined}
        pick={(id) => {
          const saved = same(id) ? game : load(id, managing);
          if (saved) { openGame(saved); location.hash = 'scores'; } else setPicking({ managing, league: id });
        }} />;
    }
    const league = leagueById(picking.league);
    const changing = same(league.id);
    return <PickTeam league={league} managing={managing} current={changing ? game!.followed : undefined}
      back={() => setPicking(changing ? null : { managing })}
      pick={(id) => {
        if (changing && !managing) { setGame({ ...game!, followed: id }); setPicking(null); return; }
        openGame(newGame(league, id, undefined, managing));
        location.hash = managing ? 'team' : 'scores';
        navigator.storage?.persist?.().catch(() => {});
      }} />;
  }
  const league = leagueOf(game);
  if (match) {
    return <MatchDay game={game} round={match.round} home={match.home} close={() => history.back()}
      start={() => { setGame(startWatching(game, match.home)); setPlaying(true); }}
      seconds={(dt) => setGame((g) => g && watchTick(g, match.home, dt))} />;
  }
  return (
    <div className="flex h-full flex-col bg-base-200">
      <header className="sky pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <h1 className="pb-3 text-center text-2xl font-light"><b className="font-bold">football</b> <span className="rounded-sm bg-white px-2 text-primary">league</span></h1>
        {tab === 'scores' && <DateStrip game={game} round={round} pick={setRound} />}
        {unsaved && <p role="alert" className="bg-accent py-2 text-center text-lg">This device isn't saving your game. Check that private browsing is off.</p>}
      </header>
      <main ref={scroller} className="flex-1 overflow-y-auto">
        {tab === 'scores' && <Scores game={game} round={round} playing={playing}
          play={() => { setRound(game.round); setGame(kickOff(game)); setPlaying(true); }}
          skip={() => { setRound(game.round); setPlaying(false); setGame(skipRound(game)); }}
          resume={() => { setRound(game.round); setPlaying(true); }}
          watch={(home) => { setMatch({ round, home }); location.hash = 'match'; }}
          team={() => go('team')}
          startNext={() => { setGame(nextSeason(game, league)); setRound(0); }} />}
        {tab === 'table' && <Table game={game} open={setClub} />}
        {tab === 'team' && <MyTeam key={`${game.league}${!!game.manage}`} game={game} squad={() => setClub(game.followed)} change={() => setPicking({ managing: false, league: game.league })}
          pick={(eleven) => setGame((g) => (g?.manage && g.live === null ? { ...g, manage: { ...g.manage, eleven } } : g))} open={(r) => { setRound(r); go('scores'); }} />}
        {tab === 'more' && <More game={game} change={() => setPicking({ managing: !!game.manage })} swap={() => setPicking({ managing: !game.manage })}
          reset={() => { setPlaying(false); if (game.manage) { setPicking({ managing: true, league: game.league }); return; } setGame(newGame(league, game.followed)); setRound(0); go('scores'); }} />}
      </main>
      {club && <Club game={game} id={club} close={() => setClub(null)} follow={game.manage ? undefined : () => setGame({ ...game, followed: club })} />}
      <nav className="border-t border-base-300 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl justify-around p-1.5">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
              className={`flex w-28 flex-col items-center rounded-full py-1.5 text-sm font-semibold ${tab === id ? 'bg-base-300/70 text-primary' : 'text-neutral/80'}`}><Icon name={id} />{label}</button>
          ))}
        </div>
      </nav>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
