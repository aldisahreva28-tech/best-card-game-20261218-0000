# Bloom & Bramble — a grafting card duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/aldisahreva28-tech/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/aldisahreva28-tech/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete card game for the make.fun "Make the best card game" bounty.
You are the gardener; across three garden rows, the **Bramble Warden**
guards the hedge. Plant cards to strike, graft suits for combos, and read
the Warden's telegraphed intent to counter every blow.

## How to play

- **Goal:** bring the Warden from 36 life to 0 before it does the same to you.
- **Plant & strike:** click a card in your hand, then a garden row. The card
  strikes the Warden immediately for half its big power number (rounded up)
  plus combo bonuses, then stays planted in that row (max 3 per side; the
  oldest composts to make room).
- **Seeds:** cards cost seeds (the corner pip). Seeds refill each turn and
  the cap grows 3 → 8, so bigger grafts open up as the duel deepens.
- **Resonance +2:** planting where a friendly card of the same suit already grows.
- **Advantage +2:** your suit beats the Warden's telegraphed intent suit —
  the cycle runs **Sun › Bramble › Bloom › Rain › Sun**.
- **Bloom Chain:** three planted cards in one row with powers in sequence
  (e.g. 4-5-6) burst for 4 more damage and mend 3 life.
- **Four suits, colour + shape:** Bloom (pink flower) mends, Bramble (green
  thorn-diamond) bites with thorns, Rain (blue droplet) draws and refunds,
  Sun (amber disc) banks dawn seeds. 28 named cards in the pool.
- **Intent:** the Warden's next card is always shown face-up in the rail,
  with the row it will strike. Counter it, out-heal it, or race it.
- **Controls:** click card → click row; double-click plants in the best row.
  Keys `1`–`5` select, `Q`/`W`/`E` plant in a row, `Space`/`Enter` ends the
  turn, `H` help, `R` restart after the end, `M` mute. Generated WebAudio
  sounds per suit; zero image, font, or audio assets — all art is CSS + SVG.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
# or just open game/index.html in a desktop browser
```

Deterministic duels: `?seed=7` replays the same shuffle; screenshot presets
live at `?shot=title|table|victory|defeat&seed=7` (see `shots.json`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts` under the scorer's caps.

## Source layout — one job per file

| File | Job |
| --- | --- |
| `game/index.html` | page shell |
| `game/style.css` | dusk-garden table, cards, overlays, animations |
| `game/src/main.js` | boot, turn orchestration, event presentation |
| `game/src/rng.js` | seeded deterministic randomness |
| `game/src/cards.js` | four suits, SVG icons, the 28-card pool |
| `game/src/state.js` | match state, decks, rows, life, seeds |
| `game/src/rules.js` | strikes, Resonance, Advantage, Bloom Chain, abilities |
| `game/src/ai.js` | the Warden's telegraphed intent and heuristics |
| `game/src/render.js` | DOM rendering of table, hands, rows, overlays |
| `game/src/input.js` | mouse + keyboard wiring |
| `game/src/audio.js` | generated WebAudio sounds |
| `game/src/shots.js` | deterministic screenshot preset states |

## License

MIT — see `LICENSE`.
