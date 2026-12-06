/**
 * Everything the translated END code calls that is not one of its own C
 * functions. Shared with START where the two programs use the same MGRAPHIC
 * slots and helpers (shared/*.c in the original).
 */
import { type CPtr, memcpy as cMemcpy } from '../c/cstd';
import { gfx, pageSeg } from '../c/gfx';
import { blitSpritePtr, picToPage } from '../start/stext';
import { D } from './endata.generated';

export {
    cleanup, closeFileWrapper, copyJoystickData, dos_printstring, drawStringAt, exit, fclose, fopen, getTimeOfDay, gfx_allocPage,
    gfx_commitPage, gfx_copyRect, gfx_drawLine as gfxDrawLineUnclipped, gfx_flipPage, gfx_getBufSize, gfx_getCurPageSeg, gfx_nop23,
    gfx_setColor, gfx_setDac, gfx_setFadeSteps, gfx_setFont, gfx_setMonoFlag, gfx_setPageN, gfx_storeBufPtr, gfx_switchColor,
    gfx_waitRetrace, installCBreakHandler, loadPic, misc_checkKeyBuf, misc_clearKeyFlags, misc_getKey, misc_readJoystick, mystrcat,
    mystrcpy, openFileWrapper, openShowPic, pollJoystick, restoreCbreakHandler, restoreTimerIrqHandler, setTimerIrqHandler,
    setupOverlaySlots, waitTick
} from '../start/stext';
export { gfx_drawString } from '../egame/egext';

const noop = (..._a: unknown[]) => 0;

/** END's timer interrupt (increaseTimerCounters; the counters are bytes here). */
export function endTimerTick() {
    D.timerCounter = (D.timerCounter + 1) & 0xff;
    D.timerCounter2 = (D.timerCounter2 + 1) & 0xff;
    D.timerCounter3 = (D.timerCounter3 + 1) & 0xff;
    D.timerCounter4 = (D.timerCounter4 + 1) & 0xff;
}

// ---------------------------------------------------------------- memory: every DOS buffer is a page
let nextPage = 2;
export function resetAllocator() {
    nextPage = 2;
}
export function dos_alloc(_paragraphs: number) {
    gfx.ensurePages(nextPage + 1);
    return pageSeg(nextPage++);
}
export const dos_free = (_seg: number) => 0;
export const gfx_getAuxBufSize = () => 0xfa00;
export const gfx_getCurPage = noop;
export const memcpy = (d: CPtr, s: CPtr, n: number) => cMemcpy(d, s, n);
export const outp = noop;
/** setupWorldBufPtr (enmisc.c): the world data START exported to COMM starts at commData + 0x7A. */
export function setupWorldBufPtr() {
    D.worldBufOffset = 0x7a;
    D.worldBufSegment = 0;
}

// ---------------------------------------------------------------- graphics
export const gfx_blitSprite = (p: CPtr) => blitSpritePtr(p);
export const gfx_setBlitOffset = (o: number) => gfx.setBlitOffset(o);
export const gfx_calcRowAddr = (col: number, row: number) => gfx.calcRowAddr(col, row);
/** Slots 0x3c/0x3d: the clip rectangle (relative to the blit offset) of the line slot. */
let clipMaxY = 199, clipMaxX = 319;
export const gfx_setOvlVal1 = (v: number) => {
    clipMaxY = v << 16 >> 16;
};
export const gfx_setOvlVal2 = (v: number) => {
    clipMaxX = v << 16 >> 16;
};
export function gfx_drawLine(x1: number, y1: number, x2: number, y2: number) {
    gfx.drawLineClipped(x1 << 16 >> 16, y1 << 16 >> 16, x2 << 16 >> 16, y2 << 16 >> 16, clipMaxX, clipMaxY);
}

// ---------------------------------------------------------------- pictures
const segPage = (seg: number) => (((seg & 0xffff) - 0xa000) >> 12) & 0xf;
export const decodePic = (h: number, seg: number) => picToPage(h, segPage(seg));
export const decodePicRaw = decodePic;
export const lseek = noop;
