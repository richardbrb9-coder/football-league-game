import { CALENDARS, Calendar } from './calendar';
export interface Club {
  id: string; name: string; short: string; code: string; ground: string;
  /** shirt colours: main, then the one used if the other team looks alike */
  colours: [string, string];
  manager: string;
  /** small lift or drag from the manager, judged from their record: -0.06 to +0.08 */
  touch: number;
  /** strength at the start of a new game. Premier League clubs have theirs worked out from the squad data. */
  start?: number;
}
export interface League {
  id: string; name: string; country: string; clubs: Club[]; rivals: [string, string][]; calendar: Calendar;
  /** the usual strength of its clubs, on the scale where the Premier League is 0.15 */
  level: number;
}

export const c = (id: string, name: string, short: string, code: string, ground: string,
  colours: [string, string], manager: string, touch: number, start?: number): Club =>
  ({ id, name, short, code, ground, colours, manager, touch, start });

export const PREMIER_LEAGUE: League = {
  id: 'eng-1',
  name: 'Premier League',
  country: 'England',
  calendar: CALENDARS.england,
  level: 0.15,
  // Pairs that should not both be at home in the same round.
  rivals: [['mun', 'mci'], ['liv', 'eve'], ['ars', 'tot'], ['che', 'ful']],
  clubs: [
    c('ars', 'Arsenal', 'Arsenal', 'ARS', 'Emirates Stadium', ['#db0007', '#ffffff'], 'Mikel Arteta', 0.08),
    c('avl', 'Aston Villa', 'Villa', 'AVL', 'Villa Park', ['#670e36', '#95bfe5'], 'Unai Emery', 0.07),
    c('bou', 'Bournemouth', 'Bournemouth', 'BOU', 'Vitality Stadium', ['#c8102e', '#111111'], 'Marco Rose', 0.02),
    c('bre', 'Brentford', 'Brentford', 'BRE', 'Gtech Community Stadium', ['#d20000', '#ffffff'], 'Keith Andrews', 0),
    c('bha', 'Brighton', 'Brighton', 'BHA', 'Amex Stadium', ['#0057b8', '#ffffff'], 'Fabian Hürzeler', 0.04),
    c('che', 'Chelsea', 'Chelsea', 'CHE', 'Stamford Bridge', ['#034694', '#034694'], 'Xabi Alonso', 0.06),
    c('cov', 'Coventry City', 'Coventry', 'COV', 'CBS Arena', ['#7cc4ee', '#ffffff'], 'Frank Lampard', 0),
    c('cry', 'Crystal Palace', 'Palace', 'CRY', 'Selhurst Park', ['#1b458f', '#c4122e'], 'Thomas Frank', 0.02),
    c('eve', 'Everton', 'Everton', 'EVE', 'Hill Dickinson Stadium', ['#003399', '#003399'], 'David Moyes', 0.03),
    c('ful', 'Fulham', 'Fulham', 'FUL', 'Craven Cottage', ['#ffffff', '#111111'], 'Álvaro Arbeloa', 0),
    c('hul', 'Hull City', 'Hull', 'HUL', 'MKM Stadium', ['#f5971d', '#111111'], 'Sergej Jakirović', 0),
    c('ips', 'Ipswich Town', 'Ipswich', 'IPS', 'Portman Road', ['#1d50a2', '#ffffff'], 'To be confirmed', 0),
    c('lee', 'Leeds United', 'Leeds', 'LEE', 'Elland Road', ['#ffffff', '#ffcd00'], 'Daniel Farke', 0.01),
    c('liv', 'Liverpool', 'Liverpool', 'LIV', 'Anfield', ['#c8102e', '#c8102e'], 'Andoni Iraola', 0.05),
    c('mci', 'Manchester City', 'Man City', 'MCI', 'Etihad Stadium', ['#6cabdd', '#6cabdd'], 'Enzo Maresca', 0.05),
    c('mun', 'Manchester United', 'Man Utd', 'MUN', 'Old Trafford', ['#da291c', '#111111'], 'Mauricio Pochettino', 0.04),
    c('new', 'Newcastle United', 'Newcastle', 'NEW', "St James' Park", ['#111111', '#ffffff'], 'Matthias Jaissle', 0.02),
    c('nfo', 'Nottingham Forest', 'Forest', 'NFO', 'City Ground', ['#dd0000', '#dd0000'], 'Oliver Glasner', 0.05),
    c('sun', 'Sunderland', 'Sunderland', 'SUN', 'Stadium of Light', ['#eb172b', '#ffffff'], 'Régis Le Bris', 0.03),
    c('tot', 'Tottenham Hotspur', 'Spurs', 'TOT', 'Tottenham Hotspur Stadium', ['#ffffff', '#132257'], 'Roberto De Zerbi', 0.03),
  ],
};
