/**
 * DOS executables as data: the load image of an MZ file, unpacking LZEXE 0.91
 * (F-117A's VGAME/START/END.EXE are packed with it) when needed. Only the
 * image is rebuilt, not the relocations: enough to read the program's tables.
 *
 * LZEXE 0.91 layout: the packed data sits just below the unpacker, whose info
 * block (at CS:0 of the packed file) holds the original CS:IP, SS:SP and the
 * packed size in paragraphs. The stream mixes 16-bit control words (read LSB
 * first) with literal bytes and back-references of up to 13-bit distance.
 */

function u16(b: Uint8Array, o: number): number {
    return b[o] | (b[o + 1] << 8);
}

export function isMz(b: Uint8Array): boolean {
    return b.length > 0x1c && b[0] === 0x4d && b[1] === 0x5a;
}

export function isLzexe(b: Uint8Array): boolean {
    return isMz(b) && b[0x1c] === 0x4c && b[0x1d] === 0x5a && b[0x1e] === 0x39 && b[0x1f] === 0x31; // "LZ91"
}

/** The program's load image (unpacked if it is LZEXE 0.91 packed). */
export function exeImage(b: Uint8Array): Uint8Array {
    if (!isMz(b)) throw new Error('not an MZ executable');
    return isLzexe(b) ? unpackLzexe(b) : b.subarray(u16(b, 8) * 16);
}

export function unpackLzexe(b: Uint8Array): Uint8Array {
    const hdrParas = u16(b, 8), cs = u16(b, 0x16);
    const info = (hdrParas + cs) * 16;
    const packedParas = u16(b, info + 8);
    let p = (hdrParas + cs - packedParas) * 16;
    let out = new Uint8Array(Math.max(0x10000, packedParas * 16 * 3));
    let n = 0;
    const put = (v: number) => {
        if (n === out.length) {
            const bigger = new Uint8Array(out.length * 2);
            bigger.set(out);
            out = bigger;
        }
        out[n++] = v;
    };
    let bits = u16(b, p), count = 16;
    p += 2;
    const bit = () => {
        const v = bits & 1;
        if (--count === 0) {
            bits = u16(b, p);
            p += 2;
            count = 16;
        } else bits >>= 1;
        return v;
    };
    for (;;) {
        if (p >= b.length) throw new Error('LZEXE stream overrun');
        if (bit()) {
            put(b[p++]);
            continue;
        }
        let len: number, span: number;
        if (!bit()) {
            len = ((bit() << 1) | bit()) + 2;
            span = b[p++] | 0xff00;
        } else {
            span = b[p++];
            len = b[p++];
            span |= ((len & ~7) << 5) | 0xe000;
            len = (len & 7) + 2;
            if (len === 2) {
                len = b[p++];
                if (len === 0) break; // end of stream
                if (len === 1) continue; // segment change
                len++;
            }
        }
        const from = n + ((span << 16) >> 16);
        if (from < 0) throw new Error('LZEXE back-reference before start');
        for (let i = 0; i < len; i++) put(out[from + i]);
    }
    return out.slice(0, n);
}

/** The entry point (CS:IP relative to the load image), from the LZEXE info block when packed. */
export function exeEntry(b: Uint8Array): { cs: number; ip: number } {
    if (!isMz(b)) throw new Error('not an MZ executable');
    if (!isLzexe(b)) return { cs: u16(b, 0x16), ip: u16(b, 0x14) };
    const info = (u16(b, 8) + u16(b, 0x16)) * 16;
    return { cs: u16(b, info + 2), ip: u16(b, info) };
}
