/* Translated from textfmt.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawStringAt, gfx_setFont } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function drawStringCentered(page: any = 0, str: any = 0, startx: number = 0, y: number = 0, endx: number = 0): void {
    startx = i16(startx);
    y = i16(y);
    endx = i16(endx);
    let width: number = 0;
    width = i16(stringWidth(page, str));
    drawStringAt(page, str, (idiv(endx - width, 2)) + startx, y);
}

export function stringWidth(page: any = 0, str: any = 0): number {
    let n: number = 0;
    let l: any = 0;
    let j: number = 0;
    l = str;
    j = i16(peek_i16(page, (6) * 2));
    n = i16(0);
    while ((peek_u8(l, 0)) !== 0) {
        n = i16(n + gfx_setFont(peek_u8(((__t: any) => (l = ptrAdd(__t, +1), __t))(l), 0), j));
    }
    return i16(n);
}

export function my_ltoa(value: number = 0, buf: any = 0): void {
    let i: number = 0;
    let k: number = 0;
    let p: any = 0;
    let n = new Int8Array(6);
    p = buf;
    if (value < 0) {
        value = i32(-value);
        poke_i8(p, 0, 45);
        p = ptrAdd(p, +1);
    }
    n[0] = value % 0xa;
    value = i32(idiv(value, 0xa));
    n[1] = value % 0xa;
    value = i32(idiv(value, 0xa));
    n[2] = value % 0xa;
    value = i32(idiv(value, 0xa));
    n[3] = value % 0xa;
    value = i32(idiv(value, 0xa));
    n[4] = value % 0xa;
    value = i32(idiv(value, 0xa));
    n[5] = value % 0xa;
    i = i8(0);
    for (k = i8(5); k > 0; k = i8(k - 1)) {
        if (n[k] !== 0) {
            break;
        }
    }
    do {
        if ((k === 2) && (i === 1)) {
            poke_i8(p, 0, 44);
            p = ptrAdd(p, +1);
        }
        poke_i8(p, 0, n[k] + 48);
        i = i8(1);
        p = ptrAdd(p, +1);
    } while ((k = i8(k - 1)) >= 0);
    poke_i8(p, 0, 0);
}

export function my_itoa(value: number = 0, buf: any = 0): void {
    value = i16(value);
    let n = new Int8Array(6);
    let i: number = 0;
    let k: number = 0;
    let p: any = 0;
    p = buf;
    if (value < 0) {
        value = i16(-value);
        poke_i8(p, 0, 0x2d);
        p = ptrAdd(p, +1);
    }
    n[0] = value % 0xa;
    value = i16(idiv(value, 0xa));
    n[1] = value % 0xa;
    value = i16(idiv(value, 0xa));
    n[2] = value % 0xa;
    value = i16(idiv(value, 0xa));
    n[3] = value % 0xa;
    value = i16(idiv(value, 0xa));
    n[4] = value % 0xa;
    value = i16(idiv(value, 0xa));
    n[5] = value % 0xa;
    i = i8(0);
    for (k = i8(5); k > 0; k = i8(k - 1)) {
        if (n[k] !== 0) {
            break;
        }
    }
    do {
        if ((k === 2) && (i === 1)) {
            poke_i8(p, 0, 0x2c);
            p = ptrAdd(p, +1);
        }
        poke_i8(p, 0, n[k] + 0x30);
        i = i8(1);
        p = ptrAdd(p, +1);
    } while ((k = i8(k - 1)) >= 0);
    poke_i8(p, 0, 0);
}
