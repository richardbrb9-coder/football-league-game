import { Rng, shuffle } from './rng';

export interface Slot { date: string; time: string }
/** One matchday on the calendar. European ones hold no league games. */
export interface Matchday { europe: boolean; slots: Slot[]; /** the last European midweek was days ago, so clubs who played in it kick off late */ after: boolean }

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** A kick-off, as days from the Saturday and a time. */
type Kick = [day: number, time: string];
export interface Calendar {
  /** weekends with no league games (international breaks, cups, Christmas), counted from the opening one, 0 */
  off: number[];
  /** league rounds are played on the Tuesday and Wednesday after these weekends */
  midweek: number[];
  /** the weekend of the final round */
  last: number;
  games: number;
  weekend: Kick[];
  /** used instead of a weekend's late Saturday game, never next to a midweek round */
  friday?: Kick; monday?: Kick;
  midweekTimes: [string, string];
  /** everyone kicks off together on the final day */
  finale: Kick;
}

const many = (n: number, k: Kick): Kick[] => Array.from({ length: n }, () => k);

export const CALENDARS = {
  england: {
    off: [5, 6, 12, 20, 25, 31, 35, 39], midweek: [14, 19, 22, 24, 38], last: 40, games: 10,
    weekend: [[0, '12:30'], ...many(4, [0, '15:00']), [0, '17:30'], ...many(2, [1, '14:00']), [1, '16:30'], [0, '20:00']],
    friday: [-1, '20:00'], monday: [2, '20:00'], midweekTimes: ['19:30', '20:15'], finale: [1, '16:00'],
  },
  spain: {
    off: [5, 6, 12, 18, 31], midweek: [3, 35], last: 40, games: 10,
    weekend: [[0, '14:00'], [0, '16:15'], [0, '18:30'], [0, '18:30'], [0, '21:00'], [1, '14:00'], [1, '16:15'], [1, '18:30'], [1, '21:00'], [0, '14:00']],
    friday: [-1, '21:00'], monday: [2, '21:00'], midweekTimes: ['19:00', '21:30'], finale: [1, '21:00'],
  },
  italy: {
    off: [5, 6, 12, 31], midweek: [9], last: 40, games: 10,
    weekend: [[0, '15:00'], [0, '15:00'], [0, '18:00'], [0, '20:45'], [1, '12:30'], [1, '15:00'], [1, '15:00'], [1, '18:00'], [1, '20:45'], [0, '18:00']],
    friday: [-1, '20:45'], monday: [2, '20:45'], midweekTimes: ['18:30', '20:45'], finale: [1, '20:45'],
  },
  germany: {
    off: [0, 5, 6, 12, 18, 19, 31], midweek: [20], last: 39, games: 9,
    weekend: [...many(5, [0, '15:30']), [0, '18:30'], [1, '15:30'], [1, '17:30'], [1, '19:30']],
    friday: [-1, '20:30'], midweekTimes: ['18:30', '20:30'], finale: [0, '15:30'],
  },
  france: {
    off: [5, 6, 12, 18, 19, 31], midweek: [], last: 39, games: 9,
    weekend: [[0, '17:00'], [0, '19:00'], [0, '21:00'], [1, '15:00'], ...many(3, [1, '17:15']), [1, '20:45'], [0, '17:00']],
    friday: [-1, '20:45'], midweekTimes: ['19:00', '21:00'], finale: [0, '21:00'],
  },
  netherlands: {
    off: [5, 6, 12, 18, 19, 31], midweek: [], last: 39, games: 9,
    weekend: [[0, '16:30'], [0, '18:45'], [0, '20:00'], [0, '21:00'], [1, '12:15'], ...many(2, [1, '14:30']), [1, '16:45'], [0, '18:45']],
    friday: [-1, '20:00'], midweekTimes: ['18:45', '21:00'], finale: [1, '14:30'],
  },
} satisfies Record<string, Calendar>;

/** European midweeks follow these weekends: 8 league phase rounds, then two legs each of the
 *  play-offs, last 16, quarter-finals and semi-finals. The finals come after every league has finished. */
const EUROPE = [2, 7, 8, 10, 13, 15, 21, 23, 25, 26, 28, 29, 33, 34, 36, 37];
const FINALS = 40;

/** Opening Saturday: the one falling on 16-22 August. */
function openingSaturday(year: number): number {
  let t = Date.UTC(year, 7, 16);
  while (new Date(t).getUTCDay() !== 6) t += DAY;
  return t;
}

/** Every matchday of the season in order, each with its kick-offs in time order. */
export function seasonDays(year: number, r: Rng, cal: Calendar): Matchday[] {
  const first = openingSaturday(year);
  const days: Matchday[] = [];
  // Nobody plays on Christmas Eve or Christmas Day.
  const slot = (t: number, time: string): Slot => {
    const d = iso(t);
    return { date: /-12-2[45]$/.test(d) ? d.slice(0, 8) + '26' : d, time };
  };
  const add = (slots: Slot[], europe = false, after = false) =>
    days.push({ europe, after, slots: slots.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) });
  const busy = new Set([...cal.midweek, ...EUROPE]);

  for (let week = 0; week <= FINALS; week++) {
    let sat = first + week * 7 * DAY;
    // A Christmas weekend slides on to start on Boxing Day.
    while (/-12-2[45]$/.test(iso(sat))) sat += DAY;
    const after = EUROPE.includes(week - 1);
    const at = ([day, time]: Kick) => slot(sat + day * DAY, time);
    if (week === cal.last) add(Array.from({ length: cal.games }, () => at(cal.finale)), false, after);
    else if (week < cal.last && !cal.off.includes(week)) {
      // A Friday or a Monday game, never both, and neither next to a midweek round.
      const roll = r();
      const friday = cal.friday && !busy.has(week - 1) && (week === 0 || roll < 0.4);
      const monday = !friday && cal.monday && !busy.has(week) && roll > 0.55;
      const usual = cal.weekend.slice(0, -1);
      add([...usual, friday ? cal.friday! : monday ? cal.monday! : cal.weekend.at(-1)!].map(at), false, after);
    }
    const tue = sat + 3 * DAY;
    if (cal.midweek.includes(week)) {
      const half = cal.games / 2;
      const [early, late] = cal.midweekTimes;
      const times = shuffle(Array.from({ length: Math.ceil(half) }, (_, i) => (i % 2 ? late : early)), r);
      add([...times.map((x) => slot(tue, x)), ...times.slice(0, Math.floor(half)).map((x) => slot(tue + DAY, x))]);
    }
    if (EUROPE.includes(week)) add([slot(tue, '20:00'), slot(tue + DAY, '20:00'), slot(tue + 2 * DAY, '20:00')], true);
    // The Europa League final on the Wednesday, the Champions League final on the Saturday.
    if (week === FINALS) add([slot(sat + 4 * DAY, '20:00'), slot(sat + 7 * DAY, '20:00')], true);
  }
  return days;
}
