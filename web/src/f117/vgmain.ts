/* Translated from vgmain.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { MK_FP, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawOrdnancePanel, loadRegion3D, waitFrameSync } from './vg3d';
import { load3dShapes, loadFile } from './vgdraw';
import { copyToPages, setMfdColor } from './vgmfd';
import { drawStoresCounts } from './vgpanel';
import { loadWorldState, saveWorldState } from './vgworld';
import { FP_OFF, FP_SEG, X, audio_shutdown, copyJoystickData, drv_1e7, drv_273, drv_313, exit, gfx_allocPage, gfx_initOverlay, gfx_setDacAnimCount, gfx_storeBufPtr, installCBreakHandler, int86, openBlitClosePic, restoreCbreakHandler, restoreInt9Handler, restoreJoystickData, restoreTimerIrqHandler, setFadeSteps, setInt9Handler, setTimerIrqHandler, setupOverlaySlots, strcpy, sub_1001_024c, sub_1088_0006, sub_10a8_0004, sub_f384 } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function main(): void {
    // commData/gameData: F117.COM's block (its segment at 0:4F0), here src/f117/comm.ts
    setupOverlaySlots(comm.commData.gfxOvl);
    setupOverlaySlots(comm.commData.miscOvl);
    setupOverlaySlots(comm.commData.sndOvl);
    installCBreakHandler();
    if (comm.commData.inputFlags & 1) {
        copyJoystickData(comm.commData.joyData);
    } else {
        D.joyAxes[0] = D.joyAxes[1] = 0x80;
    }
    gfxInit();
    gfx_initOverlay();
    setFadeSteps(0x4d);
    D.gfxBufPtr = comm.commData.gfxInitResult;
    drawCockpit();
    drawStoresCounts();
    runGameSession();
    if (comm.commData.inputFlags & 1) {
        restoreJoystickData(comm.commData.joyData);
    }
    restoreCbreakHandler();
    if (D.exitCode === 0) {
        // INT 10h AX=0003h: back to text mode
        int86(0x10, 3);
    }
    exit(D.exitCode);
}

export function drawCockpit(): void {
    loadWorldState();
    load3dShapes();
    strcpy(D.regnStr, D.regionNames[comm.gameData.theater]);
    loadRegion3D();
    if ((D.speechBuf = loadFile(D.strSpeechFile)) !== 0) {
        drv_313(0x28, D.speechBuf, D.speechSize, D.speechSizeHi);
    }
    drv_273();
    D.nightMission = comm.commData.nightMission;
    D.horizonColor = D.regionColor[comm.gameData.theater];
    D.dayMission = ((D.nightMission === 0) ? 1 : 0);
    D.gameStarted = 1;
    sub_1088_0006();
    setMfdColor(0);
    sub_1001_024c(D.mfdPage1, 0, 0, 0x13f, 0x5b);
    sub_1001_024c(D.mfdPage2, 0, 0, 0x13f, 0x5b);
    openBlitClosePic(D.strPitPic, 2);
    drawOrdnancePanel();
    copyToPages(0, 0x5b, 0x140, 0x6d);
    drawMfdFrames();
}

export function drawMfdFrames(): void {
    let c1a: number = 0;
    let c2: number = 0;
    sub_10a8_0004();
    if (D.dayMission) {
        c1a = i16(0xf);
        c2 = i16(0xa);
    } else {
        c1a = i16(0xa);
        c2 = i16(0xf);
    }
    drv_1e7(D.mfdPage3, 0, 0, 0x8c, 0x1d, c1a, c2);
    drv_1e7(D.mfdPage3, 0, 0x1e, 0x40, 0x25, c1a, c2);
    drv_1e7(D.mfdPage3, 0x26, 0x4b, 0x5b, 0x57, c1a, c2);
}

export function runGameSession(): void {
    // the BIOS floppy motor count at 0:440 (stop the motor soon): no floppy here
    audio_shutdown();
    if (!(comm.commData.inputFlags & 1)) {
        setInt9Handler();
    }
    setTimerIrqHandler();
    drv_313(0x17, 0);
    drv_313(0);
    saveWorldState();
    if (D.word_ba0e !== 0) {
        sub_f384(D.word_ba0e);
    }
    if (D.speechBuf !== 0) {
        drv_313(0x28, 0, 0, 0);
    }
    if (!(comm.commData.inputFlags & 1)) {
        restoreInt9Handler();
    }
    gfx_setDacAnimCount(1);
    waitFrameSync(2);
    restoreTimerIrqHandler();
}

export function doNothing3(): void {
}

export function doNothing4(): void {
}

export function gfxInit(): void {
    D.pageSegs[4] = D.pageSegs[0] = gfx_allocPage(0);
    D.pageSegs[1] = gfx_allocPage(1);
    gfx_storeBufPtr(D.pageSegs[1], 1);
    D.pageSegs[2] = comm.commData.gfxInitResult;
    gfx_storeBufPtr(comm.commData.gfxInitResult, 2);
}
