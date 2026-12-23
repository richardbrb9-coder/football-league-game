export type Pattern = 'plain' | 'stripes' | 'half' | 'sash' | 'sleeves';
export interface Club {
  id: string; name: string; short: string; code: string; ground: string;
  /** badge colours: main, second, lettering */
  colours: [string, string, string]; pattern: Pattern;
  manager: string;
  /** small lift or drag from the manager, judged from their record: -0.06 to +0.08 */
  touch: number;
}
export interface League { id: string; name: string; clubs: Club[]; rivals: [string, string][] }

const c = (id: string, name: string, short: string, code: string, ground: string,
  colours: [string, string, string], pattern: Pattern, manager: string, touch: number): Club =>
  ({ id, name, short, code, ground, colours, pattern, manager, touch });

export const PREMIER_LEAGUE: League = {
  id: 'eng-1',
  name: 'Premier League',
  // Pairs that should not both be at home in the same round.
  rivals: [['mun', 'mci'], ['liv', 'eve'], ['ars', 'tot'], ['che', 'ful']],
  clubs: [
    c('ars', 'Arsenal', 'Arsenal', 'ARS', 'Emirates Stadium', ['#db0007', '#ffffff', '#ffffff'], 'sleeves', 'Mikel Arteta', 0.08),
    c('avl', 'Aston Villa', 'Villa', 'AVL', 'Villa Park', ['#670e36', '#95bfe5', '#ffffff'], 'sleeves', 'Unai Emery', 0.07),
    c('bou', 'Bournemouth', 'Bournemouth', 'BOU', 'Vitality Stadium', ['#c8102e', '#111111', '#ffffff'], 'stripes', 'Marco Rose', 0.02),
    c('bre', 'Brentford', 'Brentford', 'BRE', 'Gtech Community Stadium', ['#d20000', '#ffffff', '#111111'], 'stripes', 'Keith Andrews', 0),
    c('bha', 'Brighton', 'Brighton', 'BHA', 'Amex Stadium', ['#0057b8', '#ffffff', '#0a2269'], 'stripes', 'Fabian Hürzeler', 0.04),
    c('che', 'Chelsea', 'Chelsea', 'CHE', 'Stamford Bridge', ['#034694', '#034694', '#ffffff'], 'plain', 'Xabi Alonso', 0.06),
    c('cov', 'Coventry City', 'Coventry', 'COV', 'CBS Arena', ['#7cc4ee', '#ffffff', '#0a2269'], 'plain', 'Frank Lampard', 0),
    c('cry', 'Crystal Palace', 'Palace', 'CRY', 'Selhurst Park', ['#1b458f', '#c4122e', '#ffffff'], 'half', 'Thomas Frank', 0.02),
    c('eve', 'Everton', 'Everton', 'EVE', 'Hill Dickinson Stadium', ['#003399', '#003399', '#ffffff'], 'plain', 'David Moyes', 0.03),
    c('ful', 'Fulham', 'Fulham', 'FUL', 'Craven Cottage', ['#ffffff', '#111111', '#cc0000'], 'sleeves', 'Álvaro Arbeloa', 0),
    c('hul', 'Hull City', 'Hull', 'HUL', 'MKM Stadium', ['#f5971d', '#111111', '#ffffff'], 'stripes', 'Sergej Jakirović', 0),
    c('ips', 'Ipswich Town', 'Ipswich', 'IPS', 'Portman Road', ['#1d50a2', '#ffffff', '#ffffff'], 'sleeves', 'To be confirmed', 0),
    c('lee', 'Leeds United', 'Leeds', 'LEE', 'Elland Road', ['#ffffff', '#ffcd00', '#1d428a'], 'sash', 'Daniel Farke', 0.01),
    c('liv', 'Liverpool', 'Liverpool', 'LIV', 'Anfield', ['#c8102e', '#c8102e', '#ffffff'], 'plain', 'Andoni Iraola', 0.05),
    c('mci', 'Manchester City', 'Man City', 'MCI', 'Etihad Stadium', ['#6cabdd', '#6cabdd', '#0a2269'], 'plain', 'Enzo Maresca', 0.05),
    c('mun', 'Manchester United', 'Man Utd', 'MUN', 'Old Trafford', ['#da291c', '#111111', '#ffffff'], 'half', 'Mauricio Pochettino', 0.04),
    c('new', 'Newcastle United', 'Newcastle', 'NEW', "St James' Park", ['#111111', '#ffffff', '#1aa0d8'], 'stripes', 'Matthias Jaissle', 0.02),
    c('nfo', 'Nottingham Forest', 'Forest', 'NFO', 'City Ground', ['#dd0000', '#dd0000', '#ffffff'], 'plain', 'Oliver Glasner', 0.05),
    c('sun', 'Sunderland', 'Sunderland', 'SUN', 'Stadium of Light', ['#eb172b', '#ffffff', '#111111'], 'stripes', 'Régis Le Bris', 0.03),
    c('tot', 'Tottenham Hotspur', 'Spurs', 'TOT', 'Tottenham Hotspur Stadium', ['#ffffff', '#132257', '#132257'], 'half', 'Roberto De Zerbi', 0.03),
  ],
};
