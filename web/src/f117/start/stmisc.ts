/* Translated from stmisc.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { freeBuffer } from './stalloc';
import { dos_printstring, drv_6b8e, drv_6bb1, exit, int86, rand, restoreCtrlBreak, restoreTimer } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function randomInt(n: number = 0): number {
    n = u16(n);
    return i16(rand() % n);
}

export function exitProgram(code: number = 0): void {
    code = i16(code);
    drv_6bb1(0);
    if (D.worldBufSeg) {
        freeBuffer(D.worldBufSeg);
    }
    if (D.cbreakHit) {
        restoreCtrlBreak();
    }
    if (D.timerHooked) {
        restoreTimer();
    }
    if (code <= 1) {
        int86(0x10, 3); // text mode
    }
    drv_6b8e();
    if (code === 1) {
        dos_printstring(D.exitMsg);
        code = i16(0);
    }
    exit(code);
}
