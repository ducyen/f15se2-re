/**
 * Everything the translated START code calls that is not one of its own C
 * functions. The stdio, keyboard and C runtime pieces are shared with EGAME.
 */
import { type CPtr, cstr, memset, strcat, strcmp as cStrcmp, strcpy, strlen } from '../c/cstd';
import { gfx } from '../c/gfx';

export { abs, fclose, fopen, fread, getch, getTimeOfDay, rand, srand } from '../egame/egext';

export const mystrcpy = (d: CPtr, s: CPtr) => strcpy(d, s);
export const mystrcat = (d: CPtr, s: CPtr) => strcat(d, s);
export const mystrlen = (s: CPtr) => strlen(s);
export const strcmp = (a: CPtr, b: CPtr) => cStrcmp(a, b);
export const nearmemset = (d: CPtr, v: number, n: number) => memset(d, v, n);
/** doNothing2: a debug print in the original. */
export const doNothing2 = (msg: CPtr, ..._a: number[]) => {
    console.debug('[start]', cstr(msg));
};

/** gfx_blitSprite (slot 0x11): SpriteParams block. */
export function gfx_blitSprite(p: { bufPtr: number; srcX: number; srcY: number; page: number; dstX: number; dstY: number; width: number; height: number }) {
    gfx.blitSprite([p.bufPtr, p.srcX, p.srcY, p.page, p.dstX, p.dstY, p.width, p.height]);
}
