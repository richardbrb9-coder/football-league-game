import { useEffect, useRef } from 'react';
import { Game, scorers, table } from '../engine/season';
import { Position, SQUADS } from '../engine/squads';
import { clubs, leagueOf } from '../store';
import { Badge } from './bits';

const GROUPS: [Position, string][] = [['GK', 'Goalkeepers'], ['DF', 'Defenders'], ['MF', 'Midfielders'], ['FW', 'Forwards']];

/** Pop-up with a club's manager, ground and squad. */
export function Club({ game, id, close, follow }: { game: Game; id: string; close: () => void; /** left out while managing, when the club cannot be changed */ follow?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const club = clubs.get(id)!;
  const goals = new Map(scorers(game, 'all').map((s) => [s.player, s.goals]));
  const place = table(game, leagueOf(game)).findIndex((r) => r.club === id) + 1;
  return (
    <dialog ref={ref} className="modal" onClose={close}>
      <div className="modal-box flex max-h-[88dvh] max-w-3xl flex-col p-0">
        <header className="sky flex items-center gap-3 p-3 text-white sm:gap-5 sm:p-5">
          <Badge id={id} size={52} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl leading-tight font-semibold sm:text-3xl">{club.name}</h2>
            <p className="text-sm opacity-90 sm:text-lg">Manager: {game.manage && id === game.followed ? 'You' : club.manager}</p>
            <p className="text-sm opacity-90 sm:text-lg">{club.ground}{game.round > 0 && place > 0 && `, position ${place}`}</p>
          </div>
          <div className="flex flex-col gap-2">
            {follow && id !== game.followed && place > 0 && <button className="btn btn-accent" onClick={() => { follow(); ref.current?.close(); }}>Follow</button>}
            <form method="dialog"><button className="btn w-full border-white bg-transparent text-white">Close</button></form>
          </div>
        </header>
        <div className="overflow-y-auto p-5">
          {GROUPS.map(([pos, title]) => (
            <section key={pos} className="pb-4">
              <h3 className="border-b border-base-300 pb-1 text-xl font-semibold text-primary">{title}</h3>
              <ul className="gap-x-8 sm:columns-2">
                {SQUADS[id].players.filter((p) => p.pos === pos).map((p) => (
                  <li key={p.id} className="flex break-inside-avoid justify-between gap-2 border-b border-base-300/60 py-1.5 text-lg">
                    <span>{p.full}</span>{goals.has(p.id) && <b className="whitespace-nowrap text-accent">{goals.get(p.id)} {goals.get(p.id) === 1 ? 'goal' : 'goals'}</b>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
    </dialog>
  );
}
