/**
 * F-117A: START with its menus, headless:  npx tsx tests/f117-start-menus.ts
 * F117_KEYS="frame:keyword,…" BIOS key words at START frames; F117_MOUSE="frame:x:y:buttons,…"; F117_SHOTS="frame,…"
 * tiles page 0 at those frames into F117_OUT/f117-start-montage.png.
 * Needs F117_DATA_DIR (web/.env.local).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { GameFiles } from '../src/data/gameFiles';
import { loadStart, runStart } from '../src/f117/start/stboot';
import { startHost } from '../src/f117/start/stext';
import { host } from '../src/egame/host';
import { gfx } from '../src/c/gfx';
import { dac } from '../src/f117/vgext';
import { dataDir } from './headless';

const dir = dataDir('F117_DATA_DIR');
if (!dir) throw new Error('set F117_DATA_DIR');
const files = await GameFiles.fromFileList(fs.readdirSync(dir).filter(n => fs.statSync(path.join(dir, n)).isFile()).map(n => new File([fs.readFileSync(path.join(dir, n))], n)));
const keys = (process.env.F117_KEYS ?? '').split(',').filter(Boolean).map(k => k.split(':').map(Number));
const mouse = (process.env.F117_MOUSE ?? '').split(',').filter(Boolean).map(k => k.split(':').map(Number));
const shots = new Set((process.env.F117_SHOTS ?? '').split(',').filter(Boolean).map(Number));
const out = process.env.F117_OUT ?? '.';
const limit = Number(process.env.F117_FRAMES ?? 3000);
let frame = 0;
/** Page 0 through the DAC (RGB). */
function rgb(): Buffer {
    const px = gfx.pages[0], b = Buffer.alloc(320 * 200 * 3);
    for (let i = 0; i < 320 * 200; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = (dac[px[i] * 3 + c] * 255) / 63;
    return b;
}
/** An RGB image as a PNG file. */
function png(name: string, img: Buffer, w: number, h: number) {
    const raw = Buffer.alloc(h * (1 + w * 3));
    for (let y = 0; y < h; y++) img.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
    const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b: Buffer) => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 0xff] ^ (c >>> 8); return ~c >>> 0; };
    const chunk = (t: string, d: Buffer) => { const td = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), cr = Buffer.alloc(4); l.writeUInt32BE(d.length); cr.writeUInt32BE(crc(td)); return Buffer.concat([l, td, cr]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    fs.writeFileSync(path.join(out, name), Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
/** The shots taken, tiled 4 across (f117-start-montage.png). */
const taken: Buffer[] = [];
function montage() {
    if (!taken.length) return;
    const cols = Math.min(4, taken.length), rows = Math.ceil(taken.length / cols), w = cols * 320, img = Buffer.alloc(w * rows * 200 * 3);
    taken.forEach((t, k) => {
        const x0 = (k % cols) * 320, y0 = Math.floor(k / cols) * 200;
        for (let y = 0; y < 200; y++) t.copy(img, ((y0 + y) * w + x0) * 3, y * 960, (y + 1) * 960);
    });
    png('f117-start-montage.png', img, w, rows * 200);
}
startHost.frame = async () => {
    frame++;
    for (const [f, kw] of keys) if (f === frame) host.keyQueue.push(kw);
    for (const [f, x, y, b] of mouse) if (f === frame) Object.assign(startHost.mouse, { x, y, buttons: b });
    if (shots.has(frame)) taken.push(rgb());
    if (frame >= limit) {
        montage();
        throw new Error(`still in START after ${frame} frames`);
    }
};
loadStart(files);
const code = await runStart(false);
montage();
console.log(`START exit ${code.toString(16)} after ${frame} frames`);
