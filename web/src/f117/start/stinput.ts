/* Translated from stinput.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { quitPrompt } from './stinit';
import { drv_6b7a, drv_6b7f, drv_6b89, drv_6bb1, mouseButton, pollMouse, waitFrame } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function pollMenuInput(timeout: number = 0): Promise<number> {
    timeout = i16(timeout);
    const key__ = new Int16Array(1);
    let u: number = 0;
    let resulta: number = 0;
    while (timeout !== 0) {
        (await waitFrame());
        timeout = i16(timeout - 1);
        resulta = u8(0);
        if (comm.commData.inputFlags & 1) {
            if (drv_6b89(0) || drv_6b89(1)) {
                resulta = u8(1);
            }
        }
        if (comm.commData.inputFlags & 2) {
            pollMouse();
            if (mouseButton(0) || mouseButton(1)) {
                resulta = u8(1);
            }
        }
        if (!resulta) {
            break;
        }
    }
    resulta = u8(0);
    let atReadKey = true; // the original jumps into the loop at readKey
    do {
        if (!atReadKey) {
        if (resulta) {
            break;
        }
        (await waitFrame());
        timeout = i16(timeout - 1);
        if (comm.commData.inputFlags & 1) {
            if (drv_6b89(0)) {
                resulta = u8(1);
            }
            if (drv_6b89(1)) {
                resulta = u8(2);
            }
        }
        if (comm.commData.inputFlags & 2) {
            pollMouse();
            if (mouseButton(0)) {
                resulta = u8(1);
            }
            if (mouseButton(1)) {
                resulta = u8(2);
            }
        }
        }
        atReadKey = false;
        if (drv_6b7a() === 0) {
            key__[0] = i16(drv_6b7f());
            if (key__[0] === 0x1000) {
                (await quitPrompt());
            }
            poke_u8(key__, 1, 0);
            if (key__[0] === 0xd) {
                resulta = u8(1);
            }
            if (key__[0] === 0x1b) {
                resulta = u8(2);
            }
            if (key__[0] === 0x20) {
                resulta = u8(3);
            }
        }
    } while (timeout !== 0);
    return i16(resulta);
}

export async function waitMenuChoice(timeout: number = 0): Promise<number> {
    timeout = i16(timeout);
    let unused: number = 0;
    switch (u8((await pollMenuInput(timeout)))) {
    case 0:
        return i16(0);
    case 1:
        drv_6bb1(0x1a);
        return i16(0);
    case 2:
        drv_6bb1(0x23);
        return i16(0);
    case 3:
        drv_6bb1(0x1a);
        return i16(1);
    }
    return 0; // falls off the end (AX unspecified in C)
}
