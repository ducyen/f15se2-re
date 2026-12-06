/* Translated from entext.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { gfx_drawString, gfx_setFont, memcpy } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function drawWrappedText(page: any = 0, str: any = 0, maxWidth: number = 0, x: number = 0, y: number = 0, lineHeight: number = 0): void {
    maxWidth = u16(maxWidth);
    x = i16(x);
    y = i16(y);
    lineHeight = i16(lineHeight);
    let font: number = 0;
    let lineStart: any = 0;
    let scan: any = 0;
    let charCount: number = 0;
    let d: number = 0;
    let strBegin: any = 0;
    let running: number = 0;
    let pixWidth: number = 0;
    let buf = new Int8Array(1000);
    strBegin = str = ptrAdd(str, 0); // near offsets, so the pointer comparison below works
    lineStart = str;
    scan = str;
    font = i16(peek_i16(page, (6) * 2));
    poke_i16(page, (5) * 2, y);
    running = i8(1);
    do {
        if (running === 0) {
            return;
        }
        pixWidth = u16(charCount = i16(0));
        while ((((pixWidth < maxWidth) && ((peek_u8(scan, 0)) !== 0)) && ((peek_u8(scan, 0)) !== 13)) && ((peek_u8(scan, 0)) !== 10)) {
            pixWidth = u16(pixWidth + gfx_setFont(peek_u8(((__t: any) => (scan = ptrAdd(__t, +1), __t))(scan), 0), font));
            charCount = i16(charCount + 1);
        }
        if (pixWidth >= maxWidth) {
            scan = ptrAdd(scan, -1);
            charCount = i16(charCount - 1);
        }
        while (((((((peek_u8(scan, 0)) !== 32) && ((peek_u8(scan, 0)) !== 0)) && ((peek_u8(scan, 0)) !== 13)) && ((peek_u8(scan, 0)) !== 10)) && ((peek_u8(scan, 0)) !== 45)) && (scan > strBegin)) {
            scan = ptrAdd(scan, -1);
            charCount = i16(charCount - 1);
        }
        if ((peek_u8(scan, 0)) === 45) {
            charCount = i16(charCount + 1);
        }
        if ((peek_u8(scan, 0)) === 0) {
            running = i8(0);
        }
        if (charCount !== 0) {
            memcpy(buf, lineStart, charCount);
            buf[charCount] = 0;
            poke_i16(page, (4) * 2, x);
            gfx_drawString(page, buf);
            poke_i16(page, (5) * 2, peek_i16(page, (5) * 2) + lineHeight);
            if ((peek_u8(scan, 0)) === 13) {
                poke_i16(page, (5) * 2, peek_i16(page, (5) * 2) + 2);
            }
        }
        scan = ptrAdd(scan, +1);
        lineStart = scan;
    } while (1);
}
