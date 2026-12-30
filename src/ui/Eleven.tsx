import { useRef, useState } from 'react';
import { autoPick, energyOn, feeling, nextMatch, places, shapeOf, sheet, stars, verdict, worth } from '../engine/manage';
import { Game } from '../engine/season';
import { player, Player, Position, SQUADS } from '../engine/squads';

const POSITION: Record<Position, string> = { GK: 'Goalkeeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' };
/** How each part of the pitch is laid out, from the front. */
const ROWS = { '4-2-3-1': [1, 3, 2, 4, 1], '4-3-3': [3, 3, 4, 1] };
const FEELING = { Fresh: '#14803c', OK: '#c77700', Tired: '#e3131b' };

function Stars({ p, dark }: { p: Player; dark?: boolean }) {
  const n = stars(p);
  return <span role="img" aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} className="whitespace-nowrap leading-none tracking-tight"><span className={dark ? 'text-black' : 'text-[#f0a800]'}>{'★'.repeat(n)}</span><span className="opacity-30">{'★'.repeat(5 - n)}</span></span>;
}
function Energy({ value }: { value: number }) {
  const how = feeling(value);
  return <span role="img" aria-label={how} className="block h-1.5 w-full overflow-hidden rounded-full bg-black/25"><span className="block h-full rounded-full" style={{ width: `${Math.max(6, value)}%`, background: FEELING[how] }} /></span>;
}

const count = (n: number, one: string, many: string) => (n === 0 ? null : `${n} ${n === 1 ? one : many}`);
/** Why the team is weaker, naming only things that really count against it. */
export const reasons = (s: { tired: number; wrong: number }) =>
  [count(s.tired, 'tired player', 'tired players'), count(s.wrong, 'player out of position', 'players out of position')].filter(Boolean).join(', ');

/** Choosing the team: tap one player, then another, to swap them. */
export function Eleven({ game, pick }: { game: Game; pick: (eleven: number[]) => void }) {
  const [chosen, choose] = useState<number | null>(null);
  const [said, say] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const pitch = useRef<HTMLDivElement>(null);
  const { eleven } = game.manage!;
  const club = game.followed;
  const need = places(club);
  const now = sheet(game);
  const date = nextMatch(game)?.date;
  const energy = (id: number) => energyOn(game.manage!, id, date);
  const locked = game.live !== null;

  const tap = (id: number) => {
    if (locked) return;
    const playing = (x: number) => eleven.includes(x);
    if (chosen === id) { choose(null); return; }
    if (chosen === null || (!playing(chosen) && !playing(id))) {
      choose(id);
      // On a phone the pitch and the list do not fit on the screen together.
      if (matchMedia('(orientation: portrait)').matches) (playing(id) ? list : pitch).current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    pick(eleven.map((x) => (x === id ? chosen : x === chosen ? id : x)));
    const [on, off] = playing(chosen) ? [id, chosen] : [chosen, id];
    say(playing(id) && playing(chosen) ? `${player(id)!.name} and ${player(chosen)!.name} swap places` : `${player(on)!.name} in, ${player(off)!.name} out`);
    choose(null);
  };

  const spot = chosen === null ? -1 : eleven.indexOf(chosen);
  const others = SQUADS[club].players.filter((p) => !eleven.includes(p.id))
    .sort((a, b) => (spot >= 0 ? Number(b.pos === need[spot]) - Number(a.pos === need[spot]) || worth(b, need[spot], energy(b.id)) - worth(a, need[spot], energy(a.id))
      : ['GK', 'DF', 'MF', 'FW'].indexOf(a.pos) - ['GK', 'DF', 'MF', 'FW'].indexOf(b.pos) || worth(b, b.pos, energy(b.id)) - worth(a, a.pos, energy(a.id))));
  const hint = locked ? 'Your team is playing. You can change it after this round.'
    : chosen === null ? said || 'Tap a player, then tap another to swap them.'
    : `Now tap who to swap with ${player(chosen)!.name}.`;

  // The line-up runs from the goalkeeper forwards; the pitch is drawn from the forwards back.
  let end = 11;
  const rows = ROWS[shapeOf(club)].map((n) => { end -= n; return eleven.slice(end, end + n).map((id, i) => ({ id, place: need[end + i] })); });

  return (
    <div className="mx-auto max-w-5xl px-2 pb-6 sm:px-4">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 py-2 sm:justify-between">
        <p className="text-center text-lg leading-tight sm:text-left"><b className={now.edge < -0.07 ? 'text-accent' : now.edge > 0.07 ? 'text-success' : ''}>{verdict(now.edge)}</b><span className="block text-base">{reasons(now) || `Playing ${shapeOf(club)}`}</span></p>
        <button className="btn btn-lg btn-primary" disabled={locked} onClick={() => { choose(null); say('Your assistant has picked the best team for this match.'); pick(autoPick(club, energy)); }}>Pick for me</button>
      </div>
      <p aria-live="polite" className="min-h-7 pb-2 text-center text-base sm:text-lg">{hint}</p>
      <div className="grid gap-4 landscape:grid-cols-[3fr_2fr]">
        <div ref={pitch} className="grass flex scroll-mt-2 flex-col justify-between gap-2 rounded-lg px-1 py-2 sm:px-3">
          {rows.map((row, i) => (
            <div key={i} className="flex justify-around gap-1">
              {row.map(({ id, place }) => {
                const p = player(id)!, wrong = p.pos !== place;
                return (
                  <button key={id} onClick={() => tap(id)} aria-pressed={chosen === id} disabled={locked}
                    className={`flex min-h-16 w-[23.5%] max-w-36 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-center ${chosen === id ? 'bg-[#ffe25a] text-black' : 'bg-white text-neutral'} ${wrong ? 'outline-3 outline-accent' : ''}`}>
                    <span className="w-full text-xs leading-tight font-semibold [overflow-wrap:anywhere] sm:text-base">{p.name}</span>
                    <span className="text-xs sm:text-base"><Stars p={p} dark={chosen === id} /></span>
                    <Energy value={energy(id)} />
                    {wrong && <span className="text-xs leading-none font-semibold text-accent">{POSITION[p.pos]}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div ref={list} className="scroll-mt-2 landscape:relative">
          <div className="landscape:absolute landscape:inset-0 landscape:overflow-y-auto">
            <h3 className="pb-1 text-xl font-semibold text-primary">{spot >= 0 ? `Swap ${player(chosen!)!.name} for` : 'Not starting'}</h3>
            <ul>
              {others.map((p) => (
                <li key={p.id} className="border-b border-base-300">
                  <button onClick={() => tap(p.id)} aria-pressed={chosen === p.id} disabled={locked} className={`flex min-h-14 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left ${chosen === p.id ? 'bg-[#ffe25a] text-black' : ''}`}>
                    <span className="min-w-0 flex-1 text-lg leading-tight">{p.name}<span className="block text-sm opacity-80">{POSITION[p.pos]}{now.subs.includes(p.id) ? ', substitute' : ''}</span></span>
                    <span className="text-base"><Stars p={p} dark={chosen === p.id} /></span>
                    <span className="w-14 text-center text-sm">{feeling(energy(p.id))}<Energy value={energy(p.id)} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
