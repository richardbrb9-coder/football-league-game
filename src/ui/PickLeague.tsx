import { LEAGUES } from '../engine/leagues';
import { clubs, load } from '../store';
import { LeagueBadge } from './bits';

/** The first screen: which country's league to play in. A league already started carries on where it was left. */
export function PickLeague({ current, pick, cancel }: { current?: string; pick: (id: string) => void; cancel?: () => void }) {
  return (
    <main className="sky h-full overflow-y-auto px-4 py-8 text-white">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-center text-3xl font-semibold sm:text-4xl">Which league do you want to play in?</h1>
        <p className="py-3 text-center text-lg opacity-85">The best teams also play in the Champions League and Europa League.</p>
        <div className="grid grid-cols-2 gap-3 pt-3 sm:grid-cols-3 sm:gap-4">
          {LEAGUES.map((l) => {
            const saved = load(l.id);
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
