# Coral Archipelago Rally — best-flight-game-20261126-0057

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/mertazyzik/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/mertazyzik/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A 3D seaplane rally game for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057). Fly the amphibious seaplane **Merpati S-1** through 8 golden gates around a tropical archipelago at golden hour, then land on the beach runway to win.

The world is a hand-built archipelago: Pulau Merpati with its coastal town, church and lighthouse, a smoking volcano island, a palm island, and rocky islets — all procedural, no downloaded assets. The seaplane can land on the runway (refuel + repair) or ditch gently in the lagoon and take off again from the water.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically) and click **FLY**.

| Control | Action |
|---|---|
| ↑ / ↓ | Pitch up / down |
| ← / → or A / D | Roll (bank to turn) |
| W / Shift | Throttle up |
| S / Ctrl | Throttle down |
| Mouse | Steer (move to bank) |
| Space / B | Brake |
| C | Cockpit / chase camera |
| P | Pause |
| R | Restart |
| M | Mute |

**Win:** fly all 8 gates in order, then land on the runway. **Lose:** crash into terrain or ditch hard, or run out of fuel far from a landing spot. Fuel burns with throttle — fly efficiently, and use the runway to refuel mid-rally. Rough hillside touchdowns damage the airframe; the runway repairs it.

The HUD shows altitude, airspeed, heading, a compass strip, throttle, fuel and airframe bars, time, score, gate progress, and an attitude indicator. Sounds are synthesized with WebAudio — no audio files.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` into the output directory and writes `dossier.json` via the kit's vendored `vendor/makefun-game.ts`. It is deterministic: two runs produce byte-identical output.

## Source layout

One file per job:

- `game/index.html` — page, HUD DOM, import map
- `game/src/config.js` — tuning, island layout, gate course
- `game/src/random.js` — seeded RNG
- `game/src/terrain.js` — heightfield, islands, town, lighthouse, palms, volcano
- `game/src/sky.js` — sky, sun, clouds, sea
- `game/src/plane.js` — seaplane mesh and propeller
- `game/src/flight.js` — flight model, collisions, fuel, damage
- `game/src/rings.js` — gate course and pass detection
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/hud.js` — HUD, attitude indicator, compass strip
- `game/src/shots.js` — screenshot poses and autopilot
- `game/src/main.js` — game loop, states, camera

Three.js r160 is vendored at `game/vendor/three.module.min.js`. The game makes no network requests.

## Screenshots

![cover](screenshots/1-cover.jpg)
![cockpit](screenshots/2-cockpit.jpg)
![landing](screenshots/3-landing.jpg)
![ring](screenshots/4-ring.jpg)

## License

MIT — see [LICENSE](LICENSE).
