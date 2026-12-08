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

## Map editor

`wld-editor.html` (http://localhost:5173/wld-editor.html in development) views
and edits a theater's `.WLD` file over its ground, which is rendered from the
`.3D3`/`.3DG`/`.3DT` files the way the tactical map draws it.

- Objects: SAM sites and ships, waypoint/patrol sites and home bases. Drag them
  on the map, or edit the name, type, SAM, flags and the other fields in the
  side panel. You can also add, duplicate and delete objects.
- Names: the shared table of place and type names (at most 750 bytes).
- Flights: the flight-unit templates (plane type and flags).
- Grid: the 16×16 cells that keep START's random targets out of the sea and
  out of other countries.
- Right-drag measures a distance in game km.

"Download .WLD" saves the file. "Use in game" stores the map in the browser's
localStorage, under the key the game restores its saved files from, so the
next mission START generates uses it. "Revert to original" undoes both. The
editor checks the limits the original programs rely on: 74 objects,
19 flight units, 100 names and 750 bytes of names. It writes the original
files back byte for byte (`tests/wld.test.ts`).

## Model viewer

`models.html` (http://localhost:5173/models.html in development) shows the 3D
shapes of F-15 SE II (`.3D3`) and of F-117A Nighthawk 2.0 (`.3DX`), which uses
a later version of the same engine. Pick a game folder, or in development set
`F15_DATA_DIR` and, optionally, `F117_DATA_DIR` (served at `/gamedata117/`).

- The shapes of the flight libraries (`15FLT.3D3`, `STFLT.3DX`) are named from
  each game's own aircraft and weapon tables (`EGAME.EXE`; `VGAME.EXE`, which is
  LZEXE-packed): aircraft, missiles, SAMs and bombs.
- The terrain libraries hold the ground objects, without names.
- Each LOD can be chosen. By default the primitives are drawn the way the game
  draws them: only those whose plane faces the eye, in the game's order,
  without a depth buffer. Both can be switched off.
- F-117A colours come from one of the 9 palettes of `PALETTES.PAL`. Which one
  the game uses where is not known yet.

The `.3DX` reader (`src/data/shape3dx.ts`) was worked out from the files alone.
Its header comment lists the fields that are still not understood.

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
