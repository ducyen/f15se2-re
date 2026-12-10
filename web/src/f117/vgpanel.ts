/* Translated from vgpanel.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawPanelButton, drawPanelDigits, playSound, restoreDriverMode } from './vgdraw';
import { setLeftMfdMode, setRightMfdMode, showMessage } from './vgmfd';
import { _bios_keybrd, drv_313, itoa, kbhit, strcat, strcpy, waitKey } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function drawPanelNumber(field: number = 0, value: number = 0): void {
    field = i16(field);
    value = i16(value);
    let str: any = 0;
    itoa(value, D.numberBuf, 10);
    str = D.paddedNumber;
    if (value > 99) {
        str = D.numberBuf;
    } else if (value > 9) {
        D.paddedNumber[1] = D.numberBuf[0];
        D.paddedNumber[2] = D.numberBuf[1];
    } else {
        D.paddedNumber[1] = 48;
        D.paddedNumber[2] = D.numberBuf[0];
    }
    drawPanelDigits(0, field, str);
}

export function drawPanelCounter3(): void {
    let value: number = 0;
    if (D.cockpitView) {
        value = i16(D.counter3Source);
        if (value > 9999) {
            value = i16(9999);
        }
        drawPanelNumber(3, idiv(value, 10));
    }
}

export function drawPanelCounter4(): void {
    if (D.cockpitView) {
        drawPanelNumber(4, D.counter4Value);
    }
}

export function pauseUntilKey(then?: () => void): void {
    let saved: number = 0;
    drv_313(0x19);
    saved = i16(D.word_2646);
    // the original waits here for a key other than P (do { while (!kbhit()); } while (key == P))
    waitKey((key) => {
        if ((key & 0x5f) === 0x50) return false;
        restoreDriverMode();
        D.word_2646 = saved;
        then?.();
        return true;
    });
}

export function redrawPanel(): void {
    let i: number = 0;
    for (i = i16(0); i < 37; i = i16(i + 1)) {
        if (D.panelButtons[i].active) {
            drawPanelButton(D.mfdPage1, i, 1);
            if (i < 4) {
                drawPanelButton(D.mfdPage3, i, 1);
            }
        }
    }
    setLeftMfdMode(D.word_deda);
    setRightMfdMode(D.word_dfdc);
    drawPanelCounter3();
    drawPanelCounter4();
    drawStoresCounts();
}

export function drawStoresCounts(): void {
    let type: number = 0;
    for (type = i16(1); type < 4; type = i16(type + 1)) {
        drawStoresCount(type);
    }
}

export function drawStoresCount(type: number = 0): void {
    type = i16(type);
    let count: number = 0;
    let str: any = 0;
    if (D.cockpitView) {
        itoa(count = i16(D.storesCount[type]), D.countBuf, 10);
        str = D.paddedCount;
        if (count > 9) {
            str = D.countBuf;
        } else {
            D.paddedCount[1] = D.countBuf[0];
        }
        drawPanelDigits(0, D.storesField[type], str);
    }
}

export function releaseCountermeasure(type: number = 0): void {
    type = i16(type);
    let slotg: number = 0;
    let i: number = 0;
    slotg = i16(-1);
    if ((D.storesCount[type]--) <= 0) {
        D.storesCount[type] = 0;
        showMessage(D.strStoresExhausted);
        return;
    }
    if (type === 3) {
        if ((D.decoys[0].timer === 0) && (!(D.word_3632 & 0x40))) {
            slotg = i16(0);
        }
    } else {
        for (i = i16(1); i < 4; i = i16(i + 1)) {
            if (D.decoys[i].timer === 0) {
                slotg = i16(i);
            }
        }
    }
    if (slotg !== (-1)) {
        D.decoys[slotg].x = D.ourX;
        D.decoys[slotg].z = D.ourZ;
        D.decoys[slotg].type = type;
        D.decoys[slotg].timer = (9 - (D.skillLevel * 2)) * D.word_3660;
        switch (type) {
        case 1:
            strcpy(D.messageBuf, D.strFlare);
            D.flareTimer = D.word_3660 * 3;
            break;
        case 2:
            strcpy(D.messageBuf, D.strChaff);
            D.chaffTimer = D.word_3660 * 3;
            break;
        case 3:
            strcpy(D.messageBuf, D.strDecoy);
            D.decoys[slotg].timer = D.decoys[slotg].timer << 3;
            break;
        }
        strcat(D.messageBuf, D.strReleased);
        showMessage(D.messageBuf);
    }
    drawStoresCount(type);
    playSound(15, 2);
}
