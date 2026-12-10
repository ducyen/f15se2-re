/**
 * Everything START's translated C calls that the original wrote in assembly or
 * took from the C library (see ../vgext.ts for the shared ones).
 * Routines not written yet log their first call and return 0.
 */
import { type CPtr, memset as cMemset, ptrBytes, cstr, scpy, peek_i16 } from '../../c/cstd';
import { allocParas, conv } from '../farmem';
import { gfx, LAYER_PAGE, pageSeg } from '../../c/gfx';
import { host } from '../../egame/host';
import { MK_FP } from '../../c/cstd';
import { dac, fopen, fread, fclose, sound, sub_1e60 } from '../vgext';
import { D, mem } from './stdata.generated';
import { decodePic } from '../../data/pic';
export { FP_OFF, FP_SEG, abs, exit, fclose, fopen, fread, fwrite, itoa, memcpy, movedata, rand, srand, strcat, strcpy, strlen, int86 } from '../vgext';

const noop = (..._a: unknown[]) => 0;
const reported = new Set<string>();
function todo(name: string) {
    return (..._a: unknown[]): number => {
        if (!reported.has(name)) {
            reported.add(name);
            console.warn(`f117 START: ${name} is not implemented yet`);
        }
        return 0;
    };
}
export const memset = (p: CPtr, v: number, n: number) => cMemset(p, v, n);
export const zeroMem = (p: CPtr, n: number) => cMemset(p, 0, n);
/** copyMem(src, dst, n): the source first, as movmem (start.h) */
export function copyMem(src: CPtr, dst: CPtr, n: number) {
    const [db, d] = ptrBytes(dst), [sb, s] = ptrBytes(src);
    db.set(sb.slice(s, s + n), d);
}
export const isprint = (c: number) => ((c & 0xff) >= 0x20 && (c & 0xff) < 0x7f ? 1 : 0);

/**
 * What START needs from the page: a frame of its timer (waitFrame; none in headless runs)
 * and the mouse (INT 33h: x 0-319, y 0-199, buttons bit 0 left, bit 1 right).
 */
export const startHost: { frame: (() => Promise<void>) | null; mouse: { x: number; y: number; buttons: number } } = {
    frame: null,
    mouse: { x: 160, y: 100, buttons: 0 },
};

/** 829a: a line on ctx's page, clipped to the 320x168 view (Bresenham, from the left end). */
export function drawLine(ctx: CPtr, x1: number, y1: number, x2: number, y2: number, color: number): void {
    const page = paramBlock(ctx)[0] & 0xf;
    gfx.ensurePages(page + 1);
    const pg = gfx.pages[page];
    x1 = x1 << 16 >> 16; y1 = y1 << 16 >> 16; x2 = x2 << 16 >> 16; y2 = y2 << 16 >> 16;
    if (x1 > x2) [x1, y1, x2, y2] = [x2, y2, x1, y1];
    const dx = x2 - x1, dy = Math.abs(y2 - y1), sy = y2 < y1 ? -1 : 1;
    const steep = dy > dx, n = steep ? dy : dx, m = steep ? dx : dy;
    let x = x1, y = y1, err = -((n + 1) >> 1);
    for (let i = 0; i <= n; i++) {
        if (x >= 0 && x < 320 && y >= 0 && y < 0xa8) pg[y * 320 + x] = color & 0xff;
        if (steep) y += sy; else x++;
        err += m;
        if (err >= 0) { err -= n; if (steep) x++; else y += sy; }
    }
}
/** 8a32: fill the inclusive rectangle on ctx's page (ctx[0]) in its colour (ctx[2]). */
export function fillBox(ctx: CPtr, x1: number, y1: number, x2: number, y2: number): void {
    gfx.fillSpanRect(paramBlock(ctx), x1 << 16 >> 16, y1 << 16 >> 16, x2 << 16 >> 16, y2 << 16 >> 16);
}
/** 8530: button 0 (left) or 1 (right) as pollMouse last read it. */
export const mouseButton = (b: number) => mem.u8[b & 0xff ? 0x69b7 : 0x69b6];
/** 8545: INT 33h function 3: the position (x halved: e08a, y: e08c) and the buttons (69b6, 69b7). */
export function pollMouse(): void {
    const m = startHost.mouse;
    mem.dv.setUint16(0xe08a, Math.max(0, Math.min(319, m.x | 0)), true);
    mem.dv.setUint16(0xe08c, Math.max(0, Math.min(199, m.y | 0)), true);
    mem.u8[0x69b6] = m.buttons & 1 ? 1 : 0;
    mem.u8[0x69b7] = m.buttons & 2 ? 1 : 0;
}
/** 85db / 8ce6: put back INT 1Bh and the timer (8ca8 installs START's, which also ticks the sound driver). */
export const restoreCtrlBreak = noop;
export const restoreTimer = () => { sound.sink?.timer(false); return 0; };
export const sub_8ca8 = () => { sound.sink?.timer(true); return 0; };
/** 8364: the whole DAC from 768 bytes. */
export function setPalette(pal: CPtr): void {
    const [b, o] = ptrBytes(pal);
    for (let i = 0; i < 768; i++) dac[i] = b[o + i] & 0x3f;
}
/** 826c: picture n's palette (at most 8) from the PALETTES.PAL block (far pointer at d092) to 64e3. */
export function sub_826c(pic: number): void {
    const off = mem.dv.getUint16(0xd092, true), seg = mem.dv.getUint16(0xd094, true);
    const [b, o] = ptrBytes(MK_FP(seg, (off + Math.min(pic << 16 >> 16, 8) * 0x300) & 0xffff));
    mem.u8.set(b.subarray(o, o + 0x300), 0x64e3);
}
/** 845a: read the joystick (port 201h): none here. */
export const sub_845a = noop;
/** 851a: the joystick calibration (20 words from a far pointer) to 6982. */
export function sub_851a(p: CPtr): void {
    const [b, o] = ptrBytes(p);
    mem.u8.set(b.subarray(o, o + 40), 0x6982);
}
/** 8573: reset the mouse and set its range: nothing to do here. */
export const sub_8573 = noop;
/** 85a7: move the mouse to (e08a, e08c), as START does when the keys move its pointer (until the player's mouse moves). */
export function sub_85a7(): number {
    startHost.mouse.x = mem.dv.getInt16(0xe08a, true);
    startHost.mouse.y = mem.dv.getInt16(0xe08c, true);
    return 0;
}

// ---------------------------------------------------------------- DOS
/** _dos_alloc (800a): a block of `bytes` rounded up to paragraphs; its segment, or a DOS error code (< 0x10). */
export function dos_alloc(bytes: number): number {
    const seg = allocParas(((bytes & 0xffff) + 15) >> 4);
    return seg || 8;
}
export const dos_free = (_seg: number) => 0;
/** DOS open (8075): a handle; the original reports a missing file and quits. */
export function dos_open(name: CPtr, _mode: number): number {
    const h = fopen(name, 0);
    if (!h) throw new Error(`START: cannot open ${cstr(name)}`);
    return h;
}
export const dos_read = (f: number, n: number, buf: CPtr) => fread(buf, 1, n & 0xffff, f);
export const dos_close = (f: number) => fclose(f);
/** 816f: DOS read into a far buffer. */
export const sub_816f = (f: number, n: number, buf: CPtr) => fread(buf, 1, n & 0xffff, f);
export const dos_printstring = (s: CPtr) => console.log(cstr(s).split('$')[0]);
/** The roster can be written: it goes to the game files (and the page keeps it, host.onFileSaved). */
export const diskWritable = () => 1;
/** BIOS tick count, low word (8607). */
export const getTicks = () => sub_1e60();
/** 860e: an input driver set-up hook; nothing to do here. */
export const sub_860e = (_a: number) => 0;
/** Move the BIOS tick count (0:46C, 18.2 Hz) on by n ticks (fractions kept). */
let tickFrac = 0;
export function biosTicks(n: number): void {
    tickFrac += n;
    const whole = Math.floor(tickFrac);
    tickFrac -= whole;
    const dv = new DataView(conv.buffer, conv.byteOffset);
    dv.setUint32(0x46c, (dv.getUint32(0x46c, true) + whole) >>> 0, true);
}
/**
 * 8427: wait for the next timer frame, then hand the palette changes queued for it
 * (palQueue at 64a6: first, offset, count; palQueueLen at 64e2) to the DAC.
 */
export async function waitFrame(): Promise<void> {
    if (startHost.frame) await startHost.frame();
    biosTicks(18.2065 / 70);
    const n = mem.u8[0x64e2];
    for (let i = 0; i < n; i++) {
        const e = 0x64a6 + i * 6, first = mem.dv.getUint16(e, true), off = mem.dv.getUint16(e + 2, true), count = mem.dv.getUint16(e + 4, true);
        for (let k = 0; k < count * 3 && first * 3 + k < 768; k++) dac[first * 3 + k] = mem.u8[(off + k) & 0xffff] & 0x3f;
    }
    mem.u8[0x64e2] = 0;
}

// ---------------------------------------------------------------- arithmetic
/** 8bea: |dx| + |dy|/4 with the larger first: the cheap distance. */
export function pointDistance(x1: number, y1: number, x2: number, y2: number): number {
    const dx = Math.abs((x1 - x2) << 16 >> 16) & 0xffff, dy = Math.abs((y1 - y2) << 16 >> 16) & 0xffff;
    return (dx >= dy ? dx + (dy >> 2) : dy + (dx >> 2)) << 16 >> 16;
}
/** 8c15: a * b in Q14, rounded. */
export function sub_8c15(a: number, b: number): number {
    const p = ((a << 16 >> 16) * (b << 16 >> 16)) | 0;
    return (((p >> 14) + ((p >> 13) & 1)) << 16) >> 16;
}
/** 8c7c: sine of a 16-bit angle from the table at DGROUP abf8, interpolated. */
export function sub_8c7c(angle: number): number {
    const i = (angle >> 8) & 0xff, frac = angle & 0xff;
    const a = peek_i16(D, 0xabf8 + i * 2), b = peek_i16(D, 0xabfa + i * 2);
    const m = (b - a) * frac;
    return (a + (m >> 8) + ((m >> 7) & 1)) << 16 >> 16;
}

// ---------------------------------------------------------------- C library
/** sprintf for MSC's formats: flags - 0, width, l, and d i u x X c s. */
export function sprintf(dst: CPtr, fmt: CPtr, ...args: any[]): number {
    const f = cstr(fmt);
    let out = '', ai = 0;
    for (let i = 0; i < f.length; i++) {
        if (f[i] !== '%') { out += f[i]; continue; }
        const m = /^([-0]*)(\d*)(l?)([diuxXcs%])/.exec(f.slice(i + 1));
        if (!m) { out += f[i]; continue; }
        i += m[0].length;
        const [, flags, width, long, conv] = m;
        let s: string;
        if (conv === '%') { out += '%'; continue; }
        const v = args[ai++];
        switch (conv) {
            case 's': s = cstr(v); break;
            case 'c': s = String.fromCharCode(v & 0xff); break;
            case 'u': s = String(long ? v >>> 0 : v & 0xffff); break;
            case 'x': case 'X': s = (long ? v >>> 0 : v & 0xffff).toString(16); if (conv === 'X') s = s.toUpperCase(); break;
            default: s = String(long ? v | 0 : (v << 16) >> 16);
        }
        const w = Number(width || 0);
        if (s.length < w) s = flags.includes('-') ? s.padEnd(w) : flags.includes('0') && conv !== 's' ? (s[0] === '-' ? '-' + s.slice(1).padStart(w - 1, '0') : s.padStart(w, '0')) : s.padStart(w);
        out += s;
    }
    scpy(ptrBytesView(dst), out);
    return out.length;
}
function ptrBytesView(p: CPtr): Uint8Array {
    const [b, o] = ptrBytes(p);
    return b.subarray(o);
}
export function ltoa(v: number, buf: CPtr, radix: number): CPtr {
    scpy(ptrBytesView(buf), (v | 0).toString(radix));
    return buf;
}

// ---------------------------------------------------------------- pictures
/** 8782: decode the PIC file read at src:0 into the page at segment dst. */
export function decodePicture(src: number, dst: number): void {
    const page = ((dst & 0xffff) - 0xa000) >> 12;
    if (page < 0) return;
    gfx.ensurePages(page + 1);
    const [b, o] = ptrBytes(MK_FP(src & 0xffff, 0));
    gfx.pages[page].set(decodePic(b.subarray(o)).subarray(0, gfx.pages[page].length));
    gfx.layers[page].fill(LAYER_PAGE);
}

// ---------------------------------------------------------------- MGRAPHIC slots (START's table at DGROUP 69b3, 5 bytes a slot)
function paramBlock(p: CPtr): Int16Array {
    if (p instanceof Int16Array) return p;
    const [b, o] = ptrBytes(p);
    // a view over the block (the driver writes the text position back), up to 16 words
    if ((b.byteOffset + o) % 2 === 0) return new Int16Array(b.buffer, b.byteOffset + o, Math.min(16, (b.length - o) >> 1));
    const copy = new Int16Array(16);
    new Uint8Array(copy.buffer).set(b.subarray(o, o + 32));
    return copy;
}
/** 0x01 allocPage */
export const drv_69b8 = (n: number) => pageSeg(n);
/** 0x06 drawString */
export function drv_69d1(desc: CPtr, s: CPtr) {
    const [b, o] = typeof s === 'string' ? [null, 0] : ptrBytes(s);
    gfx.drawString(paramBlock(desc), b ? b.subarray(o) : (s as string));
}
/** 0x0f setPageN */
export const drv_69fe = (n: number) => gfx.setPageN(n);
/** 0x17: an image from a far pointer (ctx, x, y, w, h, image: w, h words then the pixels); colour 0 is transparent */
export function drv_6a26(ctx: CPtr, x: number, y: number, w: number, h: number, img: CPtr): void {
    const page = paramBlock(ctx)[0] & 0xf;
    gfx.ensurePages(page + 1);
    const pg = gfx.pages[page], [b, o] = ptrBytes(img);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const px = x + i, py = y + j;
        const c = b[o + 4 + j * w + i];
        if (c !== 0 && px >= 0 && px < 320 && py >= 0 && py < 200) pg[py * 320 + px] = c;
    }
}
/** 0x2b copyRect */
export const drv_6a8a = (sp: number, sx: number, sy: number, dp: number, dx: number, dy: number, w: number, h: number) => {
    gfx.ensurePages(Math.max(sp & 0xf, dp & 0xf) + 1); // the quit screen saves page 1 to page 4 before anything loads there
    gfx.copyRect(sp, sx, sy, dp, dx, dy, w, h);
};
/** 0x30 the width of a character in a font */
export const drv_6aa3 = (ch: number, font: number) => gfx.charWidth(ch & 0xff, font);
/** 0x3d driver set-up (commData field24) */
export const drv_6ae4 = noop;
/** 0x46 waitRetrace */
export const drv_6b11 = noop;
/** 0x47 flipPage */
export const drv_6b16 = noop;
/** 0x4c register a page's segment */
export const drv_6b2f = noop;
/** 0x4d: nonzero when the driver is ready */
export const drv_6b34 = () => 1;
/** 0x4e: grab an image (page, x, y, w, h) into a new block: w, h, then the pixels */
export function drv_6b39(page: number, x: number, y: number, w: number, h: number): number {
    const seg = allocParas((4 + w * h + 15) >> 4);
    const [b, o] = ptrBytes(MK_FP(seg, 0));
    b[o] = w & 0xff; b[o + 1] = w >> 8; b[o + 2] = h & 0xff; b[o + 3] = h >> 8;
    gfx.ensurePages(page + 1);
    const p = gfx.pages[page];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b[o + 4 + j * w + i] = p[(y + j) * 320 + x + i];
    return seg;
}
/** 0x4f: nonzero when the driver is ready */
export const drv_6b3e = () => 1;
/** 0x5b: 0 when a key is waiting */
export const drv_6b7a = () => (host.keyQueue.length ? 0 : 1);
/** 0x5c getKey */
export const drv_6b7f = () => host.keyQueue.shift() ?? 0;
/** 0x5e joystick button */
export const drv_6b89 = (_b: number) => 0;
/** 0x5f driver shut-down */
export const drv_6b8e = noop;
/** 0x66 the sound driver (an operation) */
export const drv_6bb1 = (op: number) => {
    sound.sink?.command(op & 0xffff, []);
    return 0;
};
