/* Translated from eninput.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { cleanup, exit, misc_checkKeyBuf, misc_getKey, misc_readJoystick, restoreCbreakHandler } from './enext';
void D; void ADDR; void mem; void comm; void at;

export async function clearKeybuf(): Promise<void> {
    while ((await misc_checkKeyBuf()) === 0) {
        (await misc_getKey());
    }
}

export async function waitForKeyOrJoy(): Promise<void> {
    let key: number = 0;
    if (comm.commData.setupUseJoy === 1) {
        do {
            if ((await misc_checkKeyBuf()) === 0) {
                break;
            }
        } while (misc_readJoystick(0) === 0);
        if ((await misc_checkKeyBuf()) !== 0) {
            key = -1;
        }
    }
    if (key !== -1) key = i16((await misc_getKey()));
    if ((key === 0x1000) || (D.quitFlag !== 0)) {
        cleanup();
        if (D.quitFlag !== 0) {
            restoreCbreakHandler();
        }
        exit(0);
    }
}
