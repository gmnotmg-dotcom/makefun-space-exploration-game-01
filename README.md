# Starfall Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/gmnotmg-dotcom/makefun-space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/gmnotmg-dotcom/makefun-space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Starfall Survey** is an original browser space exploration game built for the make.fun bounty
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

You fly the survey ship **Kestrel-7** through the uncharted **Vireo system**. Six planets orbit
the star Vireo — scorched Cinder, ringed gas giant Tethys, ocean world Mirell, dune-covered
Karg, ice-bound Fenrir and ringed Halo — plus two anomalies: the silent derelict *Meridian*
and Comet Longtail. Fly to each one and hold **E** to scan it; every survey adds to your
discovery log and pays out resources: DATA, helium-3, ore and bio samples.

**The tension is fuel and hull.** Thrust burns fuel; the star burns your hull if you fly too
close (worse during solar flares), and the asteroid belt bites. Scanning gas giant Tethys
tops the tanks right up, mining belt rocks pays ore, and Outpost Kestrel trades 5 ore for
40 fuel. Survey all eight targets to complete the survey — run out of fuel or hull first,
and Kestrel-7 is lost among the stars she came to map.

One survey takes a few minutes. Your best score is kept in the browser.

## How to play

| Input | Does |
| --- | --- |
| WASD / arrow keys | Thrust |
| Click the star map | Set a course — the ship steers there on its own |
| Hold E | Scan a planet or anomaly, mine an asteroid, refuel at the outpost |
| Space / click | Launch, or fly again |
| P / Esc | Pause |

## Running it

No build step, no network. Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts   # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome.

## Layout

- `game/index.html` — the page; loads the game from `game/src/`.
- `game/src/config.js` — tuning numbers, the Vireo system (planets, anomalies, belt), colours.
- `game/src/random.js` — seeded random numbers, so `?seed=N` replays the same system.
- `game/src/world.js` — the rules: flight, orbits, scanning, mining, fuel, hull, flares, the log, win/lose.
- `game/src/render.js` — drawing only: star system, ship, HUD with resource figures, discovery log, screens.
- `game/src/input.js` — keyboard and pointer input, queued for the loop.
- `game/src/shots.js` — the `?shot=start|play|end` scenes (a real autopilot plays the rules).
- `game/src/main.js` — boot and the one game loop, plus tiny synthesized sounds.
- `main.ts` — the make.fun hand-in: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — real renders of this game in a browser (start, play, end).

## License

MIT — see [LICENSE](LICENSE).
