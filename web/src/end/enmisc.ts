/* Translated from enmisc.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { readWorldData } from './enworld';
import { gfx_drawString, outp, setupWorldBufPtr } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function loadWorldStrings(): void {
    let strIdx: number = 0;
    let pos: number = 0;
    setupWorldBufPtr();
    D.worldDataReady = 1;
    readWorldData();
    D.worldStrings[0] = ptrAdd(D.worldStringBuf, 0);
    strIdx = i16(1);
    pos = i16(0);
    while (pos < 750) {
        if ((D.worldStringBuf[pos] === 0) && (strIdx < 100)) {
            D.worldStrings[((__t) => (strIdx = i16(__t + 1), __t))(strIdx)] = ptrAdd(D.worldStringBuf, pos + 1);
        }
        pos = i16(pos + 1);
    }
}

export function drawStringAtPos(s: any = 0, str: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    poke_i16(s, (4) * 2, x);
    poke_i16(s, (5) * 2, y);
    drawFarString(s, str);
}

export function farStrcpy(dst: any = 0, src: any = 0): void {
    while ((poke_i8(((__t: any) => (dst = ptrAdd(__t, +1), __t))(dst), 0, peek_i8(((__t: any) => (src = ptrAdd(__t, +1), __t))(src), 0))) !== 0) {
    }
}

export function drawFarString(s: any = 0, str: any = 0): void {
    let buf = new Int8Array(200);
    farStrcpy(buf, str);
    gfx_drawString(s, buf);
}

export function restoreVideoMode(): void {
}

export function restoreInterrupts(): void {
}

export function outportByte(port: number = 0, value: number = 0): void {
    port = i16(port);
    value = i16(value);
    outp(port, value);
}
