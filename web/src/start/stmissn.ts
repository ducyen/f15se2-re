/* Translated from stmissn.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { clearRect, drawLineWrapper } from './gfximpl';
import { buildTargetLabel, getItemCoordStr } from './stgen';
import { blinkPilot } from './stpilot';
import { showSprite } from './stsprit';
import { drawStringCentered } from './textfmt';
import { waitTick, cleanup, closeFileWrapper, drawStringAt, exit, fclose, fopen, gfx_blitToCurrent, gfx_copyRect, gfx_nop23, gfx_setColor, gfx_setDac, gfx_setFadeSteps, gfx_setMonoFlag, gfx_setPageN, gfx_switchColor, inp, intDispatch, misc_checkKeyBuf, misc_getKey, misc_readJoystick, mystrcat, mystrcpy, nearmemset, openFileWrapper, openShowPic, picBlit, pollJoystick, restoreCbreakHandler, restoreTimerIrqHandler, setTimerIrqHandler } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function clearKeybuf(): Promise<void> {
    while ((await misc_checkKeyBuf()) === 0) {
        (await misc_getKey());
    }
}

export async function waitJoyKey(): Promise<void> {
    while ((await joyOrKey()) === 0) {
    }
}

export async function joyOrKey(): Promise<number> {
    if (comm.commData.setupUseJoy === 1) {
        if (misc_readJoystick(0) !== 0) {
            return i16(1);
        }
    }
    if (D.cbreakHit !== 0) {
        cleanup();
        restoreCbreakHandler();
        exit(0);
    }
    if ((await misc_checkKeyBuf()) !== 0) {
        return i16(0);
    }
    if ((await misc_getKey()) === 0x1000) {
        cleanup();
        exit(0);
    }
    return i16(1);
}

export async function waitMdaCgaStatus(iter: number = 0): Promise<void> {
    iter = i16(iter);
    // one vertical retrace per iteration
    while (iter-- > 0) {
        await waitTick();
    }
}

export function drawLine(pageNum: any = 0, x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0, color: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    color = i16(color);
    gfx_setPageN(peek_i16(pageNum, 0));
    gfx_setColor(color);
    D.lineX1 = x1;
    D.lineY1 = y1;
    D.lineX2 = x2;
    D.lineY2 = y2;
    drawLineWrapper();
    gfx_nop23();
}

export async function showPic640(filename: any = 0): Promise<void> {
    let fileHandle: number = 0;
    D.intRegs[1] = 0;
    D.intRegs[0] = 0x10;
    intDispatch(0x10, D.intRegs, D.intRegs);
    gfx_setDac(4);
    fileHandle = i16(openFileWrapper(filename, 0));
    picBlit(fileHandle, 0);
    closeFileWrapper(fileHandle);
}

export async function missionSelect(): Promise<void> {
    let index: number = 0;
    let count: number = 0;
    gfx_setDac(1);
    gfx_setFadeSteps(0);
    (await openShowPic("Wall.Pic", peek_i16(D.page1NumPtr, 0)));
    clearBriefing();
    nearmemset(D.scenarioFoundArr, 0, 5);
    comm.gameData.difficulty = (await missionMenuSelect(D.missDiffLevels, D.missDiffDesc, "DIFFICULTY", comm.gameData.difficulty));
    selectTheater: for (;;) {
    if (comm.gameData.theater > 4) {
        comm.gameData.theater = 4;
    }
    (await checkDiskA());
    nearmemset(D.scenarioFoundArr, 0, 5);
    comm.gameData.theater = (await missionMenuSelect(D.missTheaNames, D.missTheaDesc, "THEATER", comm.gameData.theater));
    if (comm.gameData.theater === 4) {
        for (count = i16(4), index = i16(0); index < 4; index = i16(index + 1)) {
            poke_i8(D.plh3d3Ptr, 0, peek_i8(D.scenarioCodePtr[index], 0));
            poke_i8(D.plh3d3Ptr, 1, peek_i8(ptrAdd(D.scenarioCodePtr[index], 1), 0));
            if (D.scenarioFoundArr[index] = (((D.fileHandle = fopen(D.plh3d3Ptr, "rb")) === 0) ? 1 : 0)) {
                count = i16(count - 1);
            }
            fclose(D.fileHandle);
        }
        if (count === 0) {
            clearBriefing();
            drawStringCentered(D.page1NumPtr, "No scenario files found", 113, 60, 185);
            drawStringCentered(D.page1NumPtr, "See Technical Supplement", 113, 72, 185);
            D.enableHighlight = 0;
            D.timerCounter3 = 6;
            (await animateArm(D.armPosition, D.armPosition));
            (await waitJoyKey());
            continue selectTheater;
        }
        comm.gameData.theater = (await missionMenuSelect(D.missScenarioNames, D.missScenarioDesc, "THEATER", 0)) + 4;
        if (comm.gameData.theater === 8) {
            continue selectTheater;
        }
    }
    break;
    }
    if ((comm.gameData.theater === 6) && (comm.gameData.difficulty !== 4)) {
        D.scenarioFoundArr[0] = D.scenarioFoundArr[1] = 0;
        D.scenarioFoundArr[2] = D.scenarioFoundArr[3] = D.scenarioFoundArr[4] = 1;
        if ((await missionMenuSelect(D.missTypeNames, D.missTypeDesc, "MISSION TYPE", 0)) === 0) {
            nearmemset(D.scenarioFoundArr, 0, 5);
            do {
                if ((D.missionPick = (await missionMenuSelect(D.missHistorical1Names, D.missHistorical1Desc, D.missionStr, 4))) !== 4) {
                    break;
                }
            } while ((D.missionPick = (await missionMenuSelect(D.missHistorical2Names, D.missHistorical2Desc, D.missionStr, 4)) + 4) === 8);
        }
    }
}

export async function missionMenuSelect(names: any = 0, desc: any = 0, title: any = 0, selection: number = 0): Promise<number> {
    selection = i16(selection);
    let yPos: number = 0;
    let row: number = 0;
    let action: number = 0;
    0;
    D.enableHighlight = 1;
    D.page1Desc.color = 1;
    drawStringCentered(D.page1NumPtr, title, 113, 14, 185);
    drawLine(D.page1NumPtr, 173, 22, 235, 22, 1);
    0;
    yPos = i16(26);
    for (row = i16(0); row < 5; row = i16(row + 1)) {
        if (D.scenarioFoundArr[row] === 0) {
            D.page1Desc.color = 1;
            drawStringCentered(D.page1NumPtr, names[row], 113, yPos, 185);
            D.page1Desc.font = 4;
            D.page1Desc.color = 7;
            drawStringCentered(D.page1NumPtr, desc[row], 113, yPos + 8, 185);
            0;
            D.page1Desc.font = 1;
        }
        yPos = i16(yPos + 21);
    }
    0;
    setTimerIrqHandler();
    D.timerCounter3 = 6;
    (await animateArm(-1, 6));
    for (row = i16(5); row >= selection; row = i16(row - 1)) {
        (await animateArm(row + 1, row));
    }
    do {
        while ((action = i16((await pollMenuInput()))) !== 0xd) {
            if (action === 0x4800) {
                if (selection > 0) {
                    D.timerCounter3 = 6;
                    (await animateArm(selection, selection - 1));
                    selection = i16(selection - 1);
                }
            } else if ((action === 0x5000) && (selection < 4)) {
                D.timerCounter3 = 6;
                (await animateArm(selection, selection + 1));
                selection = i16(selection + 1);
            }
        }
    } while (D.scenarioFoundArr[selection] !== 0);
    D.timerCounter3 = 6;
    for (row = i16(selection + 1); row <= 6; row = i16(row + 1)) {
        (await animateArm(row - 1, row));
    }
    restoreTimerIrqHandler();
    clearBriefing();
    return i16(selection);
}

export async function animateArm(a: number = 0, b: number = 0): Promise<void> {
    a = i16(a);
    b = i16(b);
    let spriteIdx: number = 0;
    while (D.timerCounter3 < 6) { await waitTick();
    }
    D.timerCounter3 = 0;
    D.armPosition = b;
    spriteIdx = i16(D.armSpriteIndex[b]);
    if (a === (-1)) {
        gfx_copyRect(peek_i16(D.page1NumPtr, 0), 0, 0, peek_i16(D.page2NumPtr, 0), 0, 0, 320, 200);
    }
    if (b !== (-1)) {
        if ((b < 5) && (D.enableHighlight !== 0)) {
            gfx_switchColor(D.page1NumPtr, 113, (b * 21) + 34, 297, (b * 21) + 42, 7, 8);
        }
        showSprite(peek_i16(D.page1NumPtr, 0), D.armBlitX[spriteIdx], D.armBlitY[spriteIdx], D.armSrcX[spriteIdx], D.armSrcY[spriteIdx], D.armBlitW[spriteIdx], D.armBlitH[spriteIdx]);
    }
    if ((comm.commData.gfxModeNum === 1) || (comm.commData.gfxModeNum === 2)) {
        gfx_setMonoFlag(peek_i16(D.page1NumPtr, 0));
        (await waitMdaCgaStatus(1));
        poke_i16(D.page1NumPtr, 0, peek_i16(D.page1NumPtr, 0) ^ 1);
        if (a === (-1)) {
            gfx_copyRect(peek_i16(D.page2NumPtr, 0), 0, 0, peek_i16(D.page1NumPtr, 0), 0, 0, 320, 200);
        } else {
            gfx_copyRect(peek_i16(D.page2NumPtr, 0), D.spriteBlitX, D.spriteBlitY, peek_i16(D.page1NumPtr, 0), D.spriteBlitX, D.spriteBlitY, D.spriteBlitW, D.spriteBlitH);
            if ((a < 5) && (D.enableHighlight !== 0)) {
                gfx_switchColor(D.page1NumPtr, 113, (21 * a) + 34, 297, (21 * a) + 42, 8, 7);
            }
        }
        D.spriteBlitX = D.armBlitX[spriteIdx];
        D.spriteBlitY = D.armBlitY[spriteIdx];
        D.spriteBlitW = D.armBlitW[spriteIdx];
        D.spriteBlitH = D.armBlitH[spriteIdx];
    } else {
        gfx_setPageN(0);
        gfx_blitToCurrent(D.page1Ptr);
        D.spriteBlitX = D.armBlitX[spriteIdx];
        D.spriteBlitY = D.armBlitY[spriteIdx];
        D.spriteBlitW = D.armBlitW[spriteIdx];
        D.spriteBlitH = D.armBlitH[spriteIdx];
        gfx_copyRect(peek_i16(D.page2NumPtr, 0), D.spriteBlitX, D.spriteBlitY, peek_i16(D.page1NumPtr, 0), D.spriteBlitX, D.spriteBlitY, D.spriteBlitW, D.spriteBlitH);
        if ((b < 5) && (D.enableHighlight !== 0)) {
            gfx_switchColor(D.page1NumPtr, 113, (b * 21) + 34, 297, (b * 21) + 42, 8, 7);
        }
    }
}

export async function askRepeatMission(): Promise<number> {
    let keycode: number = 0;
    D.page1Desc.color = 8;
    drawStringCentered(D.page1NumPtr, "Repeat last mission ? (y/n)", 113, 66, 185);
    D.enableHighlight = 0;
    D.timerCounter3 = 6;
    (await animateArm(D.armPosition, D.armPosition));
    clearBriefing();
    keycode = i8((await misc_getKey()));
    if ((keycode === 89) || (keycode === 121)) {
        return i16(1);
    }
    return i16(0);
}

export async function checkDiskA(): Promise<void> {
    while ((D.fileHandle = fopen("F15.spr", "rb")) === 0) {
        clearBriefing();
        drawStringCentered(D.page1NumPtr, "Please reinsert F15 Disk A", 113, 61, 185);
        poke_i16(D.page1NumPtr, (6) * 2, 4);
        drawStringCentered(D.page1NumPtr, "<Press selector when ready>", 113, 73, 185);
        poke_i16(D.page1NumPtr, (6) * 2, 1);
        D.enableHighlight = 0;
        D.timerCounter3 = 6;
        (await animateArm(D.armPosition, D.armPosition));
        (await waitJoyKey());
    }
    fclose(D.fileHandle);
    clearBriefing();
}

export async function missionDecode(): Promise<void> {
    D.page1Desc.color = 7;
    drawStringCentered(D.page1NumPtr, "decoding mission...", 113, 66, 185);
    D.enableHighlight = 0;
    D.timerCounter3 = 6;
    (await animateArm(D.armPosition, D.armPosition));
}

export async function printMission(): Promise<void> {
    let armStep: number = 0;
    clearBriefing();
    D.page1Desc.color = 1;
    drawStringCentered(D.page1NumPtr, "TODAY'S MISSION", 113, 14, 185);
    drawLine(D.page1NumPtr, 160, 22, 249, 22, 1);
    drawStringAt(D.page1NumPtr, "Takeoff from:", 130, 32);
    D.page1Desc.color = 8;
    buildTargetLabel(D.targets[0].baseIdx);
    drawStringCentered(D.page1NumPtr, D.todayMissStrBuf, 113, 42, 185);
    mystrcpy(D.todayMissStrBuf, "ONC ");
    mystrcat(D.todayMissStrBuf, getItemCoordStr(D.targets[0].baseIdx));
    D.page1Desc.font = 4;
    D.page1Desc.color = 3;
    drawStringCentered(D.page1NumPtr, D.todayMissStrBuf, 113, 52, 185);
    D.page1Desc.font = 1;
    D.page1Desc.color = 1;
    drawStringAt(D.page1NumPtr, "Primary Target:", 130, 64);
    D.page1Desc.color = 8;
    buildTargetLabel(D.targets[0].targetIdx);
    drawStringCentered(D.page1NumPtr, D.todayMissStrBuf, 113, 74, 185);
    D.page1Desc.font = 4;
    D.page1Desc.color = 3;
    mystrcpy(D.todayMissStrBuf, "ONC ");
    mystrcat(D.todayMissStrBuf, D.targets[0].coord);
    drawStringCentered(D.page1NumPtr, D.todayMissStrBuf, 113, 84, 185);
    D.page1Desc.font = 1;
    D.page1Desc.color = 1;
    drawStringAt(D.page1NumPtr, "Secondary Target:", 130, 96);
    D.page1Desc.color = 8;
    buildTargetLabel(D.targets[1].targetIdx);
    drawStringCentered(D.page1NumPtr, D.todayMissStrBuf, 113, 106, 185);
    D.page1Desc.font = 4;
    D.page1Desc.color = 3;
    mystrcpy(D.todayMissStrBuf, "ONC ");
    mystrcat(D.todayMissStrBuf, D.targets[1].coord);
    drawStringCentered(D.page1NumPtr, D.todayMissStrBuf, 113, 116, 185);
    D.page1Desc.font = 1;
    D.enableHighlight = 0;
    setTimerIrqHandler();
    D.timerCounter3 = 6;
    (await animateArm(-1, 6));
    for (armStep = i16(5); armStep >= 0; armStep = i16(armStep - 1)) {
        (await animateArm(armStep + 1, armStep));
    }
    D.timerCounter = 0;
    armStep = i16(armStep + 1);
    while ((await joyOrKey()) === 0) {
        if (D.timerCounter >= 100) {
            D.timerCounter = 0;
            if (armStep < 5) {
                (await animateArm(armStep, armStep + 1));
                if ((armStep = i16(armStep + 1)) !== 3) {
                    (await animateArm(armStep, armStep + 1));
                }
                armStep = i16(armStep + 1);
            }
        }
    }
    for (; armStep <= 5; armStep = i16(armStep + 1)) {
        (await animateArm(armStep, armStep + 1));
    }
    restoreTimerIrqHandler();
    D.enableHighlight = 1;
}

export async function pollMenuInput(): Promise<number> {
    const key__ = new Uint16Array(1);
    let repeatHold: number = 0;
    let joy1: number = 0;
    let joy0: number = 0;
    joy0 = i16(joy1 = i16(0));
    repeatHold = i8(0);
    if (D.joyRepeatFlag === 1) {
        D.timerCounter = 0;
        repeatHold = i8(1);
    }
    if (comm.commData.setupUseJoy === 1) {
        joy0 = i16(misc_readJoystick(0));
        joy1 = i16(misc_readJoystick(1));
        pollJoystick();
    }
    while (((((((((await misc_checkKeyBuf()) !== 0) && (joy0 === 0)) && (joy1 === 0)) && (D.joyAxes[0] >= 78)) && (D.joyAxes[0] <= 178)) && (D.joyAxes[1] >= 78)) && (D.joyAxes[1] <= 178)) || (repeatHold === 1)) {
        if ((D.joyRepeatFlag === 1) && (15 < D.timerCounter)) {
            repeatHold = i8(0);
            D.joyRepeatFlag = 0;
        }
        if (comm.commData.setupUseJoy === 1) {
            joy0 = i16(misc_readJoystick(0));
            joy1 = i16(misc_readJoystick(1));
            pollJoystick();
        }
        if (D.cbreakHit !== 0) {
            cleanup();
            restoreCbreakHandler();
            exit(0);
        }
        (await blinkPilot());
    }
    if ((await misc_checkKeyBuf()) === 0) {
        key__[0] = u16((await misc_getKey()));
        0;
    } else if (joy0 === 1) {
        key__[0] = u16(0xd);
    } else if (D.joyAxes[1] < 78) {
        key__[0] = u16(0x4800);
        D.joyRepeatFlag = 1;
    } else if (D.joyAxes[1] > 178) {
        key__[0] = u16(0x5000);
        D.joyRepeatFlag = 1;
    } else if (D.joyAxes[0] < 78) {
        key__[0] = u16(0x4b00);
        D.joyRepeatFlag = 1;
    } else if (D.joyAxes[0] > 178) {
        key__[0] = u16(0x4d00);
        D.joyRepeatFlag = 1;
    }
    if (peek_u8(key__, 0)) {
        key__[0] = u16(key__[0] & 0xff);
        0;
    }
    if (key__[0] === 0x1000) {
        cleanup();
        restoreCbreakHandler();
        exit(0);
    }
    0;
    return i16(key__[0]);
}

export function clearBriefing(): void {
    clearRect(D.page1NumPtr, 113, 13, 297, 126);
}
