import { useId } from 'react';
import { clubs } from '../store';
import { Match, View } from '../engine/season';

const at = (iso: string) => new Date(iso + 'T12:00:00Z');
const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o });
  return (iso: string) => f.format(at(iso));
};
export const weekday = fmt({ weekday: 'short' });
export const dayMonth = fmt({ day: 'numeric', month: 'short' });
export const longDate = (iso: string) => `${fmt({ weekday: 'long' })(iso)} ${fmt({ day: 'numeric', month: 'long' })(iso)}`;

export function Badge({ id, size = 32 }: { id: string; size?: number }) {
  const c = clubs.get(id)!;
  const clip = useId();
  const [main, second, ink] = c.colours;
  return (
    <svg viewBox="0 0 40 46" width={size} height={size * 1.15} className="shrink-0" aria-hidden>
      <clipPath id={clip}><path d="M2 3h36v22c0 10-9 16-18 20C11 41 2 35 2 25z" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="40" height="46" fill={main} />
        {c.pattern === 'stripes' && [8, 22, 36].map((x) => <rect key={x} x={x - 2} width="7" height="46" fill={second} />)}
        {c.pattern === 'half' && <rect x="20" width="20" height="46" fill={second} />}
        {c.pattern === 'sash' && <path d="M0 0h12l28 32v14h-8L0 10z" fill={second} />}
        {c.pattern === 'sleeves' && <path d="M0 0h8v46H0zM32 0h8v46h-8z" fill={second} />}
        <rect y="14" width="40" height="15" fill={ink === '#ffffff' ? '#0009' : '#fffd'} />
        <text x="20" y="25.6" textAnchor="middle" fontSize="12" fontWeight="700" fill={ink === '#ffffff' ? '#fff' : ink}>{c.code}</text>
      </g>
      <path d="M2 3h36v22c0 10-9 16-18 20C11 41 2 35 2 25z" fill="none" stroke="#0a2269" strokeOpacity=".45" strokeWidth="1.5" />
    </svg>
  );
}

/** Kick-off time, or the score: black while in play, red once finished. */
export function Score({ m, v }: { m: Match; v: View }) {
  if (v.status === 'fixture') {
    return <span className="w-18 shrink-0 text-center lg:w-24 text-base leading-tight opacity-80">{weekday(m.date)}<br />{m.time}</span>;
  }
  const live = v.status === 'live';
  return (
    <span key={live ? v.home + v.away : 'done'}
      className={`w-18 shrink-0 rounded-md lg:w-24 bg-white py-1 text-center leading-none ${live ? 'text-black' : 'text-accent'} ${live && v.lastGoal ? 'goal' : ''}`}>
      <span className="block text-xl font-bold tabular-nums">{v.home} - {v.away}</span>
      <span className="text-sm font-medium tabular-nums">{live ? `${v.minute}'` : 'FT'}</span>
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
