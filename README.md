# Football League

## ▶ [Play the game](https://richardbrb9-coder.github.io/football-league-game/)

https://richardbrb9-coder.github.io/football-league-game/

To install it on an Android tablet, open the link in Chrome, tap the three-dot menu, then "Add to Home screen" or "Install app".

A simulated football league game for tablets, for family use only. Pick a league, follow a team from August to May, simulate each round in 16 seconds, and carry on season after season. The leagues are the Premier League, La Liga, Serie A, Bundesliga, Ligue 1 and Eredivisie, and the best clubs also play in the Champions League and Europa League. Each league keeps its own saved game.

You can also manage a club: pick the eleven players for every match, using stars for ability and a bar for energy. Tired players and players out of position make the team weaker, and the team you pick changes the results. "Pick for me" lets an assistant choose. Managing has its own saved game in each league, so a followed season is never touched.

Installs from the browser and works offline. The game is saved on the device.

- `npm run dev` starts it locally
- `npm test` checks the fixtures, calendar and results
- `npm run build` then `node scripts/check.mjs`, `node scripts/check-watch.mjs`, `node scripts/check-phone.mjs` and `node scripts/check-manage.mjs` play the built game in Chrome at tablet and phone sizes

How much team picking matters is set by `TUNE` in `src/engine/manage.ts`, and `src/engine/manage.test.ts` plays whole seasons to check it. The Premier League is in `src/engine/clubs.ts`, the other leagues and the visiting European clubs in `src/engine/clubs-europe.ts`, and the European competitions in `src/engine/europe.ts`. Pushing to `main` publishes to GitHub Pages.

## Updating squads

Download `https://fantasy.premierleague.com/api/bootstrap-static/` and `https://fantasy.premierleague.com/api/fixtures/`, then run `node scripts/import-squads.mjs bootstrap-static.json fixtures.json`. Managers are in `src/engine/clubs.ts`. Last updated 23 December 2026.

Every other club's squad, shirt numbers and manager come from its English Wikipedia page, also on 23 December 2026, and are in `src/data/squads-europe.json`. Starts and goals are from Wikipedia's season pages where those exist; for other clubs, line-ups are estimated from shirt numbers. A club's strength mixes this season's goal difference with an estimate of its usual level.

35 clubs from other countries fill the European places. They are the ones who reached the group or league phase of the two competitions most often in the ten seasons from 2016 to 2026, leaving out Russian clubs, who have been banned since 2022.

Badge pictures come from Wikipedia, 1000logos.net and football-logos.cc. `node scripts/badges.mjs <folder>` turns original logo files into the small badges the game uses. Club and league badges are the property of their owners and are here for private family use only.

Crowd cheers and ambience are edited from [Free Crowd Cheering Sounds](https://opengameart.org/content/free-crowd-cheering-sounds) by Gregor Quendel, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The oohs, ahhs, boos and whistles were synthesised for this game.
