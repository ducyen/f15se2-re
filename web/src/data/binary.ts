/** Little-endian cursor over a byte buffer, mirroring the fread() calls of the C loaders. */
export class BinaryReader {
    private readonly view: DataView;
    pos = 0;

    constructor(readonly bytes: Uint8Array) {
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    get remaining(): number {
        return this.bytes.length - this.pos;
    }

    u8(): number {
        this.check(1);
        return this.bytes[this.pos++];
    }

    i16(): number {
        this.check(2);
        const v = this.view.getInt16(this.pos, true);
        this.pos += 2;
        return v;
    }

    u16(): number {
        this.check(2);
        const v = this.view.getUint16(this.pos, true);
        this.pos += 2;
        return v;
    }

    i32(): number {
        this.check(4);
        const v = this.view.getInt32(this.pos, true);
        this.pos += 4;
        return v;
    }

    bytesN(n: number): Uint8Array {
        this.check(n);
        const out = this.bytes.slice(this.pos, this.pos + n);
        this.pos += n;
        return out;
    }

    i16Array(n: number): Int16Array {
        const out = new Int16Array(n);
        for (let i = 0; i < n; i++) out[i] = this.i16();
        return out;
    }

    u16Array(n: number): Uint16Array {
        const out = new Uint16Array(n);
        for (let i = 0; i < n; i++) out[i] = this.u16();
        return out;
    }

    private check(n: number) {
        if (this.pos + n > this.bytes.length) {
            throw new RangeError(`read past end (${this.pos}+${n} > ${this.bytes.length})`);
        }
    }
}

/** Signed 16-bit read at an absolute offset. */
export function readI16(bytes: Uint8Array, off: number): number {
    const v = bytes[off] | (bytes[off + 1] << 8);
    return v & 0x8000 ? v - 0x10000 : v;
}

export function readU16(bytes: Uint8Array, off: number): number {
    return bytes[off] | (bytes[off + 1] << 8);
}
