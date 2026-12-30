import { LEAGUES } from '../engine/leagues';
import { clubs, load } from '../store';
import { LeagueBadge } from './bits';

/** The first screen: whether to follow or manage, and which country's league to play in. A league already started carries on where it was left. */
export function PickLeague({ managing, setManaging, current, pick, cancel }: { managing: boolean; setManaging: (on: boolean) => void; current?: string; pick: (id: string) => void; cancel?: () => void }) {
  return (
    <main className="sky h-full overflow-y-auto px-4 py-8 text-white">
      <div className="mx-auto max-w-4xl">
        <div role="group" aria-label="How to play" className="mx-auto mb-6 grid max-w-xl grid-cols-2 gap-1 rounded-full bg-white/15 p-1">
          {([[false, 'Follow a team'], [true, 'Manage a club']] as const).map(([on, name]) => (
            <button key={name} aria-pressed={managing === on} onClick={() => setManaging(on)}
              className={`min-h-12 rounded-full px-2 text-lg font-semibold sm:text-xl ${managing === on ? 'bg-white text-primary' : ''}`}>{name}</button>))}
        </div>
        <h1 className="text-center text-3xl font-semibold sm:text-4xl">Which league do you want to play in?</h1>
        <p className="py-3 text-center text-lg opacity-85">{managing ? 'You are the boss. Pick your team for every match and see how high you can finish.' : 'The best teams also play in the Champions League and Europa League.'}</p>
        <div className="grid grid-cols-2 gap-3 pt-3 sm:grid-cols-3 sm:gap-4">
          {LEAGUES.map((l) => {
            const saved = load(l.id, managing);
            return (
              <button key={l.id} onClick={() => pick(l.id)}
                className={`flex flex-col items-center gap-3 rounded-lg border p-3 active:bg-white/20 sm:p-5 ${l.id === current ? 'border-white bg-white/15' : 'border-white/25 bg-white/5'}`}>
                <span className="grid h-28 w-full place-items-center rounded-md bg-white p-3 sm:h-32"><LeagueBadge id={l.id} size={96} /></span>
                <span className="leading-tight"><span className="block text-xl font-semibold">{l.name}</span><span className="block text-base opacity-85">{l.country}</span></span>
                {saved && <span className="text-sm opacity-85">Season {saved.season}, {clubs.get(saved.followed)!.short}</span>}
              </button>
            );
          })}
        </div>
        {cancel && <div className="pt-6 text-center"><button className="btn btn-lg border-white bg-transparent text-white" onClick={cancel}>Back</button></div>}
      </div>
    </main>
  );
}
