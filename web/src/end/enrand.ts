/* Translated from enrand.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { getTimeOfDay } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function seedRandom(): void {
    srandInit(getTimeOfDay());
}

/** enfile.c srandInit. */
export function srandInit(seed: number = 0): void {
    D.randSeed = i16(seed);
    D.randState = 0;
}
