/* Translated from stalloc.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { exitProgram } from './stmisc';
import { dos_alloc, dos_free, dos_printstring } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function allocBuffer(size: number = 0): number {
    size = i16(size);
    let segment: number = 0;
    if ((segment = u16(dos_alloc(size))) < 0x10) {
        dos_printstring(D.strAllocError);
        exitProgram(0);
    }
    return u16(segment);
}

export function freeBuffer(segment: number = 0): void {
    segment = u16(segment);
    if (dos_free(segment) !== 0) {
        dos_printstring(D.strDeallocError);
        exitProgram(0);
    }
}
