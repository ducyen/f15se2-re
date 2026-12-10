/**
 * Everything the translated VGAME code calls that is not one of its own C
 * functions: the MGRAPHIC slots (drv_xxx: DGROUP 0x115 + 5 * slot, numbered as
 * in F-15's MGRAPHIC), the sound driver entry (drv_313), the far library the
 * original wrote in assembly (3D shapes, polygons, fixed-point math, keyboard,
 * timer, joystick), the C runtime and DOS/BIOS services.
 *
 * Routines not written yet log their first call and return 0 (`todo`).
 */
import { gfx, pageSeg } from '../c/gfx';
import {
    type CPtr, i16, itoaBuf, memcpy as cMemcpy, ptrBytes, rand as cRand, srand as cSrand, strcat as cStrcat,
    strcpy as cStrcpy, strlen as cStrlen, strupr as cStrupr, cstr, MK_FP
} from '../c/cstd';
import { host } from '../egame/host';
import { farPtr } from './farmem';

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
interface OpenFile { data: Uint8Array; pos: number; }
const openFiles = new Map<number, OpenFile>();
let nextHandle = 0x100;
export function fopen(name: CPtr, _mode: CPtr): number {
    const n = cstr(name).toUpperCase();
    if (!host.files?.has(n)) return 0;
    const h = nextHandle;
    nextHandle = nextHandle >= 0x7ff0 ? 0x100 : nextHandle + 2;
    openFiles.set(h, { data: host.files.get(n), pos: 0 });
    return h;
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
    openFiles.delete(h & 0xffff);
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
export const setTimerIrqHandler = () => { host.audio?.timer?.(true, true); return 0; };
export const restoreTimerIrqHandler = () => { host.audio?.timer?.(false, true); return 0; };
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
export const drv_29b = todo('drv_29b (slot 0x4e)');
/** 0x4f */
export const drv_2a0 = todo('drv_2a0 (slot 0x4f)');
/** 0x5b */
export const drv_2dc = todo('drv_2dc (slot 0x5b)');
/** 0x5c getKey */
export function drv_2e1(): number {
    return host.keyQueue.shift() ?? 0;
}
/** 0x5e joystick button */
export const drv_2eb = (_button: number) => 0;
/** The sound driver entry: an operation and its arguments. */
export const drv_313 = (_op: number, ..._args: number[]) => 0;

// ---------------------------------------------------------------- far library (assembly in the original)
export const fixedMulQ14 = (a: number, b: number) => i16((i16(a) * i16(b)) >> 14);
export const buildInverseRotationMatrix = todo('buildInverseRotationMatrix');
export const drawFlatHorizon = todo('drawFlatHorizon');
export const drawFlatShape = todo('drawFlatShape');
export const drawPolygonOutline = todo('drawPolygonOutline');
export const drawShapeAt = todo('drawShapeAt');
export const projectSceneObject = todo('projectSceneObject');
export const transformAndCullObject = todo('transformAndCullObject');
export const setFadeSteps = (n: number) => {
    host.fadeSteps = n;
};
export const openBlitClosePic = todo('openBlitClosePic');
export const sub_01b7 = todo('sub_01b7');
export const sub_82e9 = todo('sub_82e9');
export const sub_ea26 = todo('sub_ea26');
export const sub_f384 = todo('sub_f384');
export const sub_1001_024c = todo('sub_1001_024c');
export const sub_1001_032a = todo('sub_1001_032a');
export const sub_1001_0504 = todo('sub_1001_0504');
export const sub_1001_051f = todo('sub_1001_051f');
export const sub_1001_06a0 = todo('sub_1001_06a0');
export const sub_1088_0006 = todo('sub_1088_0006');
export const sub_1088_00a3 = todo('sub_1088_00a3');
export const sub_1088_00bd = todo('sub_1088_00bd');
export const sub_1088_00d7 = todo('sub_1088_00d7');
export const sub_1088_00ee = todo('sub_1088_00ee');
export const sub_1088_0107 = todo('sub_1088_0107');
export const sub_1088_0120 = todo('sub_1088_0120');
export const sub_109d_006c = todo('sub_109d_006c');
export const sub_109d_007c = todo('sub_109d_007c');
export const sub_10a8_0000 = todo('sub_10a8_0000 (HUD)');
export const sub_10a8_0004 = todo('sub_10a8_0004');
export const sub_10a8_0008 = todo('sub_10a8_0008');
export const sub_10a8_0c87 = todo('sub_10a8_0c87');
export const sub_10a8_0ca8 = todo('sub_10a8_0ca8');
export const sub_1199_000c = todo('sub_1199_000c');
export const sub_1199_00c8 = todo('sub_1199_00c8');
export const sub_11eb_000c = todo('sub_11eb_000c');
export const sub_11eb_0f9b = todo('sub_11eb_0f9b');
export const sub_14a2_000e = todo('sub_14a2_000e');
