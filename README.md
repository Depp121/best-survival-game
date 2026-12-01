# Emberwild — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Depp121/best-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Depp121/best-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete top-down survival game that runs in a desktop browser from static files,
with no network requests. Made for the make.fun bounty "Make the best survival game".

## Play

Open `game/index.html` in a desktop browser, or serve the folder first:

```
node serve.ts
```

then open http://localhost:8080.

## How to survive

- **Gather**: click (or press E) near a tree, rock or berry bush to chop, mine and pick.
  Trees give wood, rocks give stone, bushes give berries. Resources regrow.
- **Build**: press `1` for a campfire (5 wood, 3 stone), `2` for a wooden wall
  (4 wood), `3` for a workbench (6 wood, 2 stone; +1 harvest nearby).
- **Eat**: press `Q` to eat berries or cooked meat. Hunger drains over time; at zero
  health drains too.
- **Cook**: press `C` near a lit campfire to turn raw meat into cooked meat.
- **Night**: wolves hunt after dark. Stay near your campfire — they keep their
  distance — or fight them with your axe (click near a wolf). A slain wolf drops
  raw meat. Standing by a fire at night slowly heals you.
- **Score**: days survived, resources gathered, structures built and wolves slain.
  Your best run (days survived) is kept in the browser.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Click / E | Harvest, fight |
| 1 / 2 / 3 | Build campfire / wall / workbench |
| Q | Eat |
| C | Cook meat at a campfire |
| P / Esc | Pause |
| M | Mute |
| Space / Enter | Start / restart |

## Screenshots

`shots.json` lists the four staged scenes (`?shot=start|play|night|end&seed=1`),
each played forward from a fresh world by the same rules as the game, so every
screenshot is a real render of the game's own code.

## Development

- `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`:
  `MAKEFUN_OUTPUT_DIR=out node main.ts`
- `game/src/` holds the game: `config.js` (tuning), `random.js` (seeded RNG),
  `input.js`, `sound.js` (WebAudio, no files), `world.js` (rules), `render.js`
  (drawing), `shots.js` (screenshot scenes), `main.js` (loop and screens).
- `vendor/makefun-game.ts` is make.fun's dossier library, copied from the kit.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=g9wafz6d&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
