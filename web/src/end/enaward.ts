/* Translated from enaward.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { waitForKeyOrJoy } from './eninput';
import { clearRect } from './gfximpl';
import { drawStringCentered } from './textfmt';
import { cleanup, closeFileWrapper, decodePic, decodePicRaw, dos_alloc, dos_free, dos_printstring, exit, gfx_commitPage, gfx_flipPage, gfx_setFadeSteps, gfx_waitRetrace, lseek, mystrcat, mystrcpy, openFileWrapper, openShowPic } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function allocBuffer(size: number = 0): number {
    size = i16(size);
    let segment: number = 0;
    segment = u16(dos_alloc(size));
    if (segment < 0x10) {
        cleanup();
        dos_printstring("Insufficient system memory - AllocBuffer$");
        exit(0);
    }
    return u16(segment);
}

export function freeBuffer(segment: number = 0): void {
    segment = u16(segment);
    if (dos_free(segment) !== 0) {
        cleanup();
        dos_printstring("Buffer dealloc error$");
        exit(0);
    }
}

export function loadPicFromFile(name_: any = 0, segment: number = 0): void {
    segment = u16(segment);
    let handle: number = 0;
    handle = i16(openFileWrapper(name_, 0));
    decodePicRaw(handle, segment);
    closeFileWrapper(handle);
}

export function loadPicFromFileAt(name_: any = 0, segment: number = 0, off: number = 0, whence: number = 0): void {
    segment = u16(segment);
    off = i16(off);
    whence = i16(whence);
    let handle: number = 0;
    handle = i16(openFileWrapper(name_, 0));
    lseek(handle, off, whence);
    decodePic(handle, segment);
    closeFileWrapper(handle);
}

export async function showPostMissionAwards(): Promise<void> {
    let idx: number = 0;
    poke_i16(D.awardPage, (3) * 2, 0);
    award: {
    if (comm.commData.gfxModeChar !== 0) {
        break award;
    }
    if (comm.gameData.campaignProgress === 1) {
        gfx_setFadeSteps(3);
        (await openShowPic("desk.pic", peek_i16(D.awardPage, 0)));
        drawStringCentered(D.awardPage, "After ditching three very expensive aircraft,", 36, 179, 250);
        drawStringCentered(D.awardPage, "you are assigned a desk job.", 36, 188, 250);
        D.awardPageDesc.font = 4;
        D.awardPageDesc.color = 0;
        idx = i16(0);
        for (; (D.textBuf[idx] = comm.gameData.pilotName[idx]) !== 0; idx = i16(idx + 1)) {
        }
        drawStringCentered(D.awardPage, D.textBuf, 193, 153, 95);
        D.awardPageDesc.color = 7;
        D.awardPageDesc.font = 1;
    } else if (comm.gameData.campaignProgress === 2) {
        gfx_setFadeSteps(2);
        (await openShowPic("death.pic", peek_i16(D.awardPage, 0)));
        drawStringCentered(D.awardPage, "In the wake of the horrible crash,", 36, 173, 250);
        drawStringCentered(D.awardPage, "your family and friends mourn your loss.", 36, 182, 250);
    } else {
    if (((comm.gameData.rank) < 6) && (D.promoThresholds[comm.gameData.rank] < comm.gameData.totalScore)) {
        gfx_setFadeSteps(6);
        (await openShowPic("promo.pic", peek_i16(D.awardPage, 0)));
        D.awardPageDesc.color = 1;
        drawStringCentered(D.awardPage, "For your consistently successful missions,", 36, 174, 250);
        mystrcpy(D.textBuf, "you have been promoted to ");
        mystrcat(D.textBuf, D.rankNames[++comm.gameData.rank]);
        drawStringCentered(D.awardPage, D.textBuf, 36, 183, 250);
        gfx_commitPage();
        gfx_flipPage();
        (await waitForKeyOrJoy());
    }
    idx = i16(4);
    for (; idx >= 0; idx = i16(idx - 1)) {
        if (D.missionScore > D.medalThresholds[idx]) {
            break;
        }
    }
    if (idx < 0) {
        break award;
    }
    if (comm.gameData.medals & (1 << (i8(idx)))) {
        break award;
    }
    (await gfx_waitRetrace());
    gfx_setFadeSteps(10);
    (await openShowPic("medal.pic", peek_i16(D.awardPage, 0)));
    D.awardPageDesc.color = 0xf;
    drawStringCentered(D.awardPage, "For your outstanding performance, you receive", 36, 174, 250);
    mystrcpy(D.textBuf, "the ");
    mystrcat(D.textBuf, D.medalNames[idx]);
    drawStringCentered(D.awardPage, D.textBuf, 36, 183, 250);
    comm.gameData.medals = comm.gameData.medals | (1 << (i8(idx)));
    }
    gfx_commitPage();
    gfx_flipPage();
    (await waitForKeyOrJoy());
    }
    clearRect(D.awardPage, 0, 0, 319, 199);
    gfx_flipPage();
}
