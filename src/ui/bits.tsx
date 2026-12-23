import { useId } from 'react';
import { CUPS } from '../engine/europe';
import { leagueById } from '../engine/leagues';
import { Match, View } from '../engine/season';
import { clubs } from '../store';

const at = (iso: string) => new Date(iso + 'T12:00:00Z');
const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o });
  return (iso: string) => f.format(at(iso));
};
export const weekday = fmt({ weekday: 'short' });
export const dayMonth = fmt({ day: 'numeric', month: 'short' });
export const longDate = (iso: string) => `${fmt({ weekday: 'long' })(iso)} ${fmt({ day: 'numeric', month: 'long' })(iso)}`;

const BADGES = import.meta.glob<string>('../assets/badges/*.webp', { eager: true, import: 'default' });

/** A club's badge, or a shield in its colours if there is no picture of it. */
export function Badge({ id, size = 32 }: { id: string; size?: number }) {
  const src = BADGES[`../assets/badges/${id}.webp`];
  const clip = useId();
  if (src) return <img src={src} alt="" width={size} height={size} className={`badge-${id} shrink-0`} draggable={false} />;
  const { colours: [main, trim], code } = clubs.get(id)!;
  return (
    <svg viewBox="-4 0 48 48" width={size} height={size} className="shrink-0" aria-hidden>
      <clipPath id={clip}><path d="M2 3h36v22c0 10-9 16-18 20C11 41 2 35 2 25z" /></clipPath>
      <g clipPath={`url(#${clip})`}><rect width="40" height="48" fill={main} /><rect y="14" width="40" height="15" fill={trim} /></g>
      <text x="20" y="25.6" textAnchor="middle" fontSize="12" fontWeight="700" fill={/^#[c-f].[c-f]/.test(trim) ? '#111' : '#fff'}>{code}</text>
      <path d="M2 3h36v22c0 10-9 16-18 20C11 41 2 35 2 25z" fill="none" stroke="#0006" />
    </svg>
  );
}

const LEAGUE_BADGES = import.meta.glob<string>('../assets/leagues/*.webp', { eager: true, import: 'default' });

/** Logo of a league, or of the Champions League ('cl') or Europa League ('el'); its initials if there is no picture of it. */
export function LeagueBadge({ id, size = 32 }: { id: string; size?: number }) {
  const src = LEAGUE_BADGES[`../assets/leagues/${id}.webp`];
  if (src) return <img src={src} alt="" width={size} height={size} className={`league-${id} shrink-0 object-contain`} style={{ width: size, height: size }} draggable={false} />;
  const initials = (id === 'cl' || id === 'el' ? CUPS[id] : leagueById(id)).name.split(' ').map((w) => w[0]).join('');
  return <span className="grid shrink-0 place-items-center rounded-full bg-primary font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden>{initials}</span>;
}

/** Kick-off time, or the score: black while in play, red once finished. */
export function Score({ m, v }: { m: Match; v: View }) {
  if (v.status === 'fixture') {
    return <span className="w-16 shrink-0 sm:w-18 text-center lg:w-24 text-sm leading-tight opacity-80 sm:text-base">{weekday(m.date)}<br />{m.time}</span>;
  }
  const live = v.status === 'live';
  return (
    <span key={live ? v.home + v.away : 'done'}
      className={`w-16 shrink-0 sm:w-18 rounded-md lg:w-24 bg-white py-1 text-center leading-none ${live ? 'text-black' : 'text-accent'} ${live && v.lastGoal ? 'goal' : ''}`}>
      <span className="block text-xl font-bold tabular-nums">{v.home} - {v.away}</span>
      <span className="text-sm font-medium tabular-nums">{live ? `${v.minute}'` : m.pens ? `${m.pens[0]}-${m.pens[1]} pens` : 'FT'}</span>
    </span>
  );
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <><h2 className="py-3 text-center text-2xl font-medium uppercase tracking-wide">{children}</h2><div className="rule" /></>;
}

const PATHS = {
  scores: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 6 4 3-1.5 4.6h-5L8 11l4-3Zm0 0V2.5M16 11l5.5-1M14.500 15.600l3.500 4.400M9.500 15.600 6 20M8 11 2.500 10',
  table: 'M9 5h12M9 12h12M9 19h12M3.500 5h1.500M3.500 12h1.500M3.500 19h1.500',
  team: 'M12 2 4 5v7c0 5 4 8 8 10 4-2 8-5 8-10V5l-8-3Zm0 0v20',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
} as const;
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>;
}
