[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Goresalink/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Goresalink/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Senja Circuit — Sunset Grand Prix

A 3-lap top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000), by bang ndien.

Race the orange Mentari car around a sunset club circuit against three
rival drivers (Kala, Senja, Bayu) over 3 laps. Brake early for the
hairpin, drift the sweepers, mind the grass — and mind the wall.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network needed, no build step.

- **Arrows / WASD** — drive (up accelerates, down brakes / reverses)
- **Space** — handbrake (drift)
- **R** — restart the race
- **M** — mute, **P** — pause
- **Enter** — start from the title screen

The HUD shows the lap counter, live position, speed in km/h, race time
and best lap, a standings tower and a minimap. The checkered start line
is where every lap begins — and ends.

## What is in here

- `main.ts` — the entry program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/` — the playable game, plain static files:
  - `index.html` — the page
  - `src/config.js` — track shape, cars, tuning
  - `src/track.js` — spline geometry, lap progress, off-track tests
  - `src/physics.js` — car physics: acceleration, grip, drift, walls
  - `src/ai.js` — the three rival drivers
  - `src/audio.js` — synthesised engine, beeps and jingle (WebAudio)
  - `src/render.js` — the track, the cars, the HUD and the screens
  - `src/input.js` — keyboard input
  - `src/main.js` — game loop, race states, screenshot scenes
- `screenshots/` — three real renders of the game: the start gantry,
  mid-race in the twisty infield, and the finish table.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Screenshots

The three staged scenes are deterministic renders of the game's own
code (`?shot=start`, `?shot=play`, `?shot=end`).

## License

MIT — see [LICENSE](LICENSE).
