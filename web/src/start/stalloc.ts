/* Translated from stalloc.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { cleanup, dos_alloc, dos_printstring, exit } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function allocBuffer(size: number = 0): number {
    size = i16(size);
    let segment: number = 0;
    0;
    if ((segment = u16(dos_alloc(size))) < 0x10) {
        cleanup();
        dos_printstring("Insufficient system memory - AllocBuffer$");
        exit(0);
    }
    0;
    return u16(segment);
}
