/* Translated from eg3dvp.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { gfx_calcRowAddr, gfx_setBlitOffset, gfx_setOvlVal2 } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function setupViewport(rect: any = 0): void {
    let height: number = 0;
    let width: number = 0;
    width = i16((peek_i16(rect, (10) * 2) - peek_i16(rect, (9) * 2)) + 1);
    height = i16((peek_i16(rect, (8) * 2) - peek_i16(rect, (7) * 2)) + 1);
    D.g_viewCenterX = ((width + 1) >> 1) - 1;
    D.g_viewCenterY = ((height + 1) >> 1) - 1;
    if (peek_i16(rect, (7) * 2) === 0) {
        D.g_viewCenterY = (peek_i16(rect, (8) * 2) === 199 ? 100 : 56);
    }
    gfx_setOvlVal2(width - 1);
    gfx_setBlitOffset(gfx_calcRowAddr(peek_i16(rect, (9) * 2), peek_i16(rect, (7) * 2)));
    D.g_clipMaxX = width - 1;
    D.g_clipMaxY = height - 1;
    D.g_overlayCenterX = ptrAdd(D.g_overlayBaseX, 0);
    D.g_overlayCenterY = ptrAdd(D.g_overlayBaseY, 0);
    if (D.g_halfScaleRender !== 0) {
        D.g_overlayCenterX = ptrAdd(D.g_overlayCenterX, ((8) * 2));
        D.g_overlayCenterY = ptrAdd(D.g_overlayCenterY, ((8) * 2));
    }
    if ((i8(D.g_hudVisible)) !== 0) {
        D.g_overlayCenterY = ptrAdd(D.g_overlayCenterY, ((16) * 2));
    }
}
