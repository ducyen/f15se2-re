/**
 * Minimal C memory model for the ported programs: one ArrayBuffer per data
 * segment, near pointers as byte offsets into it, structs as accessor classes
 * over a DataView. Values written through accessors wrap exactly like the
 * original 8/16/32-bit integers.
 */

type TypedCtor = Int8ArrayConstructor | Uint8ArrayConstructor | Int16ArrayConstructor | Uint16ArrayConstructor | Int32ArrayConstructor | Uint32ArrayConstructor;
type Typed = Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Uint32Array;

export class Mem {
    readonly buf: ArrayBuffer;
    readonly dv: DataView;
    readonly u8: Uint8Array;

    /** A new segment of `size` bytes, or one over an existing buffer (F-117A's conventional memory). */
    constructor(size: number | ArrayBuffer) {
        this.buf = typeof size === 'number' ? new ArrayBuffer(size) : size;
        this.dv = new DataView(this.buf);
        this.u8 = new Uint8Array(this.buf);
    }

    static fromBase64(b64: string, size: number): Mem {
        const m = new Mem(size);
        const bin = atob(b64);
        for (let i = 0; i < bin.length; i++) m.u8[i] = bin.charCodeAt(i);
        return m;
    }

    /** Snapshot / restore the whole segment (program restart). */
    snapshot(): Uint8Array {
        return this.u8.slice();
    }
    restore(s: Uint8Array) {
        this.u8.set(s);
    }

    i8(p: number) { return this.dv.getInt8(p); }
    u8at(p: number) { return this.dv.getUint8(p); }
    i16(p: number) { return this.dv.getInt16(p, true); }
    u16(p: number) { return this.dv.getUint16(p, true); }
    i32(p: number) { return this.dv.getInt32(p, true); }
    setU8(p: number, v: number) { this.dv.setUint8(p, v); }
    setI16(p: number, v: number) { this.dv.setInt16(p, v, true); }
    setI32(p: number, v: number) { this.dv.setInt32(p, v, true); }

    // ---- C string helpers on near pointers
    strlen(p: number): number {
        let n = 0;
        while (this.u8[p + n] !== 0) n++;
        return n;
    }
    str(p: number): string {
        let s = '';
        for (let c = this.u8[p]; c !== 0; c = this.u8[++p]) s += String.fromCharCode(c);
        return s;
    }
    strcpy(dst: number, src: number | string) {
        if (typeof src === 'string') {
            for (let i = 0; i < src.length; i++) this.u8[dst + i] = src.charCodeAt(i) & 0xff;
            this.u8[dst + src.length] = 0;
        } else {
            this.u8.copyWithin(dst, src, src + this.strlen(src) + 1);
        }
    }
    strcat(dst: number, src: number | string) {
        this.strcpy(dst + this.strlen(dst), src);
    }
    memcpy(dst: number, src: number, n: number) {
        this.u8.copyWithin(dst, src, src + n);
    }
    memset(dst: number, v: number, n: number) {
        this.u8.fill(v & 0xff, dst, dst + n);
    }
}

/** Accessor base for structs (and for the data segment itself). */
export class Struct {
    readonly dv: DataView;
    private cache?: Map<string, unknown>;

    constructor(readonly mem: Mem, readonly o: number) {
        this.dv = mem.dv;
    }

    /** Near address of this struct. */
    get addr(): number {
        return this.o;
    }

    private cached<T>(key: string, make: () => T): T {
        this.cache ??= new Map();
        let v = this.cache.get(key) as T | undefined;
        if (v === undefined) {
            v = make();
            this.cache.set(key, v);
        }
        return v;
    }

    protected view<T extends Typed>(key: string, ctor: TypedCtor, off: number, n: number): T {
        return this.cached(key, () => {
            if (off % ctor.BYTES_PER_ELEMENT === 0) return new ctor(this.mem.buf, off, n) as T;
            return unalignedView(this.mem, ctor, off, n) as T;
        });
    }
    protected structs<T extends Struct>(key: string, ctor: new (m: Mem, o: number) => T, off: number, n: number, size: number): StructArray<T> {
        return this.cached(key, () => {
            const a = Array.from({ length: n }, (_, i) => new ctor(this.mem, off + i * size)) as StructArray<T>;
            a.base = off;
            a.stride = size;
            return a;
        });
    }
    protected struct<T extends Struct>(key: string, ctor: new (m: Mem, o: number) => T, off: number): T {
        return this.cached(key, () => new ctor(this.mem, off));
    }
    protected union<T>(key: string, ctor: new (m: Mem, o: number, signed: boolean) => T, off: number, signed: boolean): T {
        return this.cached(key, () => new ctor(this.mem, off, signed));
    }
}

export type StructArray<T> = T[] & { base: number; stride: number };

/** `union { int16 w; uint8 b[2]; }` */
export class Union16 {
    readonly b: Uint8Array;
    constructor(readonly mem: Mem, readonly o: number, readonly signed: boolean) {
        this.b = new Uint8Array(mem.buf, o, 2);
    }
    get w(): number {
        return this.signed ? this.mem.dv.getInt16(this.o, true) : this.mem.dv.getUint16(this.o, true);
    }
    set w(v: number) {
        this.mem.dv.setUint16(this.o, v & 0xffff, true);
    }
}

/** `union { int32 l; int16 w[2]; uint8 b[4]; }` */
export class Union32 {
    readonly b: Uint8Array;
    constructor(readonly mem: Mem, readonly o: number, readonly signed: boolean) {
        this.b = new Uint8Array(mem.buf, o, 4);
    }
    get l(): number {
        return this.signed ? this.mem.dv.getInt32(this.o, true) : this.mem.dv.getUint32(this.o, true);
    }
    set l(v: number) {
        this.mem.dv.setUint32(this.o, v >>> 0, true);
    }
    get w(): Int16Array {
        return unalignedView(this.mem, Int16Array, this.o, 2) as Int16Array;
    }
}

/** Typed-array-like view at an unaligned offset (rare: packed structs). */
function unalignedView(mem: Mem, ctor: TypedCtor, off: number, n: number): ArrayLike<number> {
    const size = ctor.BYTES_PER_ELEMENT;
    const get = (i: number): number => {
        const p = off + i * size;
        switch (ctor) {
            case Int8Array: return mem.dv.getInt8(p);
            case Uint8Array: return mem.dv.getUint8(p);
            case Int16Array: return mem.dv.getInt16(p, true);
            case Uint16Array: return mem.dv.getUint16(p, true);
            case Int32Array: return mem.dv.getInt32(p, true);
            default: return mem.dv.getUint32(p, true);
        }
    };
    const set = (i: number, v: number) => {
        const p = off + i * size;
        switch (ctor) {
            case Int8Array: case Uint8Array: mem.dv.setUint8(p, v & 0xff); break;
            case Int16Array: case Uint16Array: mem.dv.setUint16(p, v & 0xffff, true); break;
            default: mem.dv.setUint32(p, v >>> 0, true);
        }
    };
    return new Proxy({ length: n } as ArrayLike<number>, {
        get(t, k) {
            if (typeof k === 'string' && /^\d+$/.test(k)) return get(Number(k));
            return Reflect.get(t, k);
        },
        set(_t, k, v) {
            if (typeof k === 'string' && /^\d+$/.test(k)) { set(Number(k), v as number); return true; }
            return false;
        }
    });
}
