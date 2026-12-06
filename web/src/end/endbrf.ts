/* Translated from endbrf.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { allocBuffer, freeBuffer } from './enaward';
import { animateFlightPath, calcMissionScore, processMenuItems, selectMenuItem } from './enbrief';
import { clearRect } from './gfximpl';
import { drawStringCentered } from './textfmt';
import { waitTick, drawStringAt, fclose, fopen, gfx_blitSprite, gfx_commitPage, gfx_flipPage, gfx_getBufSize, gfx_setFadeSteps, gfx_waitRetrace, loadPic, misc_getKey, misc_readJoystick, openShowPic, restoreTimerIrqHandler, setTimerIrqHandler } from './enext';
void D; void ADDR; void mem; void comm; void at;

export async function debriefMainLoop(): Promise<void> {
    let p = new Int8Array(2);
    let a: number = 0;
    let b: number = 0;
    let c: number = 0;
    let d = new Int8Array(3);
    let e: number = 0;
    let f = new Int8Array(2);
    let g: number = 0;
    let h = new Int8Array(2);
    p[0] = 0xd;
    p[1] = 0;
    d[0] = 9;
    d[1] = 0xa;
    d[2] = 0;
    h[0] = 0x8e;
    h[1] = 0;
    f[0] = 0x8f;
    f[1] = 0;
    while (!(D.worldBufHandle = fopen(D.theaterSprFiles[comm.gameData.theater], "rb"))) {
    clearRect(D.debriefPage, 0, 0, 319, 199);
    drawStringCentered(D.debriefPage, "Please insert scenario disk", 0, 90, 319);
    poke_i16(D.debriefPage, (6) * 2, 4);
    drawStringCentered(D.debriefPage, "<Press a key when ready>", 0, 100, 319);
    poke_i16(D.debriefPage, (6) * 2, 1);
    gfx_flipPage();
    (await misc_getKey());
    }
    (await gfx_waitRetrace());
    fclose(D.worldBufHandle);
    gfx_setFadeSteps(9);
    D.spriteBufSeg = allocBuffer(gfx_getBufSize());
    loadPic(D.theaterSprFiles[comm.gameData.theater], D.spriteBufSeg);
    a = i16(D.spriteBufSeg);
    while (!(D.worldBufHandle = fopen("dbicons.spr", "rb"))) {
    clearRect(D.debriefPage, 0, 0, 319, 199);
    drawStringCentered(D.debriefPage, "Please insert F15 Disk A", 0, 90, 319);
    poke_i16(D.debriefPage, (6) * 2, 4);
    drawStringCentered(D.debriefPage, "<Press a key when ready>", 0, 100, 319);
    poke_i16(D.debriefPage, (6) * 2, 1);
    gfx_flipPage();
    (await misc_getKey());
    }
    (await gfx_waitRetrace());
    fclose(D.worldBufHandle);
    gfx_setFadeSteps(8);
    (await openShowPic("dbicons.spr", 1));
    D.spriteMapAreaDef.bufPtr = a;
    D.spriteStatusBarDef.bufPtr = a;
    D.spriteAirDef.bufPtr = a;
    D.spriteAirBlinkDef.bufPtr = a;
    D.spriteSamDef.bufPtr = a;
    D.spriteSamBlinkDef.bufPtr = a;
    D.spriteGroundDef.bufPtr = a;
    D.spriteGroundBlinkDef.bufPtr = a;
    D.spriteBombDef.bufPtr = a;
    D.spriteBombBlinkDef.bufPtr = a;
    D.spriteWaypointDef.bufPtr = a;
    D.spriteWaypointBlinkDef.bufPtr = a;
    (await gfx_waitRetrace());
    clearRect(D.debriefPage, 0, 0, 319, 199);
    gfx_blitSprite(D.spriteMapArea);
    gfx_blitSprite(D.spriteStatusBar);
    poke_i16(D.debriefPage, (2) * 2, 0);
    drawStringAt(D.debriefPage, "  MISSION DEBRIEFING\u0000", 106, 1);
    poke_i16(D.debriefPage, (2) * 2, 6);
    e = i16(150);
    c = i16(0);
    do {
        drawStringAt(D.debriefPage, D.debriefMenuStrings[c], 236, e);
        e = i16(e + 10);
        c = i16(c + 1);
    } while (c < 2);
    g = i16(0);
    D.ejectedFlag = 1;
    D.curRecordIdx = 0;
    gfx_commitPage();
    gfx_flipPage();
    setTimerIrqHandler();
    b = i16(1);
    do {
        D.debriefMenuItems[g].state = 2;
        processMenuItems(D.debriefMenuItems, D.menuItemUnused, 2, 250, (g * 10) + 151, D.debriefPage2);
        g = i16((await selectMenuItem(D.debriefMenuItems, D.menuItemUnused, 2, D.cursorBoundsPtr, D.debriefPage2)));
        switch (g) {
        case 0:
            (await animateFlightPath(D.debriefPage2));
            if (D.animExitFlag === 1) {
                g = i16(1);
            }
            break;
        case 1:
            b = i16(0);
            break;
        }
        if (comm.commData.setupUseJoy === 1) {
            while (misc_readJoystick(0)) {
            }
            D.timerCounter = 0;
            while (D.timerCounter <= 5) { await waitTick();
            }
            while (misc_readJoystick(0)) {
            }
        }
    } while (b);
    restoreTimerIrqHandler();
    (await gfx_waitRetrace());
    D.missionScore = calcMissionScore(D.totalFlightRecords);
    comm.gameData.hallOfFameEligible = 0;
    if (comm.commData.gfxModeChar === 0) {
        comm.gameData.hallOfFameEligible = D.missionScore;
        if ((comm.gameData.lastScore) < (u32(D.missionScore))) {
            comm.gameData.lastScore = D.missionScore;
        }
        comm.gameData.totalScore = comm.gameData.totalScore + D.missionScore;
        if (comm.commData.setupDone === 1) {
            comm.gameData.campaignProgress = 2;
        }
        if ((comm.commData.setupDone === 2) && (comm.commData.continueFlag === 0)) {
            if ((++comm.gameData.rankHigh) >= 3) {
                comm.gameData.campaignProgress = 1;
            }
        }
    }
    freeBuffer(D.spriteBufSeg);
}
