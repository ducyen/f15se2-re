/** Small C runtime helpers used by the ported programs. */
import { Mem, type Struct } from "./mem";

export const i8 = (v: number): number => ((v & 0xff) ^ 0x80) - 0x80;
export const u8 = (v: number): number => v & 0xff;
export const i16 = (v: number): number => (((v | 0) & 0xffff) ^ 0x8000) - 0x8000;
export const u16 = (v: number): number => (v | 0) & 0xffff;
export const i32 = (v: number): number => v | 0;
export const u32 = (v: number): number => v >>> 0;
/** C integer division / remainder (truncate toward zero). */
export const idiv = (a: number, b: number): number => (b === 0 ? 0 : Math.trunc(a / b));
export const imod = (a: number, b: number): number => (b === 0 ? 0 : a % b);
/** Signed 16-bit arithmetic shift right. */
export const sar16 = (v: number, n: number): number => i16(v) >> n;

/** Read a NUL-terminated string from a byte array. */
export function cs(a: ArrayLike<number>): string {
    let s = '';
    for (let i = 0; i < a.length && a[i] !== 0; i++) s += String.fromCharCode(a[i]);
    return s;
}
/** strcpy into a byte array. */
export function scpy(dst: Uint8Array, s: string) {
    const n = Math.min(s.length, dst.length - 1);
    for (let i = 0; i < n; i++) dst[i] = s.charCodeAt(i) & 0xff;
    dst[n] = 0;
}
export function scat(dst: Uint8Array, s: string) {
    scpy(dst, cs(dst) + s);
}
/** itoa(value, buf, 10) for int16 values. */
export const itoa = (v: number, radix = 10): string => i16(v).toString(radix);
/** itoa on an unsigned value (callers that cast to uint16). */
export const utoa = (v: number, radix = 10): string => u16(v).toString(radix);

/** Microsoft C rand()/srand(). */
let rngState = 1;
export function srand(seed: number) {
    rngState = seed >>> 0;
}
export function rand(): number {
    rngState = (Math.imul(rngState, 214013) + 2531011) >>> 0;
    return (rngState >>> 16) & 0x7fff;
}

// ---------------------------------------------------------------- pointers
/**
 * A C pointer in the translated code: a near address into the main data
 * segment (number), a typed-array view (array globals, locals, subarrays), a
 * struct accessor (has mem + o), or a JS string (read-only literal).
 */
export type CPtr = number | ArrayBufferView | { mem: { dv: DataView; buf: ArrayBuffer }; o: number } | string;

let dataSegDv: DataView | null = null;
let dataSegBuf: ArrayBuffer | null = null;
/** Register the segment that numeric near pointers address. */
export function setNearSegment(buf: ArrayBuffer) {
    dataSegBuf = buf;
    dataSegDv = new DataView(buf);
}
/**
 * Far pointers as numbers (seg << 16 | off), for programs that register a
 * resolver (F-117A). Without one, every number is a near pointer as before.
 */
let farResolver: ((seg: number, off: number) => [DataView, number]) | null = null;
export function setFarResolver(r: ((seg: number, off: number) => [DataView, number]) | null) {
    farResolver = r;
}
/**
 * A far pointer number. Segment 0 would read as a near pointer, so with a
 * resolver 0:off is normalised to the same linear address with a segment (0:4F2 = 4F:2).
 */
/** A far pointer number with a segment: where it points (null for a near pointer). */
export function resolveFar(p: number): [DataView, number] | null {
    return farResolver && (p >>> 16) !== 0 ? farResolver(p >>> 16, p & 0xffff) : null;
}
const farMems = new WeakMap<ArrayBufferLike, Mem>();
/** The segment memory and byte offset of a far pointer outside this program's DGROUP (null otherwise). */
export function farStructLoc(p: number, dgroup: ArrayBufferLike): [Mem, number] | null {
    const r = resolveFar(p);
    if (!r || r[0].buffer === dgroup) return null;
    let m = farMems.get(r[0].buffer);
    if (!m) farMems.set(r[0].buffer, (m = new Mem(r[0].buffer as ArrayBuffer)));
    return [m, r[0].byteOffset + r[1]];
}
export function MK_FP(seg: number, off: number): number {
    seg &= 0xffff;
    off &= 0xffff;
    if (farResolver && seg === 0 && off >= 16) {
        seg = off >> 4;
        off &= 15;
    }
    return ((seg << 16) | off) >>> 0;
}
const strCache = new Map<string, DataView>();
function loc(p: CPtr): [DataView, number] {
    if (typeof p === 'number') {
        if (farResolver && (p >>> 16) !== 0) return farResolver(p >>> 16, p & 0xffff);
        return [dataSegDv!, p & 0xffff];
    }
    if (Array.isArray(p) && 'base' in p) {
        const m = (p[0] as { mem?: { dv: DataView } } | undefined)?.mem;
        return [m ? m.dv : dataSegDv!, (p as { base: number }).base];
    }
    if (typeof p === 'string') {
        let dv = strCache.get(p);
        if (!dv) {
            const b = new Uint8Array(p.length + 1);
            for (let i = 0; i < p.length; i++) b[i] = p.charCodeAt(i);
            dv = new DataView(b.buffer);
            strCache.set(p, dv);
        }
        return [dv, 0];
    }
    if (ArrayBuffer.isView(p)) return [new DataView(p.buffer), p.byteOffset];
    return [p.mem.dv, p.o];
}
/** Byte buffer + offset of any pointer (for bulk copies / strings). */
export function ptrBytes(p: any): [Uint8Array, number] {
    const [dv, o] = loc(p);
    return [new Uint8Array(dv.buffer), dv.byteOffset + o];
}
/** p + bytes (the translator scales by the pointee size). */
export function ptrAdd(p: number, bytes: number): number;
export function ptrAdd(p: any, bytes: number): any;
export function ptrAdd(p: any, bytes: number): any {
    if (typeof p === 'number') {
        if (farResolver && (p >>> 16) !== 0) return ((p & 0xffff0000) | ((p + bytes) & 0xffff)) >>> 0;
        return (p + bytes) & 0xffff;
    }
    // pointers into the near data segment are kept as plain offsets
    if (ArrayBuffer.isView(p) && p.buffer === dataSegBuf) return (p.byteOffset + bytes) & 0xffff;
    if (!ArrayBuffer.isView(p) && typeof p === 'object' && !Array.isArray(p) && p.mem?.buf === dataSegBuf) return (p.o + bytes) & 0xffff;
    if (Array.isArray(p) && 'base' in p) {
        const m = (p[0] as { mem?: { buf: ArrayBuffer } } | undefined)?.mem;
        const o = (p as { base: number }).base + bytes;
        return !m || m.buf === dataSegBuf ? o & 0xffff : new Uint8Array(m.buf, o);
    }
    if (typeof p === 'string') return p.slice(bytes);
    const [dv, o] = loc(p);
    return new Uint8Array(dv.buffer, dv.byteOffset + o + bytes);
}
export function ptrDiff(a: CPtr, b: CPtr): number {
    if (typeof a === 'number' && typeof b === 'number') return (a & 0xffff) - (b & 0xffff);
    const [da, oa] = loc(a), [, ob] = loc(b);
    void da;
    return oa - ob;
}
/** &s->field: a byte view at the field. */
export function addrOf(s: { mem: { buf: ArrayBuffer }; o: number }, field: string): CPtr {
    const ctor = s.constructor as unknown as { OFFSETS?: Record<string, number> };
    const off = ctor.OFFSETS?.[field];
    if (off === undefined) throw new Error(`addrOf: unknown field ${field}`);
    return new Uint8Array(s.mem.buf, s.o + off);
}
export const peek_i8 = (p: any, i: number) => { const [dv, o] = loc(p); return dv.getInt8(o + i); };
export const peek_u8 = (p: any, i: number) => { const [dv, o] = loc(p); return dv.getUint8(o + i); };
export const peek_i16 = (p: any, i: number) => { const [dv, o] = loc(p); return dv.getInt16(o + i, true); };
export const peek_u16 = (p: any, i: number) => { const [dv, o] = loc(p); return dv.getUint16(o + i, true); };
export const peek_i32 = (p: any, i: number) => { const [dv, o] = loc(p); return dv.getInt32(o + i, true); };
export const peek_u32 = (p: any, i: number) => { const [dv, o] = loc(p); return dv.getUint32(o + i, true); };
export const poke_i8 = (p: any, i: number, v: number) => { const [dv, o] = loc(p); dv.setInt8(o + i, i8(v)); return v; };
export const poke_u8 = (p: any, i: number, v: number) => { const [dv, o] = loc(p); dv.setUint8(o + i, v & 0xff); return v; };
export const poke_i16 = (p: any, i: number, v: number) => { const [dv, o] = loc(p); dv.setInt16(o + i, v, true); return v; };
export const poke_u16 = (p: any, i: number, v: number) => { const [dv, o] = loc(p); dv.setUint16(o + i, v, true); return v; };
export const poke_i32 = (p: any, i: number, v: number) => { const [dv, o] = loc(p); dv.setInt32(o + i, v, true); return v; };
export const poke_u32 = (p: any, i: number, v: number) => { const [dv, o] = loc(p); dv.setUint32(o + i, v >>> 0, true); return v; };

/** char buf[n] = "literal" */
export function cstrInit(n: number, s: string): Uint8Array {
    const b = new Uint8Array(n);
    for (let i = 0; i < Math.min(n, s.length); i++) b[i] = s.charCodeAt(i);
    return b;
}

// ---------------------------------------------------------------- string.h on pointers
export function strlen(p: CPtr): number {
    if (typeof p === 'string') return p.indexOf('\0') < 0 ? p.length : p.indexOf('\0');
    const [b, o] = ptrBytes(p);
    let n = 0;
    while (o + n < b.length && b[o + n] !== 0) n++;
    return n;
}
/** Read a NUL-terminated string from any pointer. */
export function cstr(p: CPtr): string {
    if (typeof p === 'string') return p.indexOf('\0') < 0 ? p : p.slice(0, p.indexOf('\0'));
    const [b, o] = ptrBytes(p);
    let s = '';
    for (let i = o; i < b.length && b[i] !== 0; i++) s += String.fromCharCode(b[i]);
    return s;
}
export function strcpy(dst: CPtr, src: CPtr): CPtr {
    const s = cstr(src);
    const [b, o] = ptrBytes(dst);
    for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i) & 0xff;
    b[o + s.length] = 0;
    return dst;
}
export function strcat(dst: CPtr, src: CPtr): CPtr {
    strcpy(ptrAdd(dst, strlen(dst)), src);
    return dst;
}
export function strcmp(a: CPtr, b: CPtr): number {
    const x = cstr(a), y = cstr(b);
    return x < y ? -1 : x > y ? 1 : 0;
}
export function strupr(p: CPtr): CPtr {
    if (typeof p === 'string') return p.toUpperCase();
    const [b, o] = ptrBytes(p);
    for (let i = o; b[i] !== 0; i++) if (b[i] >= 0x61 && b[i] <= 0x7a) b[i] -= 0x20;
    return p;
}
export function memcpy(dst: CPtr, src: CPtr, n: number): CPtr {
    const [db, d] = ptrBytes(dst), [sb, s] = ptrBytes(src);
    db.set(sb.subarray(s, s + n), d);
    return dst;
}
export function memset(dst: CPtr, v: number, n: number): CPtr {
    const [db, d] = ptrBytes(dst);
    db.fill(v & 0xff, d, d + n);
    return dst;
}
/** itoa(value, buf, radix): MSC prints negative only for radix 10. */
export function itoaBuf(v: number, buf: CPtr, radix: number): CPtr {
    const s = radix === 10 ? i16(v).toString(10) : u16(v).toString(radix);
    return strcpy(buf, s);
}
/** C struct assignment `*dst = *src` for generated struct accessors. */
export function structAssign(dst: Struct, src: Struct): void {
    const n = (dst.constructor as unknown as { SIZE: number }).SIZE;
    new Uint8Array(dst.mem.buf, dst.o, n).set(new Uint8Array(src.mem.buf, src.o, n));
}

/** C struct assignment `*dst = *src` where either side may be a struct view or a pointer. */
export function copyStruct(dst: CPtr, src: CPtr, n: number): CPtr {
    return memcpy(dst, src, n);
}

/** A struct-typed local variable: its own zeroed storage outside the data segment. */
export function localStruct<T extends Struct>(cls: new (m: Mem, o: number) => T, n: number): T {
    return new cls(new Mem(n), 0);
}
