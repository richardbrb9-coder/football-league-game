import { League } from '../engine/leagues';
import { Badge, LeagueBadge } from './bits';

export function PickTeam({ league, managing, current, pick, back }: { league: League; managing: boolean; current?: string; pick: (id: string) => void; back: () => void }) {
  return (
    <main className="sky h-full overflow-y-auto px-4 py-8 text-white">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-center gap-3 pb-4"><span className="rounded-md bg-white p-1.5"><LeagueBadge id={league.id} size={44} /></span><span className="text-2xl font-light">{league.name}</span></div>
        <h1 className="text-center text-3xl font-semibold sm:text-4xl">{managing ? 'Which club will you manage?' : 'Which team do you follow?'}</h1>
        <p className="py-3 text-center text-lg opacity-85">{managing ? 'You pick the team for every match.' : 'You can change your mind at any time.'}</p>
        <div className="grid grid-cols-2 gap-3 pt-3 sm:grid-cols-4 lg:grid-cols-5">
          {league.clubs.map((c) => (
            <button key={c.id} onClick={() => pick(c.id)} className={`flex flex-col items-center gap-2 rounded-lg border p-4 text-lg active:bg-white/20 ${c.id === current ? 'border-white bg-white/15' : 'border-white/25 bg-white/5'}`}>
              <Badge id={c.id} size={48} />{c.short}
            </button>
          ))}
        </div>
        <div className="pt-6 text-center"><button className="btn btn-lg border-white bg-transparent text-white" onClick={back}>Back</button></div>
      </div>
    </main>
  );
}
