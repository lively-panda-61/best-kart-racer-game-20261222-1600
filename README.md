# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lively-panda-61/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lively-panda-61/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Prism Coast Kart GP** — an 8-kart, 3-lap grand prix on a crystal-coast circuit. Drift through bends to charge a tiered boost, grab prism item boxes for a Sunfruit Boost, homing Seeker Orb, Prism Peel hazard or Tide Shield (rolls favour trailing karts, so comebacks are always live), hit the boost pads, and thread the crystal-gate shortcut if you dare. Seven AI rivals race the line, drift the long bends, dodge peels and fire items back. Big readable HUD: position, lap, standings, item slot, speed and a live minimap. Procedural WebAudio engine, stingers and marimba loop — no assets, no network, no build step.

Controls: WASD / arrows drive · SHIFT drift (release = boost) · SPACE or click uses the item · P pause · R restart · M mute · BACKSPACE resets to the track.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Tests: `node tests/game.test.mjs` (track geometry, kart physics, drift boost, spin/shield, item rolls, ranking).

---

<sub>Entered on [make.fun](https://make.fun/?ref=q85rcyn4&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
