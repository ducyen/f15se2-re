/* Translated from enmain.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, SYM, mem, at, TextCtx } from './endata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { MK_FP } from '../../c/cstd';
import { farPtr } from '../farmem';
import { showAwards, showReaction, showReport } from './enaward';
import { debriefLoop } from './enbrief';
import { allocBuffer, drawTextShadow, fadeIn, fadeOut, freeBuffer, initCursor, layoutText, pollMenuInput, readFile, readPicture, waitFrames } from './enui';
import { FP_OFF, FP_SEG, X, copyMem, decodePicture, drv_69b8, drv_69fe, drv_6a8a, drv_6b16, drv_6b2f, drv_6b34, drv_6b39, drv_6b3e, drv_6b7a, drv_6b7f, drv_6b8e, drv_6bb1, exit, farStrcpy, getTicks, installCBreakHandler, int86, loadPicToPage, movedata, rand, restoreCtrlBreak, restoreTimer, sprintf, srand, strcat, strcpy, strlen, sub_851a, sub_8573, sub_860e, sub_8ca8, waitFrame } from './enext';
void D; void ADDR; void mem; void comm; void at;

export async function main(): Promise<void> {
    initProgram();
    if (comm.commData.field30 === 0) {
        ++comm.gameData.field36;
    }
    D.endTerrain = 3;
    switch (comm.commData.flightEnd) {
    case 1:
        (await showCrash());
        break;
    case 2:
        if (endTerrainType()) {
            (await showRescue());
        } else {
            (await showCaptured());
        }
        break;
    case 3:
        (await showLanding());
        break;
    }
    (await showReport());
    (await debriefLoop());
    (await showAwards());
    (await showReaction());
    if (comm.gameData.field36 === 99) {
        comm.gameData.field4e = 1;
    }
    if ((comm.commData.flightEnd === 1) && (comm.commData.field30 === 0)) {
        comm.gameData.field4e = 2;
    }
    exitProgram(0x23);
}

export function endTerrainType(): number {
    return u8(D.endTerrain = D.terrainGrid[(comm.commData.endY >> 11) * 16 + (comm.commData.endX >> 11)] & 3);
}

export function buildNameIndex(): void {
    let n: number = 0;
    let i: number = 0;
    loadWorld();
    D.wldOffsets[0] = ADDR.wldReadBuf11;
    n = i16(1);
    for (i = i16(0); i < 750; i = i16(i + 1)) {
        if ((D.wldReadBuf11[i] === 0) && (n < 0x80)) {
            D.wldOffsets[((__t) => (n = i16(__t + 1), __t))(n)] = ADDR.wldReadBuf11 + i + 1;
        }
    }
}

export function loadWorld(): void {
    D.moveDst = farPtr(comm.commData.worldBuf); // (char far *)commData->worldBuf
    readFromWorldBuf(D.wldReadBuf1, 2, 1);
    readFromWorldBuf(ADDR.readItemSize, 2, 1);
    readFromWorldBuf(ADDR.groundUnitCount, 2, 1);
    readFromWorldBuf(ADDR.worldObjectCount, 2, 1);
    readFromWorldBuf(D.worldObjects, 16, D.readItemSize);
    readFromWorldBuf(ADDR.flightUnitCount, 2, 1);
    readFromWorldBuf(D.flightUnits, 36, D.flightUnitCount);
    readFromWorldBuf(D.wldReadBuf7, 0x80, 1);
    readFromWorldBuf(D.wldReadBuf8, 0x80, 1);
    readFromWorldBuf(D.wldReadBuf11, 1, 750);
    readFromWorldBuf(D.terrainGrid, 1, 0x100);
    readFromWorldBuf(ADDR.missionDistAccum, 2, 1);
    readFromWorldBuf(ADDR.escortMissionFlag, 2, 1);
    readFromWorldBuf(ADDR.missionMidX, 4, 4);
    readFromWorldBuf(D.targets, 18, 2);
    readFromWorldBuf(D.mapEvents, 6, 0x100);
}

export function readFromWorldBuf(ptr: any = 0, itemsz: number = 0, count: number = 0): void {
    itemsz = u16(itemsz);
    count = u16(count);
    let farptr: any = 0;
    farptr = ptr;
    movedata(FP_SEG(D.moveDst), FP_OFF(D.moveDst), FP_SEG(farptr), FP_OFF(farptr), itemsz * count);
    D.moveDst = ptrAdd(D.moveDst, (itemsz * count));
}

export function writeToWorldBuf(ptr: any = 0, itemsz: number = 0, count: number = 0): void {
    itemsz = u16(itemsz);
    count = u16(count);
    let farptr: any = 0;
    farptr = ptr;
    movedata(FP_SEG(farptr), FP_OFF(farptr), FP_SEG(D.moveDst), FP_OFF(D.moveDst), itemsz * count);
    D.moveDst = ptrAdd(D.moveDst, (itemsz * count));
}

export function rescueText(): void {
    let text = new Int8Array(200);
    strcpy(text, D.strRescue1);
    strcat(text, D.strRescue2);
    D.fillRect.fc = 4;
    D.fillRect.f4 = 0xfd;
    D.fillRect.f6 = 0xfe;
    layoutText(D.fillRect, text, 0xc8, 0x6d, 0x64, 8, 1);
}

export async function showRescue(): Promise<void> {
    showPicture(D.strRescue, rescueText);
    drv_6bb1(0x26);
    (await waitSelector(0xfa, 0xc0));
}

export async function showCaptured(): Promise<void> {
    D.captured = 1;
    showPicture(D.strTass, 0);
    drv_6bb1(0x26);
    D.fillRect.f4 = 0xf;
    D.fillRect.f6 = 0;
    (await waitSelector(0xa0, 0xc0));
}

export function initProgram(): void {
    initPointers();
    sub_860e(comm.commData.field1e);
    sub_860e(comm.commData.field1a);
    sub_860e(comm.commData.field1c);
    D.worldBufSeg = allocBuffer(0x88b8);
    poke_u16(SYM.picBuf, 0, 0);
    poke_u16(SYM.picBuf, 2, D.worldBufSeg);
    srand(getTicks());
    if (comm.commData.inputFlags & 1) {
        sub_851a(comm.commData.field48);
    }
    if (comm.commData.inputFlags & 2) {
        sub_8573();
    }
    installCBreakHandler();
    buildNameIndex();
    strcpy(D.pilotTitle, D.rankNames[comm.gameData.rank]);
    farStrcpy(ptrAdd(D.pilotTitle, strlen(D.pilotTitle)), comm.gameData.name);
    initGraphics();
    loadIcons();
    sub_8ca8();
}

export function initPointers(): void {
    // commData/gameData: the COMM segment found at 0:4F0 is fixed here (./comm).
}

export function initGraphics(): void {
    let ctx: any = 0;
    let i: number = 0;
    D.worldBufSeg = allocBuffer(0x88b8);
    poke_u16(SYM.picBuf, 0, 0);
    poke_u16(SYM.picBuf, 2, D.worldBufSeg);
    drv_69fe(0);
    for (ctx = D.fillRect, i = u16(0); i < 5; i = u16(i + 1), ctx = ptrAdd(ctx, +22)) {
        D.pageSegs[i] = drv_69b8(i);
        if (i !== 0) {
            drv_6b2f(D.pageSegs[i], i);
        }
        at(TextCtx, ctx).f0 = i;
        at(TextCtx, ctx).minY = at(TextCtx, ctx).minX = 0;
        at(TextCtx, ctx).maxY = 0xc7;
        at(TextCtx, ctx).maxX = 0x13f;
    }
}

export function loadIcons(): void {
    loadPicToPage(D.strRequestrPic, 2);
    drv_6b34();
    D.imgAirbase = drv_6b39(2, 0x138, 0xa1, 3, 5);
    D.imgBox = drv_6b39(2, 0xea, 0x68, 0x56, 0x14);
    D.imgCursor = drv_6b39(2, 0x135, 0xb8, 0xb, 0x10);
    D.imgRadar = drv_6b39(2, 0x13b, 0xa1, 5, 5);
    D.imgBase = drv_6b39(2, 0x13d, 0x9c, 3, 5);
    D.imgSite = drv_6b39(2, 0x132, 0xa1, 3, 5);
    D.imgShip = drv_6b39(2, 0x135, 0xa1, 3, 5);
    drv_6b3e();
    initCursor(D.imgCursor);
}

export function randomInt(n: number = 0): number {
    n = u16(n);
    return i16(((rand()) * n) >> 15);
}

export async function quitPrompt(clear: number = 0): Promise<void> {
    clear = i8(clear);
    let saved = new Uint8Array(768);
    let key: number = 0;
    drv_6bb1(0);
    copyMem(D.palette, saved, 0x300);
    fadeOut(1);
    if (clear) {
        drv_6a8a(0, 0, 0, 1, 0, 0, 0x140, 0xc8);
    }
    readPicture(D.strAdvPic, MK_FP(D.worldBufSeg, 0));
    decodePicture(D.worldBufSeg, D.pageSegs[0]);
    readFile(D.strAdvPal, D.palette);
    fadeIn(1);
    while (drv_6b7a() !== 0) {
        await waitFrame(); // the original busy-waits for a key
    }
    if ((key = i16(drv_6b7f() & 0x5f)) === 89) {
        exitProgram(0);
    } else {
        fadeOut(1);
        drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
        copyMem(saved, D.palette, 0x300);
        fadeIn(1);
    }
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
    if (code === 0) {
        int86(0x10, 3); // text mode
    }
    drv_6b8e();
    exit(code);
}

export function showPicture(name_: any = 0, draw: any = 0): void {
    let buf = new Int8Array(16);
    sprintf(buf, D.strPicFmt, name_);
    fadeOut(1);
    readPicture(buf, MK_FP(D.worldBufSeg, 0));
    decodePicture(D.worldBufSeg, D.pageSegs[1]);
    sprintf(buf, D.strPalFmt, name_);
    readFile(buf, D.palette);
    drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
    if (draw) {
        draw();
    }
    fadeIn(1);
    drv_6b16();
}

export async function waitSelector(x: number = 0, y: number = 0): Promise<number> {
    x = i16(x);
    y = i16(y);
    D.fillRect.fc = 3;
    drawTextShadow(D.fillRect, D.strPressSelector, x, y);
    return u8((await pollMenuInput(-1)));
}

export function crashText(): void {
    let msg: any = 0;
    switch (comm.commData.field28) {
    case 1:
        msg = D.strCrash1;
        break;
    case 2:
        msg = D.strCrash2;
        break;
    case 3:
        msg = D.strCrash3;
        break;
    case 4:
        msg = D.strCrash4;
        break;
    case 5:
        msg = D.strCrash5;
        break;
    case 6:
        msg = D.strCrash6;
        break;
    }
    D.fillRect.fc = 4;
    D.fillRect.f4 = 0xfd;
    D.fillRect.f6 = 0xfe;
    layoutText(D.fillRect, msg, 0xaf, 0x28, 0x78, 0xa, 1);
}

export async function showCrash(): Promise<void> {
    showPicture(D.strCemetary, crashText);
    drv_6bb1(0x25);
    (await waitSelector(0xeb, 0xac));
}

export function landingDraw(): void {
    let i: number = 0;
    let dg: number = 0;
    let db: number = 0;
    let to: any = 0;
    let t: number = 0;
    let dr: number = 0;
    loadPicToPage(D.strLanded2, 2);
    loadPicToPage(D.strLanded3, 3);
    loadPicToPage(D.strLanded4, 4);
    for (i = u16(0); i < 0x100; i = u16(i + 1)) {
        if ((D.mapEvents[i].kind & 0x3f) === 8) {
            break;
        }
    }
    if ((t = u16(D.mapEvents[i].time - D.mapEvents[0].time)) > 0x708) {
        t = u16(0x708);
    }
    if (t === 0) {
        copyMem(D.skyDay, ptrAdd(D.palette, 0xc0 * 3), 0x60);
    } else {
        to = (comm.commData.nightMission ? D.skyNight : D.skyDusk);
        for (i = u16(0); i < 0x20; i = u16(i + 1)) {
            dr = i32(peek_u8(to, 0) - D.skyDay[i * 3]);
            dg = i32(peek_u8(to, 1) - D.skyDay[(i * 3) + 1]);
            db = i32(peek_u8(to, 2) - D.skyDay[(i * 3) + 2]);
            D.palette[(0xc0 * 3) + (i * 3)] = idiv(dr * 0x708, t);
            D.palette[((0xc0 * 3) + (i * 3)) + 1] = idiv(dg * 0x708, t);
            D.palette[((0xc0 * 3) + (i * 3)) + 2] = idiv(db * 0x708, t);
        }
    }
}

export async function showLanding(): Promise<void> {
    let i: number = 0;
    let sy: number = 0;
    showPicture(D.strLanded1, landingDraw);
    drv_6bb1(0x27);
    (await waitFrames(0x78));
    drv_6a8a(2, 0, 0, 0, 0x33, 0x2c, 0xd2, 0x70);
    (await waitFrames(0xc));
    drv_6a8a(3, 0, 0, 0, 0x33, 0x1e, 0xd4, 0x60);
    (await waitFrames(0xc));
    drv_6a8a(4, 0, 0, 0, 0x34, 4, 0xd4, 0x6c);
    (await waitFrames(0xc));
    for (i = i16(0), sy = i16(0); i < 4; i = i16(i + 1), sy = i16(sy + 0x10)) {
        drv_6a8a(4, 0xd6, sy, 0, 0x80, 0x7e, 0x26, 0x10);
        (await waitFrames(0xc));
    }
    D.fillRect.f4 = 0xf;
    D.fillRect.f6 = 0;
    (await waitSelector(0xa0, 0xac));
    drv_6bb1(0);
}
