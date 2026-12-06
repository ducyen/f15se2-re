/* Translated from eg3dgrid.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
void D; void ADDR; void mem; void comm; void at;

export function process3dg(lod: number = 0, col: number = 0, row: number = 0): number {
    lod = i16(lod);
    col = i16(col);
    row = i16(row);
    if (lod === 4) {
        col = i16(col + 2);
        row = i16(row + 2);
    }
    if ((((col < 0) || (row < 0)) || (col >= D.g_lodGridDim[lod])) || (row >= D.g_lodGridDim[lod])) {
        return i16(0);
    }
    switch (lod) {
    case 4:
        return i16(D.g_topLodGrid[col + (row << 3)]);
    case 3:
        return i16(D.buf1_3dg[col + (row << 4)]);
    case 2:
        return i16(D.buf2_3dg[((col & 3) + ((row & 3) << 2)) + (process3dg(3, col >> 2, row >> 2) << 4)]);
    case 1:
        return i16(D.buf3_3dg[((col & 3) + ((row & 3) << 2)) + (process3dg(2, col >> 2, row >> 2) << 4)]);
    case 0:
        return i16(D.buf4_3dg[((col & 3) + ((row & 3) << 2)) + (process3dg(1, col >> 2, row >> 2) << 4)]);
    }
    return 0;
}
