/**
 * Everything END's translated C calls that the original wrote in assembly or took
 * from the C library. Most of it is START's (../start/stext.ts: the same library and
 * driver slots, at other addresses); what touches END's data segment is here.
 */
import { type CPtr, memset as cMemset, ptrBytes, cstr } from '../../c/cstd';
import { gfx, LAYER_PAGE } from '../../c/gfx';
import { decodePic } from '../../data/pic';
import { dac } from '../vgext';
import { host } from '../../egame/host';
import { startHost, biosTicks } from '../start/stext';
import { mem } from './endata.generated';
export { FP_OFF, FP_SEG, X, abs, exit, int86, memcpy, movedata, rand, srand, strcat, strcpy, strlen } from '../vgext';
export {
    copyMem, decodePicture, dos_alloc, dos_close, dos_free, dos_open, dos_printstring, dos_read, drawLine, fillBox,
    getTicks, pointDistance, restoreCtrlBreak, restoreTimer, setPalette, sprintf, sub_816f, sub_845a, sub_8573, sub_860e,
    sub_8ca8, drv_69b8, drv_69d1, drv_69fe, drv_6a26, drv_6a8a, drv_6aa3, drv_6b11, drv_6b16, drv_6b2f, drv_6b34, drv_6b39,
    drv_6b3e, drv_6b7a, drv_6b7f, drv_6b89, drv_6b8e, drv_6bb1,
} from '../start/stext';

const noop = (..._a: unknown[]) => 0;

// END's data: the mouse (7214, 7216; buttons 23f8, 23f9), the palette queue (1ee8, 1f24)
const MOUSE_X = 0x7214, MOUSE_Y = 0x7216, BUTTONS = 0x23f8, PAL_QUEUE = 0x1ee8, PAL_QUEUE_LEN = 0x1f24;

export const zeroMem = (p: CPtr, n: number) => cMemset(p, 0, n);
/** 22ea: an empty routine (where START draws more of the awards). */
export const doNothing3 = noop;
/** 44a4: button 0 (left) or 1 (right) as pollMouse last read it. */
export const mouseButton = (b: number) => mem.u8[b & 0xff ? BUTTONS + 1 : BUTTONS];
/** 44b9: INT 33h function 3: the position (x halved) and the buttons. */
export function pollMouse(): void {
    const m = startHost.mouse;
    mem.dv.setUint16(MOUSE_X, Math.max(0, Math.min(319, m.x | 0)), true);
    mem.dv.setUint16(MOUSE_Y, Math.max(0, Math.min(199, m.y | 0)), true);
    mem.u8[BUTTONS] = m.buttons & 1 ? 1 : 0;
    mem.u8[BUTTONS + 1] = m.buttons & 2 ? 1 : 0;
}
/** 451b: move the mouse to (mouseX, mouseY), as END does when the keys move its pointer. */
export function sub_85a7(): number {
    startHost.mouse.x = mem.dv.getInt16(MOUSE_X, true);
    startHost.mouse.y = mem.dv.getInt16(MOUSE_Y, true);
    return 0;
}
/** 448e: the joystick calibration (20 words from a far pointer); no joystick here. */
export const sub_851a = noop;
/** 4557: END's Ctrl-Break handler (int 1Bh): nothing to install here. */
export const installCBreakHandler = noop;
/** 4b72: copy a far string to a near buffer. */
export function farStrcpy(dst: CPtr, src: CPtr): void {
    const [db, d] = ptrBytes(dst), [sb, s] = ptrBytes(src);
    let i = 0;
    do db[d + i] = sb[s + i]; while (sb[s + i++] !== 0);
}
/** 42be: the whole DAC from END's palette (1f25) through the BIOS. */
export function lib_42be(): void {
    for (let i = 0; i < 768; i++) dac[i] = mem.u8[0x1f25 + i] & 0x3f;
}
/**
 * 4393: wait for the next timer frame, then hand the palette changes queued for it
 * (first, offset, count) to the DAC.
 */
export async function waitFrame(): Promise<void> {
    if (startHost.frame) await startHost.frame();
    biosTicks(18.2065 / 70);
    const n = mem.u8[PAL_QUEUE_LEN];
    for (let i = 0; i < n; i++) {
        const e = PAL_QUEUE + i * 6, first = mem.dv.getUint16(e, true), off = mem.dv.getUint16(e + 2, true), count = mem.dv.getUint16(e + 4, true);
        for (let k = 0; k < count * 3 && first * 3 + k < 768; k++) dac[first * 3 + k] = mem.u8[(off + k) & 0xffff] & 0x3f;
    }
    mem.u8[PAL_QUEUE_LEN] = 0;
}
/** 100d: open a PIC file and decode it into a page (the original streams it through a buffer at DGROUP 1c77). */
export function loadPicToPage(name: CPtr, page: number): void {
    const file = host.files?.get(cstr(name).toUpperCase());
    if (!file) throw new Error(`END: cannot open ${cstr(name)}`);
    page &= 0xff;
    gfx.ensurePages(page + 1);
    gfx.pages[page].set(decodePic(file).subarray(0, gfx.pages[page].length));
    gfx.layers[page].fill(LAYER_PAGE);
}
