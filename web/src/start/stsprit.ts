/* Translated from stsprit.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { gfx_blitSprite } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function showSprite(page: number = 0, x: number = 0, y: number = 0, src_x: number = 0, src_y: number = 0, width: number = 0, height: number = 0): void {
    page = i16(page);
    x = i16(x);
    y = i16(y);
    src_x = i16(src_x);
    src_y = i16(src_y);
    width = i16(width);
    height = i16(height);
    D.spriteParams.bufPtr = D.menuSprites;
    D.spriteParams.srcX = src_x;
    D.spriteParams.srcY = src_y;
    D.spriteParams.page = page;
    D.spriteParams.dstX = x;
    D.spriteParams.dstY = y;
    D.spriteParams.width = width;
    D.spriteParams.height = height;
    D.spriteParams.flags = 0x10;
    gfx_blitSprite(D.spriteParams);
}
