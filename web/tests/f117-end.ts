/**
 * F-117A: END (the debriefing) after a short flight, headless:  npx tsx tests/f117-end.ts
 * START without its menus makes the mission, VGAME flies F117_FLY frames (default 200),
 * then the flight ends with F117_RESULT (endFlight: 0 landed, 1 crashed; default 1) and
 * END runs, an Enter every F117_ENTER frames (default 40), with a shot of page 0 just
 * before each: F117_OUT/f117-end-montage.png. F117_EJECT=1 ejects half way through the flight;
 * F117_START=1 runs START again afterwards (Enter now and then) for F117_START_FRAMES frames. Needs F117_DATA_DIR (web/.env.local).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { GameFiles } from '../src/data/gameFiles';
import { loadStart, startAutoMission } from '../src/f117/start/stboot';
import { startHost } from '../src/f117/start/stext';
import { loadVgame, vgFinish, vgStart, vgStep } from '../src/f117/vgboot';
import { timerTick } from '../src/f117/vgtimer';
import { D } from '../src/f117/vgdata.generated';
import { endFlight } from '../src/f117/vgmissn';
import { loadEnd, runEnd } from '../src/f117/end/enboot';
import { comm } from '../src/f117/end/comm';
import { host } from '../src/egame/host';
import { gfx } from '../src/c/gfx';
import { dac } from '../src/f117/vgext';
import { dataDir } from './headless';

const dir = dataDir('F117_DATA_DIR');
if (!dir) throw new Error('set F117_DATA_DIR');
const files = await GameFiles.fromFileList(fs.readdirSync(dir).filter(n => fs.statSync(path.join(dir, n)).isFile()).map(n => new File([fs.readFileSync(path.join(dir, n))], n)));
const out = process.env.F117_OUT ?? '.';
const fly = Number(process.env.F117_FLY ?? 200);
const result = Number(process.env.F117_RESULT ?? 1);
const enterEvery = Number(process.env.F117_ENTER ?? 40);
const limit = Number(process.env.F117_FRAMES ?? 2000);

function rgb(): Buffer {
    const px = gfx.pages[0], b = Buffer.alloc(320 * 200 * 3);
    for (let i = 0; i < 320 * 200; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = (dac[px[i] * 3 + c] * 255) / 63;
    return b;
}
function png(name: string, img: Buffer, w: number, h: number) {
    const raw = Buffer.alloc(h * (1 + w * 3));
    for (let y = 0; y < h; y++) img.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
    const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b: Buffer) => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 0xff] ^ (c >>> 8); return ~c >>> 0; };
    const chunk = (t: string, d: Buffer) => { const td = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), cr = Buffer.alloc(4); l.writeUInt32BE(d.length); cr.writeUInt32BE(crc(td)); return Buffer.concat([l, td, cr]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    fs.writeFileSync(path.join(out, name), Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
const taken: Buffer[] = [];
function montage() {
    if (!taken.length) return;
    const cols = Math.min(4, taken.length), rows = Math.ceil(taken.length / cols), w = cols * 320, img = Buffer.alloc(w * rows * 200 * 3);
    taken.forEach((t, k) => {
        const x0 = (k % cols) * 320, y0 = Math.floor(k / cols) * 200;
        for (let y = 0; y < 200; y++) t.copy(img, ((y0 + y) * w + x0) * 3, y * 960, (y + 1) * 960);
    });
    png('f117-end-montage.png', img, w, rows * 200);
}

// the mission, then the flight
loadStart(files);
await startAutoMission();
loadVgame(files);
vgStart();
let f = 0;
const eject = !!process.env.F117_EJECT;
for (; f < fly || (eject && f < fly * 4); f++) {
    if (eject && f === fly >> 1) host.keyQueue.push(0x5d00);
    for (let i = 0; i < Math.max(1, D.frameSyncWait); i++) timerTick();
    if (!vgStep()) break;
}
if (!D.flightOver) endFlight(result);
while (vgStep()) for (let i = 0; i < Math.max(1, D.frameSyncWait); i++) timerTick();
vgFinish();
console.log(`flew ${f} frames; flightEnd ${comm.commData.flightEnd}, cause ${comm.commData.field28}`);

// END: Enter now and then (the debriefing map: Next Event, then Exit Debriefing)
let frame = 0;
startHost.frame = async () => {
    frame++;
    if (frame % enterEvery === 0) {
        taken.push(rgb());
        // on the map, Down moves the pointer to "Exit Debriefing" after a few events
        if (frame > enterEvery * 8) host.keyQueue.push(0x5000);
        host.keyQueue.push(0x1c0d);
    }
    if (frame >= limit) {
        montage();
        throw new Error(`still in END after ${frame} frames`);
    }
};
if (!process.env.F117_SKIP_END) {
    loadEnd(files);
    const code = await runEnd();
    taken.push(rgb());
    montage();
    console.log(`END exit ${code.toString(16)} after ${frame} frames; missions ${comm.gameData.field36}, rank ${comm.gameData.rank}, score ${comm.gameData.score}, status ${comm.gameData.field4e}`);
}

if (process.env.F117_START) {
    // START again (as on the page): F117_START_KEYS / F117_START_MOUSE / F117_START_SHOTS
    // as in f117-start-menus.ts (frames counted from START's start), shots into
    // F117_OUT/f117-end-start-montage.png; F117_SWEEP moves the mouse all over and clicks
    const { loadStart: ls, runStart } = await import('../src/f117/start/stboot');
    const list = (v: string | undefined) => (v ?? '').split(',').filter(Boolean).map(k => k.split(':').map(Number));
    const keys = list(process.env.F117_START_KEYS), mouse = list(process.env.F117_START_MOUSE);
    const shots = new Set(list(process.env.F117_START_SHOTS).map(v => v[0]));
    const startFrames = Number(process.env.F117_START_FRAMES ?? 300);
    taken.length = 0;
    let sf = 0;
    const done = () => { const r = host.files!.get("ROSTER.FIL"), pv = new DataView(r.buffer, r.byteOffset), cp = pv.getUint16(0, true), po = 2 + cp * 0x50; console.log(`roster: pilot ${cp} sorties ${pv.getInt16(po + 0x36, true)} score ${pv.getInt32(po + 0x32, true)} theater ${pv.getInt16(po + 0x38, true)}`); if (taken.length) { const t = [...taken]; montage(); fs.renameSync(path.join(out, 'f117-end-montage.png'), path.join(out, 'f117-end-start-montage.png')); taken.length = 0; void t; } };
    startHost.frame = async () => {
        sf++;
        for (const [f, kw] of keys) if (f === sf) host.keyQueue.push(kw);
        for (const [f, x, y, b] of mouse) if (f === sf) Object.assign(startHost.mouse, { x, y, buttons: b });
        if (process.env.F117_SWEEP) { const k = sf * 7; startHost.mouse.x = (k * 13) % 320; startHost.mouse.y = Math.floor(k / 320) * 9 % 200; startHost.mouse.buttons = sf % 50 === 25 ? 1 : 0; }
        if (process.env.F117_WATCH) { const { mem: sm } = await import("../src/f117/start/stdata.generated"); const [a, n] = process.env.F117_WATCH.split(":").map(Number); const v = Array.from(sm.u8.subarray(a, a + n)).join(","); if (v !== (globalThis as any).__w) { console.log(`frame ${sf}: ${v}`); (globalThis as any).__w = v; } }
        if (shots.has(sf)) taken.push(rgb());
        if (sf >= startFrames) { done(); throw new Error(`START still running after ${sf} frames (no hang)`); }
    };
    ls(files, false);
    console.log(`START exit ${(await runStart(true)).toString(16)}`);
    done();
}
