import { useRef } from 'react';
import { CUPS } from '../engine/europe';
import { Game } from '../engine/season';
import { clubs, leagueOf } from '../store';
import { Badge, Heading, LeagueBadge } from './bits';

export function More({ game, reset, change, swap }: { game: Game; reset: () => void; change: () => void; /** to managing a club, or back to following a team */ swap: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <section className="mx-auto max-w-3xl px-4 pb-6">
      <Heading>Past champions</Heading>
      {game.history.length === 0 ? <p className="py-6 text-center text-lg">Finish this season to crown the first champions.</p> : (
        <ul>{[...game.history].reverse().map((h) => (
          <li key={h.season} className="border-b border-base-300 py-3 text-lg">
            <div className="flex items-center gap-4">
            <span className="w-24 opacity-80">Season {h.season}</span><Badge id={h.club} size={28} /><span className="flex-1">{clubs.get(h.club)!.name}</span><b>{h.points} pts</b></div>
            {(['cl', 'el'] as const).map((cup) => h[cup] && (
              <div key={cup} className="flex items-center gap-4 pt-1.5 text-base"><span className="hidden w-24 sm:block" /><LeagueBadge id={cup} size={28} /><span className="flex-1">{CUPS[cup].name}: {clubs.get(h[cup]!)!.name}</span></div>))}
          </li>))}
        </ul>
      )}
      <Heading>Your game</Heading>
      <p className="py-5 text-center text-lg">{leagueOf(game).name}, season {game.season}{game.manage ? `, managing ${clubs.get(game.followed)!.name}` : ''}. The game saves itself on this device as you play.</p>
      <div className="flex flex-wrap justify-center gap-3"><button className="btn btn-lg btn-primary" onClick={swap}>{game.manage ? 'Follow a team' : 'Manage a club'}</button><button className="btn btn-lg btn-outline btn-primary" onClick={change}>Change league</button><button className="btn btn-lg btn-outline btn-accent" onClick={() => dialog.current?.showModal()}>Start again</button></div>
      <p className="pt-10 text-center text-sm opacity-75">Crowd recordings by Gregor Quendel, <a className="underline" href="https://opengameart.org/content/free-crowd-cheering-sounds">Free Crowd Cheering Sounds</a>, <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, shortened for this game.</p>
      <dialog ref={dialog} className="modal">
        <div className="modal-box text-center">
          <h3 className="text-2xl font-semibold">Start again from season 1?</h3>
          <p className="py-4 text-lg">This wipes your {leagueOf(game).name} results and past champions{game.manage ? ' as a manager, and you pick a club again' : ''}. Your other games are kept.</p>
          <form method="dialog" className="flex justify-center gap-3"><button className="btn btn-lg">Keep my game</button><button className="btn btn-lg btn-accent" onClick={reset}>Wipe and start again</button></form>
        </div>
      </dialog>
    </section>
  );
}
