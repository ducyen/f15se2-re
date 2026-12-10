/**
 * VGAME's far memory. Far pointers are numbers (seg << 16 | off), as stored in
 * the original data; `setFarResolver` (src/c/cstd.ts) lets peek/poke/ptrAdd
 * follow them:
 *
 *  - the program is loaded at segment 0, so the unrelocated segment values of
 *    the unpacked image are right as they are, and DGROUP is its paragraph in
 *    the image (`DGROUP_SEG`, 0x1e23 for VGAME 2.0): those pointers address `mem`;
 *  - 0xa000 + n * 0x1000 are the MGRAPHIC pages (`pageSeg`);
 *  - everything else is conventional memory, where `allocParas` hands out the
 *    blocks the program asks DOS for (shape files, PIC buffers, overlays).
 */
import { gfx, PAGE_SIZE } from '../c/gfx';
import { setFarResolver } from '../c/cstd';
import { Mem } from '../c/mem';
import { mem } from './vgdata.generated';

export let DGROUP_SEG = 0x1e23;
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
export function resetFarMemory(dgroupSeg: number) {
    DGROUP_SEG = dgroupSeg;
    nextFree = dgroupSeg + 0x1000;
    conv.fill(0, (COMM_SEG + 0x200) * 16);
}
resetFarMemory(DGROUP_SEG);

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
    if (seg === DGROUP_SEG) return [mem.dv, off];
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
