import { Rng, shuffle } from './rng';

export interface Slot { date: string; time: string }

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Weekends with no league games (international breaks and cup weekends), counted from the opening one. */
const WEEKENDS_OFF = new Set([5, 6, 12, 20, 25, 31, 35, 39]);
/** Midweek rounds are played on the Tuesday and Wednesday after these weekends. */
const MIDWEEK_AFTER = new Set([14, 19, 22, 24, 38]);
const LAST_WEEK = 40;

/** Opening Saturday: the one falling on 16-22 August. */
function openingSaturday(year: number): number {
  let t = Date.UTC(year, 7, 16);
  while (new Date(t).getUTCDay() !== 6) t += DAY;
  return t;
}

/** 38 rounds of 10 kick-off slots, each round in time order. */
export function seasonSlots(year: number, r: Rng): Slot[][] {
  const first = openingSaturday(year);
  const rounds: Slot[][] = [];
  // Nobody plays on Christmas Eve or Christmas Day.
  const slot = (t: number, time: string): Slot => {
    const d = iso(t);
    return { date: /-12-2[45]$/.test(d) ? d.slice(0, 8) + '26' : d, time };
  };
  const add = (slots: Slot[]) =>
    rounds.push(slots.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));

  for (let week = 0; week <= LAST_WEEK; week++) {
    let sat = first + week * 7 * DAY;
    // A Christmas weekend slides on to start on Boxing Day.
    while (/-12-2[45]$/.test(iso(sat))) sat += DAY;
    if (week === LAST_WEEK) {
      add(Array.from({ length: 10 }, () => slot(sat + DAY, '16:00')));
      continue;
    }
    if (!WEEKENDS_OFF.has(week)) {
      // A Friday or a Monday game, never both, and neither next to a midweek round.
      const roll = r();
      const friday = week === 0 || (roll < 0.35 && !MIDWEEK_AFTER.has(week - 1));
      const monday = !friday && roll > 0.6 && !MIDWEEK_AFTER.has(week);
      const slots = [
        slot(sat, '12:30'), slot(sat, '15:00'), slot(sat, '15:00'), slot(sat, '15:00'),
        slot(sat, '15:00'), slot(sat, '17:30'), slot(sat + DAY, '14:00'), slot(sat + DAY, '14:00'),
        slot(sat + DAY, '16:30'),
      ];
      slots.push(friday ? slot(sat - DAY, '20:00') : monday ? slot(sat + 2 * DAY, '20:00') : slot(sat, '20:00'));
      add(slots);
    }
    if (MIDWEEK_AFTER.has(week)) {
      const tue = sat + 3 * DAY;
      const times = shuffle(['19:30', '19:30', '19:30', '20:15', '20:15'], r);
      add([...times.map((x) => slot(tue, x)), ...times.map((x) => slot(tue + DAY, x))]);
    }
  }
  return rounds;
}
