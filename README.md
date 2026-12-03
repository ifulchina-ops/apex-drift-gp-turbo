# apex-drift-gp-turbo

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ifulchina-ops/apex-drift-gp-turbo/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ifulchina-ops/apex-drift-gp-turbo/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Apex Drift GP Turbo** — a complete, original top-down racing game that plays offline in a browser from its own files. Five circuits that each drive differently (coastal Harbor Loop, red-rock Canyon Run, floodlit Neon Night GP, rain-soaked Monsoon Bay with wet grip and spray, and the snowfield Aurora Ice Ring under the aurora), four cars with distinct silhouettes and handling (balanced Falcon GT coupe, twitchy Wasp Formula open-wheeler, grippy Badger Rally hatch, and the instant-torque Viper EV), and 3-lap races against 5 AI rivals — as a quick race or a five-round championship with points and standings, at Rookie, Pro or Apex difficulty.

The Turbo season adds a full strategy layer: glowing **boost pads** reward the brave line, **tyre wear** bleeds grip away as you drift and scrape, and a **pit lane** by the start line trades a few seconds for fresh rubber — AI rivals pit too when their tyres are gone. The **garage** lets you tune tyre compound (soft vs hard) and gearing (short vs long) per car, and every circuit carries **gold, silver and bronze lap medals** to chase. Underneath: grip-based arcade physics with handbrake drifting, a drift-boost that banks charge through a slide, slipstream drafting, launch control on the start lights, three split sectors per lap with live deltas, a best-lap ghost saved per circuit, rivals that overtake, defend and occasionally run wide, and a results table that times every car to the line. Synthesized engine, tyre, rain, boost-pad and pit audio; no audio files, no network requests, no build step.

Controls: Arrow keys or WASD to drive, Space to drift (hold it to charge the boost), P/Esc to pause, R to restart, M to mute. Menus work with the mouse; on touch screens, multi-touch on-screen buttons steer, brake, drift and accelerate.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand the entry in exactly as the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Node.js 22.18 or later; no dependencies.

## Layout

- `game/` — the playable game as static files (`game/index.html` plus ES modules in `game/src/`, one job per file: tracks, cars, physics, AI, race control, rendering, particles, audio, input, screenshot scenes)
- `main.ts` — the entrypoint the grader runs; builds the dossier from `game/` and `screenshots/`
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged
- `screenshots/` — four real renders of the game running (boost-pad battle on the Aurora Ice Ring, start lights at Neon Night GP, full drift at Canyon Run, championship results)
- `serve.ts` — a tiny local static server for play-testing
- `shots.json` — the screenshot scenes (`?shot=cover|start|drift|finish&seed=7`)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
