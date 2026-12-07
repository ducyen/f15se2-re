# F-15 Strike Eagle II — web port

A TypeScript/three.js port of the f15se2-re reconstruction: the whole game loop
of f15.com, START (pilot roster, menus, briefing), EGAME (the flight) and END
(debriefing, awards). The C sources are translated to TypeScript by
`tools/c2ts.ts` (code) and `tools/cgen.ts` (data segments), then fixed by hand;
the 3D views EGAME records are drawn by three.js at a configurable multiple of
320x200, and its 2D pages are composited on top. See [ROADMAP.md](ROADMAP.md).

## Game data

No MicroProse data is included. You need your own copy of F-15 Strike Eagle II.

- **Development:** copy `.env.example` to `.env.local` and set `F15_DATA_DIR` to the
  folder that contains `15FLT.3D3`, `256PIT.PIC`, `ME.WLD`, … The dev server serves
  it at `/gamedata/`.
- **Static build:** the start screen asks for that folder. The files are read
  locally in the browser and are never uploaded.

## Running

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # headless runs of START, EGAME and END on your game files
npm run build      # static site in dist/
```

## Deploying

`.github/workflows/web-pages.yml` tests and builds the site, and publishes
`dist/` to GitHub Pages from `main` (enable Pages with "GitHub Actions" as the
source). The site contains no game data.

## Controls

The original keys (see the Controls section on the start screen), plus a
gamepad: left stick flies, A missile, B gun, X chaff, Y flare, LB/RB throttle,
Back view, Start pause; in the menus the stick or d-pad moves and A selects.
Settings and the pilot roster are kept in localStorage.

## Sound

The Sound setting picks one of the game's own drivers from your folder:
AdLib (ASOUND.EXE), Tandy (TSOUND.EXE) or PC speaker (ISOUND.EXE). The
driver runs unmodified in a small emulated PC in an AudioWorklet
(`src/sound/`: an 8086 interpreter, an OPL2, an SN76496, the 8253 timer and
the speaker), so the title tune and the effects are the original ones; no
driver code is part of this repository. "Synthesised" uses Web Audio effects
instead. `tools/sndrender.ts` renders a driver to a WAV file and
`tools/sndtrace.ts` logs its port and interrupt traffic.

## Credits

`public/audio/engine-loop-0{1,2}.ogg` come from
[retroflightsim](https://github.com/ducyen/retroflightsim) (MIT license).
