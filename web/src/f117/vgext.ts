/**
 * Everything the translated VGAME code calls that is not one of its own C
 * functions: the MGRAPHIC slots (drv_xxx: DGROUP 0x115 + 5 * slot, numbered as
 * in F-15's MGRAPHIC), the sound driver entry (drv_313), the far library the
 * original wrote in assembly (3D shapes, polygons, fixed-point math, keyboard,
 * timer, joystick), the C runtime and DOS/BIOS services.
 *
 * Routines not written yet log their first call and return 0 (`todo`).
 */
import { gfx, LAYER_PAGE, pageSeg } from '../c/gfx';
import {
    type CPtr, i16, itoaBuf, memcpy as cMemcpy, ptrBytes, rand as cRand, srand as cSrand, strcat as cStrcat,
    strcpy as cStrcpy, strlen as cStrlen, strupr as cStrupr, cstr, MK_FP
} from '../c/cstd';
import { host } from '../egame/host';
import { farPtr } from './farmem';
import { decodePic } from '../data/pic';
import { mem as vgMem } from './vgdata.generated';
import { drawHud, hudLayout, hudSetup } from './vghud';
import { zoomMapIn } from './vgmfd';
import { clipHalfPlane, glScenes, glScreenPolygon } from './glscene';

/** Variables that live outside the near data segment. */
export const X = {
    /** union REGS / struct SREGS of int86/int86x (ax bx cx dx si di cflag; es cs ss ds). */
    regs: new Int16Array(7),
    sregs: new Int16Array(4)
};

const reported = new Set<string>();
/** A routine still to be written: reported once, returns 0. */
function todo(name: string) {
    return (..._a: unknown[]): number => {
        if (!reported.has(name)) {
            reported.add(name);
            console.warn(`f117: ${name} is not implemented yet`);
        }
        return 0;
    };
}
const noop = (..._a: unknown[]) => 0;

// ---------------------------------------------------------------- C runtime
export const abs = (v: number) => Math.abs(i16(v));
export const rand = cRand;
export const srand = cSrand;
export const strcpy = cStrcpy;
export const strcat = cStrcat;
export const strlen = cStrlen;
export const strupr = cStrupr;
export const memcpy = cMemcpy;
export const itoa = (v: number, buf: CPtr, radix: number) => itoaBuf(v, buf, radix);
export const ultoa = (v: number, buf: CPtr, radix: number) => {
    const s = (v >>> 0).toString(radix);
    const [b, o] = ptrBytes(buf);
    for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i);
    b[o + s.length] = 0;
    return buf;
};
export const FP_OFF = (p: CPtr) => farPtr(p) & 0xffff;
export const FP_SEG = (p: CPtr) => farPtr(p) >>> 16;
export function movedata(srcSeg: number, srcOff: number, dstSeg: number, dstOff: number, n: number) {
    const [sb, so] = ptrBytes(MK_FP(srcSeg, srcOff)), [db, dof] = ptrBytes(MK_FP(dstSeg, dstOff));
    db.set(sb.slice(so, so + (n & 0xffff)), dof);
}
export class ExitSignal extends Error {
    constructor(readonly code: number) {
        super(`exit(${code})`);
    }
}
export function exit(code: number): never {
    throw new ExitSignal(code);
}

// ---------------------------------------------------------------- stdio on the game files
/** An open file; one opened for writing (name set) goes to the game files when closed. */
interface OpenFile { data: Uint8Array; pos: number; name?: string; }
const openFiles = new Map<number, OpenFile>();
let nextHandle = 0x100;
export function fopen(name: CPtr, mode: CPtr): number {
    const n = cstr(name).toUpperCase();
    const write = typeof mode !== 'number' && cstr(mode).includes('w');
    if (!write && !host.files?.has(n)) return 0;
    const h = nextHandle;
    nextHandle = nextHandle >= 0x7ff0 ? 0x100 : nextHandle + 2;
    openFiles.set(h, write ? { data: new Uint8Array(0), pos: 0, name: n } : { data: host.files!.get(n), pos: 0 });
    return h;
}
export function fwrite(src: any, size: number, count: number, h: number): number {
    const f = openFiles.get(h & 0xffff);
    if (!f?.name) return 0;
    const n = size * count, [b, o] = ptrBytes(src);
    const grown = new Uint8Array(Math.max(f.data.length, f.pos + n));
    grown.set(f.data);
    grown.set(b.subarray(o, o + n), f.pos);
    f.data = grown;
    f.pos += n;
    return count;
}
export function fread(dst: any, size: number, count: number, h: number): number {
    const f = openFiles.get(h & 0xffff);
    if (!f) return 0;
    const n = Math.min(size * count, f.data.length - f.pos);
    const [b, o] = ptrBytes(dst);
    b.set(f.data.subarray(f.pos, f.pos + n), o);
    f.pos += n;
    return Math.floor(n / Math.max(1, size));
}
export function fclose(h: number) {
    const f = openFiles.get(h & 0xffff);
    openFiles.delete(h & 0xffff);
    if (f?.name && host.files) {
        host.files.set(f.name, f.data);
        host.onFileSaved?.(f.name, f.data);
    }
    return 0;
}
export const fileno = (h: number) => h & 0xffff;
/** The bytes of a game file by its (C string) name, or null. */
export function readGameFile(name: CPtr): Uint8Array | null {
    const n = cstr(name).toUpperCase();
    return host.files?.has(n) ? host.files.get(n) : null;
}
export function filelength(h: number): number {
    return openFiles.get(h & 0xffff)?.data.length ?? -1;
}

// ---------------------------------------------------------------- DOS / BIOS
export const int86 = todo('int86');
export const int86x = todo('int86x');
export const _dos_allocmem = todo('_dos_allocmem');
export const audio_shutdown = () => { host.audio?.shutdown?.(); return 0; };
export const installCBreakHandler = noop;
export const restoreCbreakHandler = noop;
/** Where VGAME's sound goes: the driver's command entry (drv_313) and its timer ticks. */
export interface F117SoundSink {
    command(op: number, args: number[]): void;
    timer(on: boolean): void;
}
export const sound: { sink: F117SoundSink | null } = { sink: null };
export const setTimerIrqHandler = () => { sound.sink?.timer(true); return 0; };
export const restoreTimerIrqHandler = () => { sound.sink?.timer(false); return 0; };
export const setInt9Handler = noop;
export const restoreInt9Handler = noop;
export const setupOverlaySlots = noop;
export const copyJoystickData = noop;
export const restoreJoystickData = noop;
export function kbhit(): number {
    return host.keyQueue.length > 0 ? 1 : 0;
}
export function _bios_keybrd(_cmd: number): number {
    return host.keyQueue.shift() ?? 0;
}
export function getch(): number {
    return (host.keyQueue.shift() ?? 0) & 0xff;
}
/** sub_1e60: the BIOS tick count (INT 1Ah), low word. */
export function sub_1e60(): number {
    return Math.floor(performance.now() / 54.925) & 0xffff;
}

// ---------------------------------------------------------------- MGRAPHIC slots
export const gfx_allocPage = (n: number) => pageSeg(n);
export const gfx_storeBufPtr = noop;
export const gfx_initOverlay = noop;
export const gfx_setDacAnimCount = (n: number) => {
    gfx.dacAnimCount = n & 0xffff;
};
/** View an int16 parameter block at any pointer as a mutable array. */
function paramBlock(p: CPtr): Int16Array {
    if (p instanceof Int16Array) return p;
    const [b, o] = ptrBytes(p);
    if ((b.byteOffset + o) % 2 === 0) return new Int16Array(b.buffer, b.byteOffset + o, 16);
    const copy = new Int16Array(16);
    new Uint8Array(copy.buffer).set(b.subarray(o, o + 32));
    return copy;
}
function stringBytes(s: CPtr): ArrayLike<number> | string {
    if (typeof s === 'string') return s;
    const [b, o] = ptrBytes(s);
    return b.subarray(o);
}
/** 0x06 drawString */
export function drv_133(desc: CPtr, s: CPtr, _len?: number) {
    gfx.drawString(paramBlock(desc), stringBytes(s));
}
/** 0x0f setPageN */
export const drv_160 = (n: number) => gfx.setPageN(n);
/** 0x17: a sprite from a far pointer (ctx, x, y, w, h, sprite) */
export const drv_188 = todo('drv_188 (slot 0x17)');
/** 0x19 setBlitOffset2 */
export const drv_192 = () => gfx.setBlitOffset(0);
/** 0x1b setBlitOffset */
export const drv_19c = (o: number) => gfx.setBlitOffset(o);
/** 0x22 setColor */
export const drv_1bf = (c: number) => gfx.setColor(c);
/** 0x2a switchColor */
export const drv_1e7 = (desc: CPtr, x1: number, y1: number, x2: number, y2: number, oc: number, nc: number) =>
    gfx.switchColor(paramBlock(desc), x1, y1, x2, y2, oc, nc);
/** 0x2b copyRect */
export const drv_1ec = (sp: number, sx: number, sy: number, dp: number, dx: number, dy: number, w: number, h: number) =>
    gfx.copyRect(sp, sx, sy, dp, dx, dy, w, h);
/** 0x2e getDisplayPage */
export const drv_1fb = () => gfx.getDisplayPage();
/** 0x33 getFreeMem */
export const drv_214 = () => 0xffff;
/** 0x3f calcRowAddr (column first) */
export const drv_250 = (col: number, row: number) => gfx.calcRowAddr(col, row);
/** 0x40 getModecode: 3 = VGA */
export const drv_255 = () => 3;
/** 0x42 setOvlVal1 */
export const drv_25f = noop;
/** 0x46 waitRetrace */
export const drv_273 = noop;
/** 0x47 flipPage */
export const drv_278 = noop;
/** 0x48 blitSpriteClipped */
export function drv_27d(p: CPtr) {
    gfx.blitSprite(paramBlock(p));
}
/** 0x4a blitSpriteOpaque */
export function drv_287(p: CPtr) {
    gfx.blitSprite(paramBlock(p));
}
/** 0x4d getModeFlag */
export const drv_296 = () => 1;
/** 0x4e (page, x, y, w, h) */
export const drv_29b = (_page: number, _x: number, _y: number, _w: number, _h: number) => 0;
/** 0x4f */
export const drv_2a0 = noop;
/** 0x5b */
export const drv_2dc = todo('drv_2dc (slot 0x5b)');
/** 0x5c getKey */
export function drv_2e1(): number {
    return host.keyQueue.shift() ?? 0;
}
/** 0x5e joystick button */
export const drv_2eb = (_button: number) => 0;
/** The sound driver entry: an operation and its arguments. */
export const drv_313 = (op: number, ...args: number[]) => {
    sound.sink?.command(op & 0xffff, args.map(a => a & 0xffff));
    return 0;
};

// ---------------------------------------------------------------- far library (assembly in the original)
/** 109d:0006: (a*b) >> 15, rounded by bit 14 (the name is historical: it is a Q15 multiply). */
export const fixedMulQ14 = (a: number, b: number) => {
    const p = i16(a) * i16(b);
    return i16((p >> 15) + ((p >> 14) & 1));
};
/**
 * 1001:0006 drawFlatHorizon (the lowest detail): the horizon line from the sphere terms
 * (sphereRadius/DistZ/Pitch/Roll, set by buildRotationMatrix) as in the original, its ends
 * left in clipRect like the original's; then, in place of the span fill, each pixel of the
 * view (0..clipMaxX, 0..clipMaxY on the current page) takes the sky colour on the up side
 * of the line and 0x78 on the other. An interim for the three.js view.
 */
export function drawFlatHorizon(sky: number): void {
    const m = vgMem.dv;
    const g = (o: number) => m.getInt16(o, true);
    m.setUint8(0xd46, sky);
    const negP = -g(0x498a);
    m.setInt16(0xd44, negP, true);
    const radius = g(0x4986), distZ = g(0x4988), roll = g(0x498c);
    let scale = distZ > 0x1f0b ? i16(Math.trunc((radius * 256) / distZ)) : 0x3ff;
    if (m.getUint8(0x433a)) scale = i16(scale << m.getUint8(0x433a));
    if (m.getUint8(0x294b)) scale >>= 1;
    const cx = g(0xd1e), cy = g(0xd20), cx2 = i16(cx << 1);
    const r = (v: number) => Math.floor(v / 32768 + 0.5); // the high word of v<<1, rounded
    const p1 = scale * negP, p2 = cx2 * roll, u1 = scale * roll, u2 = cx2 * negP;
    const x1 = i16(r(p2 - p1) + cx), x2 = i16(cx - r(p1 + p2));
    const h = r(u2 - u1), h2 = r(u1 + u2);
    const y2 = i16(h - (h >> 2) + cy), y1 = i16(cy - (h2 - (h2 >> 2)));
    m.setInt16(0x2299, x1, true);
    m.setInt16(0x229b, x2, true);
    m.setInt16(0x229d, y1, true);
    m.setInt16(0x229f, y2, true);
    const maxX = Math.min(319, g(0x2293)), maxY = Math.min(199, g(0x2295));
    const n = gfx.getCurPageSeg(), page = gfx.pages[((n & 0xffff) - 0xa000) >> 12], layer = gfx.layers[((n & 0xffff) - 0xa000) >> 12];
    const ox = gfx.blitOffset % 320, oy = Math.floor(gfx.blitOffset / 320);
    const dx = x1 - x2, dy = y1 - y2;
    const allSky = radius < 0;
    if (glScenes.enabled && !m.getUint8(0x7d5e)) {
        // the hi-res renderer (glscene.ts): the ground colour over the view, then the sky side of the line
        const rect: [number, number][] = [[0, 0], [maxX + 1, 0], [maxX + 1, maxY + 1], [0, maxY + 1]];
        const fill = (pts: [number, number][], c: number) => glScreenPolygon(pts.map(p => p[0]), pts.map(p => p[1]), c, cx, cy, g(0x2293), g(0x2295));
        fill(rect, 0x78);
        if (dx || dy) fill(clipHalfPlane(rect, (x, y) => (x - 0.5 - x1) * dy - (y - 0.5 - y1) * dx), sky);
        else if (allSky) fill(rect, sky);
        return;
    }
    for (let y = 0; y <= maxY; y++) {
        const row = (y + oy) * 320 + ox;
        if (y + oy > 199) break;
        for (let x = 0; x <= maxX && x + ox < 320; x++) {
            const s = dx || dy ? (x - x1) * dy - (y - y1) * dx > 0 : allSky;
            page[row + x] = s ? sky : 0x78;
            layer[row + x] = LAYER_PAGE;
        }
    }
}
export const setFadeSteps = (n: number) => {
    host.fadeSteps = n;
};
export const sub_01b7 = todo('sub_01b7');
/** 0x82e9: the map MFD's window (word_deda off, the map rectangle, 0x98ca/0x98cc its size), then zoomMapIn. */
export function sub_82e9(): void {
    const m = vgMem.dv;
    m.setInt16(0xdeda, 0, true);
    m.setInt16(0xde94, 0x4a, true); // mapLeft
    m.setInt16(0xe302, 0x96, true); // mapRight
    m.setInt16(0xde96, 0x6e, true); // mapTop
    m.setInt16(0xe444, 0xa9, true); // mapBottom
    m.setInt16(0x98ca, 0x4d, true);
    m.setInt16(0x98cc, 0x3c, true);
    zoomMapIn();
}
export const sub_f384 = todo('sub_f384');
/** 1001:024c: fill the inclusive rectangle on desc[0]'s page in desc[2]'s colour (the span tables 0x22a1/0x2459). */
export function sub_1001_024c(desc: CPtr, x1: number, y1: number, x2: number, y2: number): void {
    const ox = gfx.blitOffset % 320, oy = Math.floor(gfx.blitOffset / 320);
    gfx.fillSpanRect(paramBlock(desc), i16(x1) + ox, i16(y1) + oy, i16(x2) + ox, i16(y2) + oy);
}
/** 1001:032a: the line clipRect[0],[2] - clipRect[1],[3], clipped, in the current colour and page. */
export function sub_1001_032a(): void {
    const m = vgMem.dv, w = (o: number) => m.getInt16(0x2299 + o * 2, true);
    // clipped to (0,0)-(clipMaxX, clipMaxY) from the origin drv_19c set (drawClippedLine narrows it to an MFD)
    gfx.drawLineClipped(w(0), w(2), w(1), w(3), m.getInt16(0x2293, true), m.getInt16(0x2295, true));
}
export const sub_1001_0504 = todo('sub_1001_0504');
export const sub_1001_051f = todo('sub_1001_051f');
export const sub_1001_06a0 = todo('sub_1001_06a0');
export const sub_10a8_0c87 = todo('sub_10a8_0c87');
export const sub_10a8_0ca8 = todo('sub_10a8_0ca8');

// ---------------------------------------------------------------- pictures and the palette
/** openBlitClosePic (d7f4): a PIC file decoded into a page. */
export function openBlitClosePic(name: CPtr, page: number): void {
    const data = readGameFile(name);
    if (!data) {
        console.warn(`f117: no picture ${cstr(name)}`);
        return;
    }
    page &= 0xf;
    gfx.ensurePages(page + 1);
    gfx.pages[page].set(decodePic(data).subarray(0, gfx.pages[page].length));
    gfx.layers[page].fill(LAYER_PAGE);
}
/** The VGA DAC: 256 RGB triples of 6 bits. */
export const dac = new Uint8Array(768);
/** 14a2:000e: set `count` DAC entries from `first` with the RGB triples at pal. */
export function sub_14a2_000e(first: number, count: number, pal: CPtr): void {
    const [b, o] = ptrBytes(pal);
    for (let i = 0; i < count * 3 && first * 3 + i < 768; i++) dac[first * 3 + i] = b[o + i] & 0x3f;
}
/** 14a2:00c5: read the whole DAC into buf. */
export function sub_14a2_00c5(buf: CPtr): void {
    const [b, o] = ptrBytes(buf);
    b.set(dac, o);
}
/** ea26: move each component of `count` RGB triples at dst one step towards src; how many moved. */
export function sub_ea26(dst: CPtr, src: CPtr, count: number): number {
    const [db, d] = ptrBytes(dst), [sb, s] = ptrBytes(src);
    let moved = 0;
    for (let i = 0; i < count * 3; i++) {
        const a = db[d + i], t = sb[s + i];
        if (a !== t) {
            db[d + i] = (a + (t > a ? 1 : -1)) & 0xff;
            moved++;
        }
    }
    return moved;
}
const dg = () => vgMem.u8;
/** 1088:0006: the flight palette: cockpit colours by the display mode, day/night/dusk, then the DAC. */
export function sub_1088_0006(): void {
    const m = dg();
    if (m[0xd47] !== 2) {
        for (const [s, d] of [[0x1f4a, 0x179a], [0x1fda, 0x182a], [0x1f7a, 0x1a9a], [0x200a, 0x1b2a], [0x1faa, 0x1d9a], [0x203a, 0x1e2a]]) m.copyWithin(d, s, s + 0x30);
    }
    const w = (o: number) => m[o] | (m[o + 1] << 8);
    const src = w(0x43ae) === 0 ? (w(0x3658) ? 0x194a : 0x1c4a) : (w(0x3658) ? 0x1c4a : 0x164a);
    m.copyWithin(0x104a, src, src + 0x300);
    sub_14a2_000e(0, 0x100, 0x104a);
    if (w(0x365e)) sub_1088_00a3();
}
/** 1088:00a3 / 00bd: 8 colours from 0x98, two sets. */
export const sub_1088_00a3 = () => sub_14a2_000e(0x98, 8, 0x206a);
export const sub_1088_00bd = () => sub_14a2_000e(0x98, 8, 0x1212);
/** 1088:00d7 / 00ee: save and restore the DAC (0xd4a). */
export const sub_1088_00d7 = () => sub_14a2_00c5(0xd4a);
export const sub_1088_00ee = () => sub_14a2_000e(0, 0x100, 0xd4a);
/** 1088:0107: the DAC from 0x134a. */
export const sub_1088_0107 = () => sub_14a2_000e(0, 0x100, 0x134a);
/** 1088:0120: a darkness level 0-15 from the blackout counter (0 when not dark or paused). */
export function sub_1088_0120(): number {
    const m = dg();
    if (m[0x7d5e]) return 0;
    let v = (m[0x4963] << 24) >> 24;
    if (v < 0) v = 0;
    let t = ((v >> 1) - m[0x497a]) << 24 >> 24;
    if (t < 0) t = 0;
    if (t > 0x1f) t = 0x1f;
    t >>= 1;
    return m[0x43b6] ? t : 0;
}

// ---------------------------------------------------------------- trigonometry (109d)
function sinTable(angle: number): number {
    const m = vgMem.dv;
    const i = (angle >> 8) & 0xff, frac = angle & 0xff;
    const a = m.getInt16(0x2084 + i * 2, true), b = m.getInt16(0x2086 + i * 2, true);
    const p = (b - a) * frac;
    return (a + (p >> 8) + ((p >> 7) & 1)) << 16 >> 16;
}
export const sub_109d_007c = (angle: number) => sinTable(angle & 0xffff);
export const sub_109d_006c = (angle: number) => sinTable((angle + 0x4000) & 0xffff);

// ---------------------------------------------------------------- files (1199)
export const sub_1199_000c = (name: CPtr, _mode: number) => fopen(name, 0);
export const sub_1199_00c8 = (h: number) => fclose(h);

// ---------------------------------------------------------------- keyboard (int 9 handler, 1181)
/** 1181:0008: the handler's state at installation (stick centred). */
export function vgKeyReset(): void {
    const m = vgMem.u8;
    m[0x2cd8] = m[0x2cd9] = m[0x2cda] = m[0x2cdb] = m[0x2cdc] = m[0x2cdd] = 0;
    m[0x2cd6] = m[0x2cd7] = 0x80;
}
/**
 * The int 9 handler (1181:0072) for one scan code (bit 7: released): the keys
 * the table at 0x2cde maps to directions move the keyboard stick (joyAxes[4]
 * and [5]), one key at a time; pressing the same key again within 5 BIOS
 * ticks gives full deflection.
 */
export function vgKeyScan(scan: number): void {
    const m = vgMem.u8;
    const key = scan & 0x7f;
    if (key > 0x51 || key < 0x29) return;
    const bits = m[0x2cde + key - 0x29];
    if (!bits) return;
    if (scan & 0x80) {
        if (m[0x2cd8] === bits) {
            m[0x2cd8] = 0;
            m[0x2cd6] = m[0x2cd7] = 0x80;
        }
        return;
    }
    if (m[0x2cd8]) return;
    m[0x2cd8] = bits;
    const ticks = sub_1e60();
    const last = m[0x2cd9] | (m[0x2cda] << 8);
    const again = m[0x2cdc] === bits && ((ticks - last) & 0xffff) < 5;
    m[0x2cdc] = bits;
    const d = again ? 0x7f : 0x5a, lo = 0x80 - d, hi = 0x80 + d;
    if (bits & 1) m[0x2cd7] = lo;
    if (bits & 2) m[0x2cd7] = hi;
    if (bits & 4) m[0x2cd6] = lo;
    if (bits & 8) m[0x2cd6] = hi;
    m[0x2cd9] = ticks & 0xff;
    m[0x2cda] = (ticks >> 8) & 0xff;
}

// ---------------------------------------------------------------- HUD (10a8)
/** 10a8:0000 / 0004 / 0008: draw, set up, lay out for the HUD size (./vghud.ts). */
export const sub_10a8_0000 = () => drawHud();
export const sub_10a8_0004 = () => hudSetup();
export const sub_10a8_0008 = () => hudLayout();

// ---------------------------------------------------------------- key waits
/**
 * The original blocks in a few places until a key comes (pause, the quit question).
 * Here the code hands the rest of its work to waitKey, and vgStep skips its frames,
 * giving each key to the callback until that returns true.
 */
let keyWait: ((key: number) => boolean) | null = null;
export function waitKey(onKey: (key: number) => boolean): void {
    keyWait = onKey;
}
/** true while a wait is pending (the frame is to be skipped) */
export function serviceKeyWait(): boolean {
    if (!keyWait) return false;
    const k = host.keyQueue.shift();
    if (k !== undefined && keyWait(k)) keyWait = null;
    return true;
}
export function cancelKeyWait(): void {
    keyWait = null;
}

// ---------------------------------------------------------------- the 3D shape engine (./vg3dx.ts)
export {
    buildInverseRotationMatrix, drawFlatShape, drawPolygonOutline, drawShapeAt, projectSceneObject,
    sub_11eb_000c, sub_11eb_0f9b, transformAndCullObject
} from './vg3dx';
