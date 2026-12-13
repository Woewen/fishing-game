# Dawn Catch 晨钓

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Woewen/fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Woewen/fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

An original fishing game for the make.fun "Make the best fishing game"
bounty. One lake, one day, fourteen species: cast from the dock at
first light, read the bobber, strike the plunge, and fight each fish
in on a tension meter — how much is your dawn worth?

The whole day is in view: a dawn sky that turns through morning to
dusk, fish shadows cruising under the surface, three spots along the
shore (Reed Shallows, Sunken Logs, Deep Channel), weather that bends
the bite, a quest board, a catch log to fill and a tackle shop whose
rods, lines and lures change the cast, the fight and the odds.

## How to play

| Key / mouse | Action |
| --- | --- |
| Hold SPACE / mouse, release | Charge the cast, throw the bobber |
| SPACE / click on the plunge | Strike — fast strikes are PERFECT |
| Hold / release while fighting | Reel / ease off — keep tension in the green |
| A / D or ← / → | Move between the three spots |
| L | Catch log (14 species, counts, best weights) |
| B | Tackle shop (rods, lines, lures) |
| H | Help |
| R | Reel in empty / start a new day |
| P / Esc | Pause |
| M | Mute |

Farther casts reach deeper water and rarer fish. Fish feed hardest at
dawn and dusk; soft rain and golden hour stir them up. Every catch is
counted, weighed and sold at the dock; quests pay bonuses; gear, the
log and your records persist between days. The day ends at 19:30 with
a graded summary.

## The fish

Fourteen species from bluegill to the legendary Moonfish, each with
its own colours, pattern, weight range, value and fight: bluegill,
pumpkinseed, yellow perch, black crappie, rainbow trout, largemouth
bass, walleye, northern pike, channel catfish, mirror carp, golden
koi, lake sturgeon, muskellunge and moonfish.

## Build

No build step — plain static files under `game/`, canvas 2D, WebAudio
synthesised sound (no audio files, no network requests). Serve and open:

```sh
node serve.ts
# open http://127.0.0.1:8080/
```

## Screenshots

Four screenshots in `screenshots/` (the tension fight, the bobber
down, the catch card, the catch log), staged by `game/src/shots.js`
into real mid-morning states and captured from the running game.

## Structure

- `game/src/config.js` — species, spots, gear, quests, weather, palette
- `game/src/random.js` — seeded random (mulberry32) and helpers
- `game/src/world.js` — game rules: cast, bite, fight, log, shop, day
- `game/src/render.js` — dawn scene, fish, HUD, meters, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio effects and dawn pad
- `game/src/shots.js` — screenshot staging into real play states
- `game/src/main.js` — startup, frame loop, event sounds
- `main.ts` — entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`
