# F-15 Strike Eagle II — web port

A TypeScript/three.js port of the `egame` flight part of the f15se2-re reconstruction.
The flight model, terrain enumeration, LOD selection, culling and painter's-order
sorting follow the C sources; rendering is done on the GPU at a configurable
multiple of 320x200.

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
npm test           # flight-model tests
npm run build      # static site in dist/
```

## Status

Implemented: theaters, 3D world and objects from the original files, sky and
haze, day and night, detail levels, the flight model, takeoff and landing checks,
crashes, cockpit and external views, a simplified HUD, keyboard and gamepad
input, and engine sound.

Not yet implemented: weapons, enemies and AI, the original HUD and MFDs, the tac
map, the mission menu, briefing and debrief, and the original sound driver.

## Credits

`public/audio/engine-loop-0{1,2}.ogg` come from
[retroflightsim](https://github.com/ducyen/retroflightsim) (MIT license).
