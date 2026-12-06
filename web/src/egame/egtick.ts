/* Translated from egtick.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { gfx_dacCycle } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function egAdvanceFrameTick(): void {
    D.g_frameSyncPending = 0;
    ++D.g_timerTickByte[0];
    ++D.g_frameTimingAccum;
    gfx_dacCycle();
}
