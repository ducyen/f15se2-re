/* Translated from eg3dmath.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
void D; void ADDR; void mem; void comm; void at;

export function sineInterp(angle: number = 0): number {
    angle = u16(angle);
    let idx: number = i16((angle >> 8) & 0xff);
    let frac: number = i16(angle & 0xff);
    let v0: number = i16(D.g_angleLut[idx]);
    let v1: number = i16(D.g_angleLut[idx + 1]);
    let step: number = i32((v1 - v0) * frac);
    return i16(v0 + (i16((step + 0x80) >> 8)));
}

export function sine(angle: number = 0): number {
    angle = i16(angle);
    return i16(sineInterp(angle));
}

export function cosine(angle: number = 0): number {
    angle = i16(angle);
    return i16(sineInterp((u16(angle)) + 0x4000));
}

export function fixedMulQ14(a: number = 0, b: number = 0): number {
    a = i16(a);
    b = i16(b);
    let p: number = i32((a) * (b));
    return i16(i16((p >> 15) + ((p >> 14) & 1)));
}

export function shiftLongLeftInPlace(count: number = 0, ptr: any = 0): void {
    count = i16(count);
    poke_i32(ptr, 0, peek_i32(ptr, 0) << count);
}

export function shiftLongRightInPlace(count: number = 0, ptr: any = 0): void {
    count = i16(count);
    poke_i32(ptr, 0, peek_i32(ptr, 0) >> count);
}
