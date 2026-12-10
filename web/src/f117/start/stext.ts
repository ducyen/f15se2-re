/**
 * Everything START's translated C calls that the original wrote in assembly or
 * took from the C library (see ../vgext.ts for the shared ones).
 * Routines not written yet log their first call and return 0.
 */
import { type CPtr, memset as cMemset, ptrBytes, cstr, scpy, peek_i16 } from '../../c/cstd';
import { allocParas } from '../farmem';
import { gfx, pageSeg } from '../../c/gfx';
import { host } from '../../egame/host';
import { MK_FP } from '../../c/cstd';
import { fopen, fread, fclose, sub_1e60 } from '../vgext';
import { waitTick } from '../vgtimer';
import { D } from './stdata.generated';
export { FP_OFF, FP_SEG, abs, exit, fclose, fopen, fread, itoa, memcpy, movedata, rand, srand, strcat, strcpy, strlen, int86 } from '../vgext';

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
export function copyMem(dst: CPtr, src: CPtr, n: number) {
    const [db, d] = ptrBytes(dst), [sb, s] = ptrBytes(src);
    db.set(sb.slice(s, s + n), d);
}
export const isprint = (c: number) => ((c & 0xff) >= 0x20 && (c & 0xff) < 0x7f ? 1 : 0);

export const drawLine = todo('drawLine');
export const fillBox = todo('fillBox');
export const mouseButton = todo('mouseButton');
export const pollMouse = todo('pollMouse');
export const restoreCtrlBreak = todo('restoreCtrlBreak');
export const restoreTimer = todo('restoreTimer');
export const setPalette = todo('setPalette');
export const sub_826c = todo('sub_826c');
export const sub_845a = todo('sub_845a');
export const sub_851a = todo('sub_851a');
export const sub_8573 = todo('sub_8573');
export const sub_85a7 = todo('sub_85a7');
export const sub_8ca8 = todo('sub_8ca8');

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
/** The roster is written back by the host (not here): report a protected disk, as the original would. */
export const diskWritable = () => 0;
export const fwrite = (_p: CPtr, size: number, n: number, _f: number) => size * n && n;
/** BIOS tick count, low word (8607). */
export const getTicks = () => sub_1e60();
/** 860e: an input driver set-up hook; nothing to do here. */
export const sub_860e = (_a: number) => 0;
/** 8427: wait for the next timer frame. */
export const waitFrame = () => waitTick();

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
/** 8782: PIC decoding (milestone F3). */
export const decodePicture = todo('decodePicture');

// ---------------------------------------------------------------- MGRAPHIC slots (START's table at DGROUP 69b3, 5 bytes a slot)
function paramBlock(p: CPtr): Int16Array {
    if (p instanceof Int16Array) return p;
    const [b, o] = ptrBytes(p);
    if ((b.byteOffset + o) % 2 === 0) return new Int16Array(b.buffer, b.byteOffset + o, 16);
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
/** 0x17: an image from a far pointer (ctx, x, y, w, h, image) */
export const drv_6a26 = todo('drv_6a26 (slot 0x17)');
/** 0x2b copyRect */
export const drv_6a8a = (sp: number, sx: number, sy: number, dp: number, dx: number, dy: number, w: number, h: number) =>
    gfx.copyRect(sp, sx, sy, dp, dx, dy, w, h);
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
export const drv_6bb1 = (_op: number) => 0;
