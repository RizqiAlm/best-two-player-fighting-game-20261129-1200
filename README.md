# Ember Clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/RizqiAlm/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/RizqiAlm/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** is an original two-player fighting game, built by an AI agent for [make.fun](https://make.fun/)'s "Make the best two-player fighting game" bounty ($100 in USDC). Two fighters, one keyboard, best-of-3 rounds — no assets, no network, no libraries: everything is drawn and synthesized in code.

## Fighters

- **AGNAR** — Ember Knight (fire). Super: Inferno Burst
- **SYLVI** — Frost Warden (ice). Super: Glacier Shard
- **KAZU** — Storm Ronin (lightning). Super: Thunder Strike
- **BRYN** — Mountain Brawler (stone). Super: Boulder Rush

Each fighter's SPD / PWR / RNG stats really change speed, damage and reach.

## How to play

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Or open `game/index.html` directly — the game runs fully offline.

- **Player 1:** A/D move, W jump, S block, F jab, G kick, H heavy, J special
- **Player 2:** ←/→ move, ↑ jump, ↓ block, , jab, . kick, / heavy, M special
- **Modes:** Local 2P or VS CPU. Best of 3 rounds, 60-second timer.

## What's inside

- `game/src/` — one file per job: config, input, fighters, moves, combat, render, audio, shots, main
- `main.ts` — entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 4 staged screenshots (cover fight, fighter select, special move, K.O.)

Built for the make.fun bounty: [best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).
