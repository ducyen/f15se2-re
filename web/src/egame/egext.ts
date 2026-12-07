/**
 * Everything the translated egame code calls that is not one of its own C
 * functions: the MGRAPHIC overlay slots (gfx_*), the C runtime, DOS/BIOS
 * services and the 3D rasterizer entry points. The browser host provides the
 * game files, the keyboard queue and the three.js renderer behind these.
 */
import { gfx, pageSeg } from '../c/gfx';
import {
    type CPtr, i16, itoaBuf, memcpy as cMemcpy, ptrBytes, rand as cRand, srand as cSrand, strcat as cStrcat,
    strcpy as cStrcpy, strlen as cStrlen, strupr as cStrupr, cstr
} from '../c/cstd';
import { drawClipLineGlobal as hudClipLine, fillSpanRect as hudFillSpanRect, setupInstrumentLayoutFar as hudSetup } from './eghud';
import { host } from './host';

export {
    advanceModelPointerLod, buildRotationMatrixFar, clipAndRasterizeEdge, drawModelDisplayList, flushSpanDirtyRect,
    multiplyMatrix3x3Far, projectModelEdgesFar, projectSceneObject, renderSortedListFar, resetScanlineSpans,
    rotatePoint3dFar, transformModelVerticesFar
} from './eg3dhost';

/** Variables that live outside the near data segment. */
export const X = {
    /** g_world3dData: the far model segment (region .3D3 data, PHOTO.3D3 targets, 15FLT at 0xADD4). */
    g_world3dData: new Uint8Array(0x10000),
    oldInt9: 0
};

// ---------------------------------------------------------------- C runtime
export const abs = (v: number) => Math.abs(i16(v));
export const labs = (v: number) => Math.abs(v | 0);
export const rand = cRand;
export const srand = cSrand;
export const strcpy = cStrcpy;
export const strcat = cStrcat;
export const strlen = cStrlen;
export const strupr = cStrupr;
export const memcpy = cMemcpy;
export const itoa = (v: number, buf: CPtr, radix: number) => itoaBuf(v, buf, radix);
export function exit(code: number): never {
    throw new ExitSignal(code);
}
export class ExitSignal extends Error {
    constructor(readonly code: number) {
        super(`exit(${code})`);
    }
}

// ---------------------------------------------------------------- stdio on the game files
interface OpenFile { data: Uint8Array; pos: number; name?: string; out?: number[]; }
const openFiles = new Map<number, OpenFile>();
let nextHandle = 0x100;
/** fopen: returns a non-zero handle or 0 (NULL). Files opened for writing are kept in memory and saved on fclose. */
export function fopen(name: CPtr, mode: CPtr): number {
    const n = cstr(name).toUpperCase();
    const writing = /[wa]/.test(cstr(mode));
    if (!writing && !host.files?.has(n)) return 0;
    if (writing && !host.files) return 0;
    const h = nextHandle;
    nextHandle = nextHandle >= 0x7ff0 ? 0x100 : nextHandle + 2;
    openFiles.set(h, writing ? { data: new Uint8Array(0), pos: 0, name: n, out: [] } : { data: host.files!.get(n), pos: 0 });
    return h;
}
export function fwrite(src: any, size: number, count: number, h: number): number {
    const f = openFiles.get(h & 0xffff);
    if (!f?.out) return 0;
    const n = size * count;
    const [b, o] = ptrBytes(src);
    for (let i = 0; i < n; i++) f.out.push(b[o + i]);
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
    if (f?.out && f.name && host.files) {
        const data = new Uint8Array(f.out);
        host.files.set(f.name, data);
        host.onFileSaved?.(f.name, data);
    }
    openFiles.delete(h & 0xffff);
    return 0;
}
/** The whole file behind a handle (PIC decoding). */
export function fileData(h: number): Uint8Array | undefined {
    return openFiles.get(h & 0xffff)?.data;
}

// ---------------------------------------------------------------- DOS / BIOS
const noop = (..._a: unknown[]) => 0;
export const audio_setup = (_seg = 0, _n = 0) => { host.audio?.setup?.(true); return 0; };
export const audio_shutdown = () => { host.audio?.shutdown?.(); return 0; };
export const installCBreakHandler = noop;
export const restoreCbreakHandler = noop;
export const setTimerIrqHandler = () => { host.audio?.timer?.(true, true); return 0; };
export const restoreTimerIrqHandler = () => { host.audio?.timer?.(false, true); return 0; };
export const setupOverlaySlots = noop;
export const copyJoystickData = noop;
export const misc_readJoystick = noop;
/** BIOS tick count (18.2 Hz). */
export function getTimeOfDay(): number {
    return Math.floor(performance.now() / 54.925) & 0x7fffffff;
}
export function kbhit(): number {
    return host.keyQueue.length > 0 ? 1 : 0;
}
/** _bios_keybrd(0): scancode << 8 | ascii. */
export function _bios_keybrd(_cmd: number): number {
    return host.keyQueue.shift() ?? 0;
}
export function getch(): number {
    return (host.keyQueue.shift() ?? 0) & 0xff;
}
export function misc_getKey(): number {
    return host.keyQueue.shift() ?? 0;
}

// ---------------------------------------------------------------- MGRAPHIC slots
export const gfx_allocPage = (n: number) => pageSeg(n);
export const gfx_storeBufPtr = noop;
export const gfx_initOverlay = noop;
export const gfx_setMonoFlag = noop;
export const gfx_setOvlVal2 = noop;
export const gfx_nop23 = noop;
export const gfx_waitRetrace = noop;
export const gfx_flipPage = noop;
export const gfx_getModeFlag = () => 1;
export const gfx_getModecode = () => 3;
export function gfx_setDac(palIdx: number) {
    if ((palIdx & 0xffff) > 4) return;
    host.dacPalette = palIdx;
    host.paletteDirty = true;
}
export const gfx_setFadeSteps = (n: number) => {
    host.fadeSteps = n;
};
export const gfx_setDacAnimCount = (n: number) => {
    gfx.dacAnimCount = n & 0xffff;
};
export const gfx_dacCycle = () => gfx.dacCycle();
export const gfx_getDisplayPage = () => gfx.getDisplayPage();
export const gfx_setPageN = (n: number) => gfx.setPageN(n);
export const gfx_setColor = (c: number) => gfx.setColor(c);
export const gfx_setBlitOffset = (o: number) => gfx.setBlitOffset(o);
/** slot 0x18: blitOffset from a register; only used to reset after rasterizing. */
export const gfx_setBlitOffset2 = () => gfx.setBlitOffset(0);
/** Slot 0x3e: MGRAPHIC takes the column first (see gfx_impl.c). */
export const gfx_calcRowAddr = (col: number, row: number) => gfx.calcRowAddr(col, row);
export const gfx_copyRect = (sp: number, sx: number, sy: number, dp: number, dx: number, dy: number, w: number, h: number) => gfx.copyRect(sp, sx, sy, dp, dx, dy, w, h);
export const gfx_switchColor = (desc: CPtr, x1: number, y1: number, x2: number, y2: number, oc: number, nc: number) => gfx.switchColor(paramBlock(desc), x1, y1, x2, y2, oc, nc);
export function gfx_drawString(desc: CPtr, s: CPtr, _len?: number) {
    const pb = paramBlock(desc);
    gfx.drawString(pb, stringBytes(s));
    writeBack(desc, pb);
}
export function gfx_blitSpriteClipped(p: CPtr) {
    gfx.blitSprite(paramBlock(p));
}
export function gfx_blitSpriteOpaque(p: CPtr) {
    gfx.blitSprite(paramBlock(p));
}

/** View an int16 parameter block at any pointer as a mutable array. */
function paramBlock(p: CPtr): Int16Array {
    if (p instanceof Int16Array) return p;
    const [b, o] = ptrBytes(p);
    if ((b.byteOffset + o) % 2 === 0) return new Int16Array(b.buffer, b.byteOffset + o, 16);
    const copy = new Int16Array(16);
    new Uint8Array(copy.buffer).set(b.subarray(o, o + 32));
    return copy;
}
function writeBack(p: CPtr, pb: Int16Array) {
    if (p instanceof Int16Array || pb.buffer !== new Int16Array(16).buffer) return;
}
function stringBytes(s: CPtr): ArrayLike<number> | string {
    if (typeof s === 'string') return s;
    const [b, o] = ptrBytes(s);
    return b.subarray(o);
}

// ---------------------------------------------------------------- eghud (hand-ported asm)
export const drawClipLineGlobal = hudClipLine;
export const fillSpanRect = (desc: CPtr, l: number, t: number, r: number, b: number) => hudFillSpanRect(paramBlock(desc), l, t, r, b);
export const setupInstrumentLayoutFar = hudSetup;

// ---------------------------------------------------------------- PIC files
/** showPicFile/picBlit: decode the PIC behind a handle into a page. */
export function showPicFile(_h: number, _page: number) {
    return 0;
}
export function picBlit(h: number, page: number) {
    const data = fileData(h);
    if (!data) return 0;
    host.loadPicToPage(data, page & 0xf);
    return 0;
}

// ---------------------------------------------------------------- leftovers of the DOS memory model
export const FP_OFF = (_p: unknown) => 0;
export const FP_SEG = (_p: unknown) => 0;
export const uintptr_t = (_p: unknown) => 0;
export const segread = noop;
export const movedata = noop;
export const int86 = noop;
