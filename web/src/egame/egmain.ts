/* Translated from egmain.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { loadRegion3D, waitFrameSync } from './eg3dview';
import { initMissionStrings, moveDataFar } from './egframe';
import { restoreInt9Handler, setInt9Handler } from './eginput';
import { load15Flt3d3 } from './egmath';
import { openBlitClosePic } from './egpic';
import { loadF15DgtlBin, restoreJoystickData } from './egstubs';
import { runGameLoop, setupDac } from './egsys';
import { FP_OFF, FP_SEG, X, audio_setup, audio_shutdown, copyJoystickData, exit, gfx_allocPage, gfx_copyRect, gfx_getModeFlag, gfx_getModecode, gfx_initOverlay, gfx_setDac, gfx_setDacAnimCount, gfx_setFadeSteps, gfx_setMonoFlag, gfx_storeBufPtr, gfx_waitRetrace, installCBreakHandler, int86, restoreCbreakHandler, restoreTimerIrqHandler, setTimerIrqHandler, setupInstrumentLayoutFar, setupOverlaySlots, strcpy } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function main(): number {
    setupOverlaySlots(comm.commData.gfxOvlAddr);
    setupOverlaySlots(comm.commData.miscOvlAddr);
    setupOverlaySlots(comm.commData.sndOvlAddr);
    D.hercFlag = comm.commData.setupMono;
    D.gfxModeUnset = ((comm.commData.gfxModeNum === 0) ? 1 : 0);
    installCBreakHandler();
    if (comm.commData.setupUseJoy === 1) {
        copyJoystickData(comm.commData.joyData);
    } else {
        D.joyAxes[0] = D.joyAxes[1] = 0x80;
    }
    gfxInit();
    gfx_initOverlay();
    gfx_setMonoFlag(comm.commData.setupMono);
    if (comm.gameData.theater < 2) {
        gfx_setFadeSteps(12);
    } else {
        gfx_setFadeSteps(16);
    }
    D.gfxBufPtr = comm.commData.gfxInitResult;
    setupInstrumentLayoutFar();
    drawCockpit();
    runGameSession();
    if (comm.commData.setupUseJoy === 1) {
        restoreJoystickData(comm.commData.joyData);
    }
    restoreCbreakHandler();
    0;
    exit(D.exitCode);
}

export function drawCockpit(): void {
    initMissionStrings();
    load15Flt3d3();
    strcpy(D.regnStr, D.scenarioPlh[comm.gameData.theater]);
    loadRegion3D();
    D.f15DgtlResult = loadF15DgtlBin();
    D.g_horizonGroundColor = peek_u8(X.g_world3dData, 47);
    if ((D.g_dacSupported = gfx_getModeFlag()) !== 0) {
        setupDac();
    }
    gfx_setDac(1);
    gfx_waitRetrace();
    if (gfx_getModecode() === 3) {
        openBlitClosePic("256pit.PIC", 1);
    } else {
        openBlitClosePic("cockpit.PIC", 1);
    }
    gfx_copyRect(1, 0, 96, 0, 0, 96, 320, 104);
    gfx_copyRect(1, 0, 96, 2, 0, 96, 320, 104);
}

export function runGameSession(): void {
    audio_shutdown();
    audio_setup(peek_i16(0x4fe, 0), D.f15DgtlResult);
    setTimerIrqHandler();
    if (comm.commData.setupUseJoy === 0) {
        setInt9Handler();
    }
    runGameLoop();
    moveDataFar();
    if (comm.commData.setupUseJoy === 0) {
        restoreInt9Handler();
    }
    gfx_setDacAnimCount(1);
    waitFrameSync(2);
    restoreTimerIrqHandler();
    audio_shutdown();
}

export function doNothing3(): void {
}

export function doNothing4(): void {
}

export function gfxInit(): void {
    let var_2: number = 0;
    gfx_allocPage(0);
    var_2 = i16(gfx_allocPage(1));
    gfx_storeBufPtr(var_2, 1);
    gfx_storeBufPtr(comm.commData.gfxInitResult, 2);
}
