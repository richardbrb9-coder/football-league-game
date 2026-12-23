# Football League

## ▶ [Play the game](https://richardbrb9-coder.github.io/football-league-game/)

https://richardbrb9-coder.github.io/football-league-game/

To install it on an Android tablet, open the link in Chrome, tap the three-dot menu, then "Add to Home screen" or "Install app".

A simulated football league game for tablets, for family use only. Follow a team from August to May, simulate each round in 16 seconds, and carry on season after season. Installs from the browser and works offline. The game is saved on the device.

- `npm run dev` starts it locally
- `npm test` checks the fixtures, calendar and results
- `npm run build` then `node scripts/check.mjs`, `node scripts/check-watch.mjs` and `node scripts/check-phone.mjs` play the built game in Chrome at tablet and phone sizes

Clubs live in `src/engine/clubs.ts`, in a `League` object so more leagues can be added. Pushing to `main` publishes to GitHub Pages.

## Updating squads

Download `https://fantasy.premierleague.com/api/bootstrap-static/` and `https://fantasy.premierleague.com/api/fixtures/`, then run `node scripts/import-squads.mjs bootstrap-static.json fixtures.json`. Managers are in `src/engine/clubs.ts`. Last updated 23 December 2026.

Club badges are the property of their clubs and are here for private family use only.

Crowd cheers and ambience are edited from [Free Crowd Cheering Sounds](https://opengameart.org/content/free-crowd-cheering-sounds) by Gregor Quendel, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The oohs, ahhs, boos and whistles were synthesised for this game.
