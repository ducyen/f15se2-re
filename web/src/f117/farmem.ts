/**
 * VGAME's far memory. Far pointers are numbers (seg << 16 | off), as stored in
 * the original data; `setFarResolver` (src/c/cstd.ts) lets peek/poke/ptrAdd
 * follow them:
 *
 *  - the program is loaded at segment 0, so the unrelocated segment values of
 *    the unpacked image are right as they are, and DGROUP is its paragraph in
 *    the image (`DGROUP_SEG`, 0x1e23 for VGAME 2.0): those pointers address its `mem`;
 *  - 0xa000 + n * 0x1000 are the MGRAPHIC pages (`pageSeg`);
 *  - everything else is conventional memory, where `allocParas` hands out the
 *    blocks the program asks DOS for (shape files, PIC buffers, overlays).
 */
import { gfx, PAGE_SIZE } from '../c/gfx';
import { type CPtr, MK_FP, ptrBytes, setFarResolver, setNearSegment } from '../c/cstd';
import { Mem } from '../c/mem';

/** Paragraph of the running program's DGROUP (0x1e23 for VGAME 2.0). */
export let DGROUP_SEG = 0;
let dgroupDv: DataView | null = null;
/** Conventional memory up to the pages, linear. */
export const conv = new Uint8Array(0xa0000 + 0x10000);
const convDv = new DataView(conv.buffer);
/** The same bytes as a Mem, for struct accessors on far data (COMM). */
export const convMem = new Mem(conv.buffer);
/** F117.COM's COMM block (its segment is at 0:4F0 in DOS): below the program, out of the way. */
export const COMM_SEG = 0x0800;
const pageDvs: DataView[] = [];

/** First free paragraph above DGROUP (64 KB) and the stack. */
let nextFree = 0;
/**
 * Make a program the running one: its DGROUP (`mem`, at paragraph `dgroupSeg`
 * of its image) is what near pointers and DGROUP far pointers address, and
 * the memory it allocates starts afresh above it. COMM and the rest of
 * conventional memory are kept, as DOS keeps them between START and VGAME.
 */
export function activateProgram(mem: Mem, dgroupSeg: number) {
    setNearSegment(mem.buf);
    dgroupDv = mem.dv;
    DGROUP_SEG = dgroupSeg;
    nextFree = dgroupSeg + 0x1000;
}
/** Clear COMM and the low memory around it (a fresh F117.COM). */
export function clearLowMemory() {
    conv.fill(0, 0, (COMM_SEG + 0x200) * 16);
}
/** _dos_allocmem: a block of n paragraphs; returns its segment, or 0 when memory is full. */
export function allocParas(n: number): number {
    if (nextFree + n > 0xa000) return 0;
    const seg = nextFree;
    nextFree += Math.max(1, n);
    return seg;
}
/** Paragraphs still free (DOS's answer to an allocation that is too big). */
export function freeParas(): number {
    return 0xa000 - nextFree;
}

setFarResolver((seg, off) => {
    if (seg === DGROUP_SEG && dgroupDv) return [dgroupDv, off];
    if (seg >= 0xa000) {
        const n = (seg - 0xa000) >> 12;
        const extra = ((seg - 0xa000) & 0xfff) * 16 + off;
        gfx.ensurePages(n + 1);
        const p = gfx.pages[n];
        let dv = pageDvs[n];
        if (!dv || dv.buffer !== p.buffer) dv = pageDvs[n] = new DataView(p.buffer, p.byteOffset, PAGE_SIZE);
        return [dv, extra];
    }
    return [convDv, seg * 16 + off];
});

/**
 * A C pointer of any form as a far pointer number (`(void far *)p`): near
 * numbers are in DGROUP; views of DGROUP, conventional memory or a page get
 * the segment of where they are.
 */
export function farPtr(p: CPtr): number {
    if (typeof p === 'number') return p >>> 16 ? p >>> 0 : MK_FP(DGROUP_SEG, p);
    const [b, o] = ptrBytes(p);
    if (dgroupDv && b.buffer === dgroupDv.buffer) return MK_FP(DGROUP_SEG, o);
    if (b.buffer === conv.buffer) return MK_FP(o >> 4, o & 15);
    for (let n = 0; n < gfx.pages.length; n++) {
        const pg = gfx.pages[n];
        if (b.buffer === pg.buffer && o >= pg.byteOffset && o < pg.byteOffset + PAGE_SIZE) return MK_FP(0xa000 + n * 0x1000, o - pg.byteOffset);
    }
    throw new Error('farPtr: a pointer outside the far memory');
}
