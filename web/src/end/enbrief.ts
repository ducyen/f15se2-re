/* Translated from enbrief.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, WorldObject, FlightRecord, MenuItem, Sam, SamDataEntry, SpriteParams } from './endata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawWrappedText } from './entext';
import { clearRect, drawLineWrapper } from './gfximpl';
import { drawStringCentered, my_itoa, my_ltoa } from './textfmt';
import { waitTick, cleanup, drawStringAt, exit, gfx_blitSprite, gfx_calcRowAddr, gfx_commitPage, gfx_copyRect, gfx_nop23, gfx_setBlitOffset, gfx_setColor, gfx_setOvlVal1, gfx_setOvlVal2, gfx_switchColor, misc_checkKeyBuf, misc_getKey, misc_readJoystick, mystrcat, mystrcpy, pollJoystick, restoreCbreakHandler, restoreTimerIrqHandler, setTimerIrqHandler } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function computeMissionResult(): void {
    let gridX: number = 0;
    let gridY: number = 0;
    gridX = u16(comm.commData.worldX >> 0xb);
    gridY = u16(comm.commData.worldY >> 0xb);
    D.missionResult = D.gridFlags[gridX + (gridY * 16)] & 3;
}

export function processMenuItems(items: any = 0, unused: number = 0, itemCount: number = 0, cursorStartX: number = 0, cursorStartY: number = 0, gfxPage: any = 0): void {
    unused = i16(unused);
    itemCount = i16(itemCount);
    cursorStartX = i16(cursorStartX);
    cursorStartY = i16(cursorStartY);
    let p = new Int8Array(2);
    let a = new Int8Array(2);
    let c = new Int8Array(2);
    let idx: number = 0;
    let f = new Int8Array(2);
    unused;
    p[0] = 0xd;
    p[1] = 0;
    c[0] = 0x89;
    c[1] = 0;
    a[0] = 0x8d;
    a[1] = 0;
    f[0] = 0x80;
    f[1] = 0;
    idx = i16(0);
    for (; idx < itemCount; idx = i16(idx + 1)) {
        if (at(MenuItem, ptrAdd(items, (idx) * 50)).state === 2) {
            D.selectedMenuItem = idx;
            at(MenuItem, ptrAdd(items, (idx) * 50)).state = 0;
            blinkWidget(at(MenuItem, ptrAdd(items, (idx) * 50)), gfxPage);
            drawMenuItem(items, idx, gfxPage);
        } else {
            if (at(MenuItem, ptrAdd(items, (idx) * 50)).state !== 3) {
                at(MenuItem, ptrAdd(items, (idx) * 50)).state = 0;
            }
        }
    }
    D.cursorX = cursorStartX;
    D.cursorY = cursorStartY;
}

export async function selectMenuItem(items: any = 0, unused: number = 0, itemCount: number = 0, inputState: any = 0, gfxPage: any = 0): Promise<number> {
    unused = i16(unused);
    itemCount = i16(itemCount);
    let p = new Int8Array(2);
    let toColor: number = 0;
    let fromColor: number = 0;
    let c = new Int8Array(2);
    let e = new Int8Array(2);
    let groupIdx: number = 0;
    let h = new Int8Array(2);
    let curIdx: number = 0;
    unused;
    p[0] = 0xd;
    p[1] = 0;
    e[0] = 0x89;
    e[1] = 0;
    c[0] = 0x8d;
    c[1] = 0;
    h[0] = 0x80;
    h[1] = 0;
    gfx_commitPage();
    D.colorAnimEnabled = 0;
    curIdx = i16(0);
    while ((isPointInRect(at(MenuItem, ptrAdd(items, (curIdx) * 50))) === 0) && (curIdx < itemCount)) {
        curIdx = i16(curIdx + 1);
    }
    D.joyRepeatFlag = 0;
    for (; ; ) {
        do {
            gfx_commitPage();
            if ((at(MenuItem, ptrAdd(items, (curIdx) * 50)).flags & 0x100) === 0) {
                D.colorAnimEnabled = 1;
            }
            (await processDebriefInput(inputState, at(MenuItem, ptrAdd(items, (curIdx) * 50)), gfxPage));
        } while ((D.inputChanged === 0) && (D.enterPressed === 0));
        if (D.enterPressed !== 0) {
            if (curIdx !== D.selectedMenuItem) {
                curIdx = i16(0);
                while ((isPointInRect(at(MenuItem, ptrAdd(items, (curIdx) * 50))) === 0) && (curIdx < itemCount)) {
                    curIdx = i16(curIdx + 1);
                }
            }
            if (at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorTableIdx === 0) {
                fromColor = i16(0xb);
                toColor = i16(9);
                gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 0xb, 9);
                fromColor = i16(3);
                gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 3, toColor);
                fromColor = i16(0xd);
                gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 0xd, toColor);
            }
            break;
        }
        curIdx = i16(0);
        while ((isPointInRect(at(MenuItem, ptrAdd(items, (curIdx) * 50))) === 0) && (curIdx < itemCount)) {
            curIdx = i16(curIdx + 1);
        }
        if (curIdx !== D.selectedMenuItem) {
            if ((at(MenuItem, ptrAdd(items, (curIdx) * 50)).flags & 0x8) !== 0) {
                for (groupIdx = i16(0); groupIdx < itemCount; groupIdx = i16(groupIdx + 1)) {
                    if ((at(MenuItem, ptrAdd(items, (groupIdx) * 50)).state !== 0) && (at(MenuItem, ptrAdd(items, (curIdx) * 50)).groupId === at(MenuItem, ptrAdd(items, (groupIdx) * 50)).groupId)) {
                        blinkWidget(at(MenuItem, ptrAdd(items, (groupIdx) * 50)), gfxPage);
                    }
                }
                if (at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorTableIdx === 0) {
                    fromColor = i16(9);
                    toColor = i16(6);
                    gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 9, 6);
                    fromColor = i16(3);
                    gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 3, toColor);
                    fromColor = i16(0xd);
                    gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 0xd, toColor);
                    fromColor = i16(0xb);
                    gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 0xb, toColor);
                }
                if (at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorTableIdx === 1) {
                    fromColor = i16(8);
                    toColor = i16(7);
                    gfx_switchColor(gfxPage, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY1, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorX2, at(MenuItem, ptrAdd(items, (D.selectedMenuItem) * 50)).colorY2, 8, 7);
                }
                blinkWidget(at(MenuItem, ptrAdd(items, (curIdx) * 50)), gfxPage);
            }
            D.selectedMenuItem = curIdx;
            drawMenuItem(items, curIdx, gfxPage);
        }
    }
    return i16(curIdx);
}

export function blinkWidget(item: any = 0, gfxPage: any = 0): void {
    let toColor: number = 0;
    let fromColor: number = 0;
    if (at(MenuItem, item).state === 0) {
        at(MenuItem, item).state = 1;
        fromColor = i16((u16(at(MenuItem, item).colorPair)) >> 4);
        toColor = i16(at(MenuItem, item).colorPair & 0xf);
        if (at(MenuItem, item).colorPair !== 0) {
            gfx_switchColor(gfxPage, at(MenuItem, item).colorX1, at(MenuItem, item).colorY1, at(MenuItem, item).colorX2, at(MenuItem, item).colorY2, fromColor, toColor);
        }
    } else {
        at(MenuItem, item).state = 0;
        fromColor = i16(at(MenuItem, item).colorPair & 0xf);
        toColor = i16((u16(at(MenuItem, item).colorPair)) >> 4);
    }
    if (at(MenuItem, item).colorPair !== 0) {
        gfx_switchColor(gfxPage, at(MenuItem, item).colorX1, at(MenuItem, item).colorY1, at(MenuItem, item).colorX2, at(MenuItem, item).colorY2, fromColor, toColor);
    }
}

export function isPointInRect(p: any = 0): number {
    if ((((u16(at(MenuItem, p).hitX1) <= D.cursorX) && (u16(at(MenuItem, p).hitX2) >= D.cursorX)) && (u16(at(MenuItem, p).hitY1) <= D.cursorY)) && (u16(at(MenuItem, p).hitY2) >= D.cursorY)) {
        return i16(1);
    } else {
        return i16(0);
    }
}

export async function processDebriefInput(cursorBounds: any = 0, menuItem: any = 0, gfxPage: any = 0): Promise<void> {
    let fromColor: number = 0;
    let toColor: number = 0;
    let joyBtn0: number = 0;
    let joyBtn1: number = 0;
    let repeatActive: number = 0;
    let keycode: number = 0;
    D.colorTablePtr = ptrAdd(D.colorStyleTable, at(MenuItem, menuItem).colorTableIdx * 14);
    D.timerCounter2 = 0;
    joyBtn0 = i16(joyBtn1 = i16(0));
    D.inputChanged = D.enterPressed = D.animDone = repeatActive = i8(0);
    if (D.joyRepeatFlag === 1) {
        D.timerCounter = 0;
        repeatActive = i8(1);
    }
    if (comm.commData.setupUseJoy === 1) {
        joyBtn0 = i16(misc_readJoystick(0));
        joyBtn1 = i16(misc_readJoystick(1));
        pollJoystick();
    }
    for (; ; ) {
        if ((((((((i8((await misc_checkKeyBuf()))) === 0) || (joyBtn0 !== 0)) || (joyBtn1 !== 0)) || (D.joyAxisX < 78)) || (D.joyAxisX > 178)) || (D.joyAxisY < 78)) || (D.joyAxisY > 178)) {
            if (repeatActive !== 1) {
                break;
            }
        }
        if (D.joyRepeatFlag === 1) {
            if (D.timerCounter > 15) {
                repeatActive = i8(0);
                D.joyRepeatFlag = 0;
            }
        }
        if (comm.commData.setupUseJoy === 1) {
            joyBtn0 = i16(misc_readJoystick(0));
            joyBtn1 = i16(misc_readJoystick(1));
            pollJoystick();
        }
        if (D.quitFlag !== 0) {
            cleanup();
            restoreCbreakHandler();
            exit(0);
        }
        if (D.colorAnimEnabled === 1) {
            if (D.timerCounter2 > 6) {
                D.timerCounter2 = 0;
                toColor = i16(peek_u16(D.colorTablePtr, (D.colorAnimIdx + 1) * 2) >> 4);
                fromColor = i16(peek_u16(D.colorTablePtr, (D.colorAnimIdx + 1) * 2) & 0xf);
                gfx_switchColor(gfxPage, at(MenuItem, menuItem).colorX1, at(MenuItem, menuItem).colorY1, at(MenuItem, menuItem).colorX2, at(MenuItem, menuItem).colorY2, toColor, fromColor);
                ++D.colorAnimIdx;
                D.colorAnimIdx = (u16(D.colorAnimIdx)) % (peek_u16(D.colorTablePtr, 0));
            }
        }
        sprite: {
        if (!(at(MenuItem, menuItem).flags & 0x800)) {
            break sprite;
        }
        if (!(at(MenuItem, menuItem).flags & 0x1000)) {
            break sprite;
        }
        if (D.timerCounter3 <= 18) {
            break sprite;
        }
        D.timerCounter3 = 0;
        if (D.spriteToggle !== 0) {
            switch (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status & 0x3f) {
            case 1:
            case 12:
                at(SpriteParams, D.spriteAirBlink).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) - 2;
                at(SpriteParams, D.spriteAirBlink).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) - 2;
                if (D.slotInfoTable[(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).unitId & 0x7f) << 4] & 8) {
                    at(SpriteParams, D.spriteAirBlink).srcX = 286;
                } else {
                    at(SpriteParams, D.spriteAirBlink).srcX = 301;
                }
                gfx_blitSprite(D.spriteAirBlink);
                break;
            case 3:
                at(SpriteParams, D.spriteSamBlink).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) - 2;
                at(SpriteParams, D.spriteSamBlink).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) - 2;
                gfx_blitSprite(D.spriteSamBlink);
                break;
            case 2:
                at(SpriteParams, D.spriteGroundBlink).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) - 2;
                at(SpriteParams, D.spriteGroundBlink).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) - 2;
                gfx_blitSprite(D.spriteGroundBlink);
                break;
            case 5:
                at(SpriteParams, D.spriteWaypointBlink).dstX = mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1;
                at(SpriteParams, D.spriteWaypointBlink).dstY = mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1;
                gfx_blitSprite(D.spriteWaypointBlink);
                break;
            case 8:
                at(SpriteParams, D.spriteSamBlink).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) - 2;
                at(SpriteParams, D.spriteSamBlink).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) - 2;
                gfx_blitSprite(D.spriteSamBlink);
                break;
            case 10:
                at(SpriteParams, D.spriteWaypointBlink).dstX = mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1;
                at(SpriteParams, D.spriteWaypointBlink).dstY = mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1;
                gfx_blitSprite(D.spriteWaypointBlink);
                break;
            }
        } else {
            drawEventSprite(D.curRecordIdx);
        }
        D.spriteToggle = ((D.spriteToggle === 0) ? 1 : 0);
        }
    }
    if ((i8((await misc_checkKeyBuf()))) === 0) {
        keycode = i16((await misc_getKey()));
    } else {
        if (joyBtn0 === 1) {
            keycode = i16(0xd);
        } else if (joyBtn1 === 1) {
            keycode = i16(0x1b);
        } else if (D.joyAxisX < 78) {
            keycode = i16(0x4b00);
            D.joyRepeatFlag = 1;
        } else if (D.joyAxisX > 178) {
            keycode = i16(0x4d00);
            D.joyRepeatFlag = 1;
        } else if (D.joyAxisY < 78) {
            keycode = i16(0x4800);
            D.joyRepeatFlag = 1;
        } else if (D.joyAxisY > 178) {
            keycode = i16(0x5000);
            D.joyRepeatFlag = 1;
        }
    }
    if ((i8(keycode)) === 0xd) {
        D.enterPressed = 1;
    }
    if (keycode === 0x1000) {
        D.quitFlag = 1;
        D.enterPressed = 1;
    }
    if (keycode === 0x4800) {
        D.cursorY = D.cursorY - peek_i16(cursorBounds, (1) * 2);
        if (peek_i16(cursorBounds, (4) * 2) > (i16(D.cursorY))) {
            D.cursorY = peek_i16(cursorBounds, (4) * 2);
        }
        D.inputChanged = 1;
    }
    if (keycode === 0x5000) {
        D.cursorY = D.cursorY + peek_i16(cursorBounds, (1) * 2);
        if (D.cursorY > u16(peek_i16(cursorBounds, (5) * 2))) {
            D.cursorY = peek_i16(cursorBounds, (5) * 2);
        }
        D.inputChanged = 1;
    }
    if (keycode === 0x4d00) {
        D.cursorX = D.cursorX + peek_i16(cursorBounds, (0) * 2);
        if (D.cursorX > u16(peek_i16(cursorBounds, (3) * 2))) {
            D.cursorX = peek_i16(cursorBounds, (3) * 2);
        }
        D.inputChanged = 1;
    }
    if (keycode === 0x4b00) {
        D.cursorX = D.cursorX - peek_i16(cursorBounds, (0) * 2);
        if (peek_i16(cursorBounds, (2) * 2) > (i16(D.cursorX))) {
            D.cursorX = peek_i16(cursorBounds, (2) * 2);
        }
        if (peek_i16(cursorBounds, (4) * 2) > (i16(D.cursorY))) {
            D.cursorX = D.cursorX + peek_i16(cursorBounds, (0) * 2);
        }
        D.inputChanged = 1;
    }
    if (at(MenuItem, menuItem).flags & 0x800) {
        if (at(MenuItem, menuItem).flags & 0x1000) {
            drawEventSprite(D.curRecordIdx);
        }
    }
}

export function drawMenuItem(items: any = 0, index: number = 0, gfxPage: any = 0): void {
    index = u16(index);
    let p = new Int8Array(2);
    let a = new Int8Array(2);
    let prefix = new Int8Array(2);
    let d = new Int8Array(2);
    let m: number = 0;
    let numBuf = new Int8Array(22); // char numBuf[4] in the original: formatFlightTime overruns it on the stack
    let unitIdx: number = 0;
    p[0] = 0xa;
    p[1] = 0;
    prefix[0] = 0x89;
    prefix[1] = 0;
    a[0] = 0x8d;
    a[1] = 0;
    d[0] = 0x80;
    d[1] = 0;
    if ((at(MenuItem, ptrAdd(items, (index) * 50)).flags & 0x800) !== 0) {
        if ((at(MenuItem, ptrAdd(items, (index) * 50)).flags & 0x7) === 7) {
            clearRect(gfxPage, 235, 10, 319, 149);
            poke_i16(gfxPage, (2) * 2, 0);
            mystrcpy(D.scoreString, prefix);
            mystrcat(D.scoreString, "Press Selector to exit Debriefing");
            drawWrappedText(gfxPage, D.scoreString, 80, 240, 130, 8);
            clearRect(gfxPage, 240, 100, 300, 126);
            if (D.popupVisible === 1) {
                gfx_copyRect(1, 0, 150, 0, D.popupX, D.popupY, 48, 40);
                D.popupVisible = 0;
            }
            D.curRecordIdx = 0;
            D.totalFlightRecords = drawFlightPath(gfxPage, 9999);
            D.missionScore = calcMissionScore(D.totalFlightRecords);
            mystrcpy(D.scoreString, "\x8d");
            mystrcat(D.scoreString, "OVERALL");
            drawStringCentered(gfxPage, D.scoreString, 232, 70, 87);
            mystrcpy(D.scoreString, "MISSION RATING");
            drawStringCentered(gfxPage, D.scoreString, 232, 78, 87);
            mystrcpy(D.scoreString, "\x80");
            my_ltoa(D.missionScore, numBuf);
            mystrcat(D.scoreString, numBuf);
            drawStringCentered(gfxPage, D.scoreString, 232, 86, 87);
            if (comm.commData.gfxModeChar !== 0) {
                drawStringCentered(gfxPage, "\x84Training Score", 232, 96, 87);
                drawStringCentered(gfxPage, "NOT Recorded !", 232, 104, 87);
            } else {
                mystrcpy(D.scoreString, "\x8d");
                mystrcat(D.scoreString, "CAREER TOTAL");
                drawStringCentered(gfxPage, D.scoreString, 232, 108, 87);
                mystrcpy(D.scoreString, "\x80");
                my_ltoa(comm.gameData.totalScore + D.missionScore, numBuf);
                mystrcat(D.scoreString, numBuf);
                drawStringCentered(gfxPage, D.scoreString, 232, 116, 87);
            }
            poke_i16(gfxPage, (2) * 2, 13);
            mystrcpy(D.scoreString, "MISSION SUMMARY");
            drawStringCentered(gfxPage, D.scoreString, 232, 20, 87);
            poke_i16(gfxPage, (2) * 2, 0);
            mystrcpy(D.scoreString, "Pri/Sec Targets");
            drawStringAt(gfxPage, D.scoreString, 240, 30);
            my_itoa(D.primaryHit + D.secondaryHit, D.scoreString);
            drawStringAt(gfxPage, D.scoreString, 305, 30);
            mystrcpy(D.scoreString, "Other Targets");
            drawStringAt(gfxPage, D.scoreString, 240, 38);
            my_itoa(((D.groundKilled + D.airKilled) - D.primaryHit) - D.secondaryHit, D.scoreString);
            drawStringAt(gfxPage, D.scoreString, 305, 38);
            mystrcpy(D.scoreString, "Enemy Planes");
            drawStringAt(gfxPage, D.scoreString, 240, 46);
            my_itoa(D.samKilled, D.scoreString);
            drawStringAt(gfxPage, D.scoreString, 305, 46);
            mystrcpy(D.scoreString, "Friendly Targets");
            drawStringAt(gfxPage, D.scoreString, 240, 54);
            my_itoa((D.groundMissed + D.airMissed) + D.samMissed, D.scoreString);
            drawStringAt(gfxPage, D.scoreString, 305, 54);
            D.ejectedFlag = 1;
        }
        if ((at(MenuItem, ptrAdd(items, (index) * 50)).flags & 0x1000) === 0) {
            return;
        }
        if (D.ejectedFlag === 1) {
            D.ejectedFlag = 0;
            D.popupVisible = 0;
            gfx_blitSprite(D.spriteMapArea);
            D.curRecordIdx = D.prevDrawX = D.prevDrawY = 0;
            clearRect(gfxPage, 235, 10, 319, 149);
            D.missionScore = calcMissionScore(0x100);
            mystrcpy(D.scoreString, "\x8d");
            mystrcat(D.scoreString, "OVERALL");
            drawStringCentered(gfxPage, D.scoreString, 232, 100, 87);
            mystrcpy(D.scoreString, "MISSION RATING");
            drawStringCentered(gfxPage, D.scoreString, 232, 108, 87);
            mystrcpy(D.scoreString, "\x80");
            my_ltoa(D.missionScore, numBuf);
            mystrcat(D.scoreString, numBuf);
            drawStringCentered(gfxPage, D.scoreString, 232, 116, 87);
        }
        clearRect(gfxPage, 235, 10, 319, 99);
        poke_i16(gfxPage, (2) * 2, 13);
        mystrcpy(D.scoreString, "MISSION EVENT");
        drawStringCentered(gfxPage, D.scoreString, 232, 20, 87);
        mystrcpy(D.scoreString, "TIME: \x80");
        mystrcat(D.scoreString, formatFlightTime(peek_i16(D.flightDataBuf, (D.curRecordIdx * 3) * 2), numBuf));
        drawStringAt(gfxPage, D.scoreString, 240, 30);
        unitIdx = u16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).unitId & 0x7f);
        switch (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status & 0x3f) {
        case 1:
        case 12:
            if (at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).unitRef !== 0) {
                mystrcpy(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).unitRef]);
                mystrcat(D.scoreString, " ");
                mystrcat(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).objectIdx & 0x7f]);
                mystrcat(D.scoreString, " destroyed");
            } else {
                mystrcpy(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).objectIdx & 0x7f]);
                mystrcat(D.scoreString, " destroyed");
            }
            break;
        case 3:
            mystrcpy(D.scoreString, at(SamDataEntry, ptrAdd(ptrAdd(D.weaponDataBlock, 0x156), (unitIdx) * 32)).name);
            mystrcat(D.scoreString, " ");
            mystrcat(D.scoreString, ptrAdd(at(SamDataEntry, ptrAdd(ptrAdd(D.weaponDataBlock, 0x156), (unitIdx) * 32)).name, 7));
            mystrcat(D.scoreString, " shot down");
            break;
        case 2:
            mystrcpy(D.scoreString, D.worldStrings[unitIdx]);
            mystrcat(D.scoreString, " destroyed");
            break;
        case 10:
            if (at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).unitRef !== 0) {
                mystrcpy(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).unitRef]);
                mystrcat(D.scoreString, " ");
                mystrcat(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).objectIdx & 0x7f]);
                mystrcat(D.scoreString, " - Rearmed/Refueled");
            } else {
                mystrcpy(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (unitIdx) * 16).objectIdx & 0x7f]);
                mystrcat(D.scoreString, " - Rearmed/Refueled");
            }
            break;
        case 5:
            mystrcpy(D.scoreString, "Hit by ");
            mystrcat(D.scoreString, at(Sam, ptrAdd(ptrAdd(D.weaponDataBlock, 0x3b6), (unitIdx) * 18)).name);
            mystrcat(D.scoreString, " missile");
            break;
        case 8:
            if (D.curRecordIdx === 0) {
                mystrcpy(D.scoreString, "Takeoff point:");
                if (at(WorldObject, ADDR.worldObjects + (D.targetBlock.waypointData) * 16).unitRef !== 0) {
                    mystrcat(D.scoreString, D.worldStrings[at(WorldObject, ADDR.worldObjects + (D.targetBlock.waypointData) * 16).unitRef]);
                } else {
                    mystrcat(D.scoreString, D.worldStrings[u8(at(WorldObject, ADDR.worldObjects + (D.targetBlock.waypointData) * 16).objectIdx)]);
                }
            } else {
                mystrcpy(D.scoreString, "Mission end:\n");
                switch (comm.commData.setupDone) {
                case 1:
                    mystrcat(D.scoreString, "Crashed");
                    break;
                case 2:
                    if ((comm.commData.continueFlag === 0) && (D.missionResult !== 0)) {
                        mystrcat(D.scoreString, "Good Bailout");
                    } else if ((comm.commData.continueFlag === 0) && (D.missionResult === 0)) {
                        mystrcat(D.scoreString, "Captured");
                    } else {
                        mystrcat(D.scoreString, "Bailed & Died");
                    }
                    break;
                case 3:
                    mystrcat(D.scoreString, "Good Landing");
                    break;
                }
            }
            break;
        }
        drawWrappedText(gfxPage, D.scoreString, 80, 240, 38, 8);
        if ((u8(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status)) & 0x80) {
            mystrcpy(D.scoreString, "\x8cPRIMARY OBJECTIVE");
            drawStringCentered(gfxPage, D.scoreString, 232, peek_i16(gfxPage, (5) * 2), 87);
        }
        if ((u8(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status)) & 0x40) {
            mystrcpy(D.scoreString, "\x8cSECNDRY OBJECTIVE");
            drawStringCentered(gfxPage, D.scoreString, 232, peek_i16(gfxPage, (5) * 2), 87);
        }
        D.missionScore = calcMissionScore(D.curRecordIdx);
        mystrcpy(D.scoreString, "\x8d");
        mystrcat(D.scoreString, "CUMULATIVE");
        drawStringCentered(gfxPage, D.scoreString, 232, 70, 87);
        mystrcpy(D.scoreString, "MISSION RATING");
        drawStringCentered(gfxPage, D.scoreString, 232, 78, 87);
        mystrcpy(D.scoreString, "\x80");
        my_ltoa(D.missionScore, numBuf);
        mystrcat(D.scoreString, numBuf);
        drawStringCentered(gfxPage, D.scoreString, 232, 86, 87);
        showEventPopup();
        mystrcpy(D.scoreString, prefix);
        mystrcat(D.scoreString, "Press Selector for next mission event");
        drawWrappedText(gfxPage, D.scoreString, 80, 240, 130, 8);
    }
}

export function drawEventSprite(recordIdx: number = 0): number {
    recordIdx = i16(recordIdx);
    switch (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).status & 0x3f) {
    case 1:
    case 12:
        at(SpriteParams, D.spriteAir).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapX) + D.mapViewX1) - 2;
        at(SpriteParams, D.spriteAir).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapY) + D.mapViewY1) - 2;
        if (D.slotInfoTable[(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).unitId & 0x7f) * 16] & 8) {
            at(SpriteParams, D.spriteAir).srcX = 286;
        } else {
            at(SpriteParams, D.spriteAir).srcX = 301;
        }
        gfx_blitSprite(D.spriteAir);
        return 0;
    case 2:
        at(SpriteParams, D.spriteGround).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapX) + D.mapViewX1) - 2;
        at(SpriteParams, D.spriteGround).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapY) + D.mapViewY1) - 2;
        gfx_blitSprite(D.spriteGround);
        return 0;
    case 3:
        at(SpriteParams, D.spriteSam).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapX) + D.mapViewX1) - 2;
        at(SpriteParams, D.spriteSam).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapY) + D.mapViewY1) - 2;
        gfx_blitSprite(D.spriteSam);
        return 0;
    case 5:
        at(SpriteParams, D.spriteWaypoint).dstX = mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapX) + D.mapViewX1;
        at(SpriteParams, D.spriteWaypoint).dstY = mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapY) + D.mapViewY1;
        gfx_blitSprite(D.spriteWaypoint);
        return 0;
    case 8:
        at(SpriteParams, D.spriteSam).dstX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapX) + D.mapViewX1) - 2;
        at(SpriteParams, D.spriteSam).dstY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapY) + D.mapViewY1) - 2;
        gfx_blitSprite(D.spriteSam);
        return 0;
    case 10:
        at(SpriteParams, D.spriteWaypoint).dstX = mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapX) + D.mapViewX1;
        at(SpriteParams, D.spriteWaypoint).dstY = mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recordIdx) * 6)).mapY) + D.mapViewY1;
        gfx_blitSprite(D.spriteWaypoint);
        return 0;
    }
    return 0;
}

export async function animateFlightPath(gfxPage: any = 0): Promise<void> {
    let numBuf = new Int8Array(22);
    let pad: number = 0;
    if (D.popupVisible === 1) {
        gfx_copyRect(1, 0, 150, 0, D.popupX, D.popupY, 48, 40);
        D.popupVisible = 0;
    }
    clearRect(gfxPage, 233, 30, 319, 69);
    drawStringAt(gfxPage, "\x80In-Flight", 240, 38);
    for (;;) {
    ++D.curRecordIdx;
    if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status & 0x3f) {
        if ((at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status & 0x3f) === 9) {
            clearRect(gfxPage, 240, 30, 319, 37);
            mystrcpy(D.scoreString, "\x8dTIME: \x80");
            mystrcat(D.scoreString, formatFlightTime(peek_i16(D.flightDataBuf, (D.curRecordIdx * 3) * 2), numBuf));
            drawStringAt(gfxPage, D.scoreString, 240, 30);
            gfx_setColor(0);
            if ((D.prevDrawX === 0) && (D.prevDrawY === 0)) {
                drawFlightLine(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapX, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapY, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY);
                D.prevDrawX = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX;
                D.prevDrawY = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY;
            } else {
                D.lastDrawX = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX;
                D.lastDrawY = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY;
                drawFlightLine(D.lastDrawX, D.lastDrawY, D.prevDrawX, D.prevDrawY);
                D.prevDrawX = D.lastDrawX;
                D.prevDrawY = D.lastDrawY;
            }
            D.missionScore = calcMissionScore(D.curRecordIdx);
            mystrcpy(D.scoreString, "\x80");
            my_ltoa(D.missionScore, numBuf);
            mystrcat(D.scoreString, numBuf);
            clearRect(gfxPage, 232, 86, 319, 94);
            drawStringCentered(gfxPage, D.scoreString, 232, 86, 87);
            D.timerCounter = 0;
            while (D.timerCounter <= 5) {
                await waitTick();
            }
            continue;
        }
    }
    break;
    }
    if (!(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status & 0x3f)) {
        --D.curRecordIdx;
    }
    gfx_setColor(0);
    if ((D.prevDrawX === 0) && (D.prevDrawY === 0)) {
        drawFlightLine(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapX, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapY, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY);
        D.prevDrawX = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX;
        D.prevDrawY = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY;
    } else {
        D.lastDrawX = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX;
        D.lastDrawY = at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY;
        drawFlightLine(D.lastDrawX, D.lastDrawY, D.prevDrawX, D.prevDrawY);
        D.prevDrawX = D.lastDrawX;
        D.prevDrawY = D.lastDrawY;
    }
}

export function drawFlightPath(gfxPage: any = 0, maxRecord: number = 0): number {
    maxRecord = u16(maxRecord);
    let curX: number = 0;
    let recIdx: number = 0;
    let prevX: number = 0;
    let curY: number = 0;
    let prevY: number = 0;
    recIdx = i16(-1);
    while ((recIdx = i16(recIdx + 1), ((((at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x3f) !== 0) && ((u16(recIdx)) <= maxRecord)) ? 1 : 0))) {
        gfx_setColor(0);
        if (recIdx === 0) {
            plotMapPoint(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapX, at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapY, 0, 0);
            prevX = i16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapX);
            prevY = i16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (0) * 6)).mapY);
        } else {
            curX = i16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).mapX);
            curY = i16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).mapY);
            drawFlightLine(curX, curY, prevX, prevY);
            prevX = i16(curX);
            prevY = i16(curY);
        }
    }
    recIdx = i16(-1);
    while ((recIdx = i16(recIdx + 1), ((((at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x3f) !== 0) && ((u16(recIdx)) <= maxRecord)) ? 1 : 0))) {
        if ((at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x3f) !== 9) {
            drawEventSprite(recIdx);
        }
    }
    recIdx = i16(recIdx - 1);
    return u16(recIdx);
}

export function formatFlightTime(timeValue: number = 0, buffer: any = 0): any {
    timeValue = i16(timeValue);
    let hours: number = 0;
    let miscBits: number = 0;
    let minutes: number = 0;
    let seconds: number = 0;
    miscBits = i16(D.targetBlock.target1MiscBits[0] + D.targetBlock.target2MiscBits[0]);
    poke_i16(ptrAdd(D.weaponDataBlock, 0x6da), 0, ((((i8(miscBits)) & 3) === 0) ? 1 : 0));
    if ((D.targetBlock.target1Type[0] === 1) || (D.targetBlock.target2Type[0] === 1)) {
        poke_i16(ptrAdd(D.weaponDataBlock, 0x6da), 0, 0);
    }
    if ((D.targetBlock.target1Type[0] === 4) || (D.targetBlock.target2Type[0] === 4)) {
        poke_i16(ptrAdd(D.weaponDataBlock, 0x6da), 0, 1);
    }
    timeValue = i16(timeValue + ((miscBits & 0xf) << 8));
    mystrcpy(buffer, "00:00:00");
    hours = i16(idiv(u16(timeValue), 1800));
    poke_i8(buffer, 0, peek_i8(buffer, 0) + ((peek_i16(ptrAdd(D.weaponDataBlock, 0x6da), 0)) + 1));
    poke_i8(buffer, 1, peek_i8(buffer, 1) + (hours % 10));
    minutes = i16((idiv(u16(timeValue), 30)) % 60);
    poke_i8(buffer, 3, peek_i8(buffer, 3) + (idiv(minutes, 10)));
    poke_i8(buffer, 4, peek_i8(buffer, 4) + (minutes % 10));
    seconds = i16(((u16(timeValue)) * 2) % 60);
    poke_i8(buffer, 6, peek_i8(buffer, 6) + (idiv(seconds, 10)));
    poke_i8(buffer, 7, peek_i8(buffer, 7) + (seconds % 10));
    return buffer;
}

export function mapToScreenX(mapCoord: number = 0): number {
    mapCoord = u8(mapCoord);
    return i16(idiv((mapCoord) << 7, 0x92));
}

export function mapToScreenY(mapCoord: number = 0): number {
    mapCoord = u8(mapCoord);
    return i16(idiv((mapCoord) << 7, 0xc3));
}

export function plotMapPoint(x: number = 0, y: number = 0, color: number = 0, unused: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    unused = i16(unused);
    let sx: number = 0;
    let sy: number = 0;
    unused;
    sx = i16(mapToScreenX(x));
    sy = i16(mapToScreenY(y));
    if (((((color !== (-1)) && ((u16(sx)) >= (u16(D.mapViewX1)))) && ((u16(sx)) < (u16(D.mapViewX2)))) && ((u16(sy)) >= (u16(D.mapViewY1)))) && ((u16(sy)) < (u16(D.mapViewY2)))) {
        drawMapPixel(sx, sy, color);
    }
}

export async function timerWait(ticks: number = 0): Promise<void> {
    ticks = u16(ticks);
    D.timerCounter = 0;
    setTimerIrqHandler();
    while (ticks >= u16(D.timerCounter)) {
        await waitTick();
    }
    restoreTimerIrqHandler();
}

export function drawFlightLine(p1: number = 0, p2: number = 0, p3: number = 0, p4: number = 0): void {
    p1 = i16(p1);
    p2 = i16(p2);
    p3 = i16(p3);
    p4 = i16(p4);
    drawClippedLineEx(mapToScreenX(p1), mapToScreenY(p2), mapToScreenX(p3), mapToScreenY(p4), D.mapViewX1, D.mapViewX2, D.mapViewY1, D.mapViewY2, 1);
}

export function drawClippedLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    drawClippedLineEx(x1, y1, x2, y2, D.mapViewX1, D.mapViewX2, D.mapViewY1, D.mapViewY2, 1);
}

export function drawClippedLineEx(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0, cx1: number = 0, cy1: number = 0, cx2: number = 0, cy2: number = 0, flag: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    cx1 = i16(cx1);
    cy1 = i16(cy1);
    cx2 = i16(cx2);
    cy2 = i16(cy2);
    flag = i16(flag);
    let w: number = 0;
    let h: number = 0;
    flag;
    w = i16(cy1 - cx1);
    h = i16(cy2 - cx2);
    gfx_setBlitOffset(gfx_calcRowAddr(cx1, cx2));
    D.clipMaxX = w - 1;
    D.clipMaxY = h - 1;
    gfx_setOvlVal1(D.clipMaxY);
    gfx_setOvlVal2(D.clipMaxX);
    D.lineX1 = x1;
    D.lineY1 = y1;
    D.lineX2 = x2;
    D.lineY2 = y2;
    drawLineWrapper();
    gfx_nop23();
    D.clipMaxX = 319;
    D.clipMaxY = 199;
    gfx_setOvlVal1(199);
    gfx_setOvlVal2(D.clipMaxX);
    gfx_setBlitOffset(0);
}

export function drawMapPixel(x: number = 0, y: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    drawClippedLine(x, y, x, y);
}

export function calcMissionScore(param: number = 0): number {
    param = i16(param);
    let weaponCount: number = 0;
    let a: number = 0;
    let recIdx: number = 0;
    let ejected: number = 0;
    let score: number = 0;
    let unitId: number = 0;
    let waypointCount: number = 0;
    D.samKilled = D.groundKilled = D.samMissed = D.groundMissed = D.airKilled = D.airMissed = D.primaryHit = D.secondaryHit = ejected = i16(0);
    waypointCount = i16(1);
    score = i32(0);
    weaponCount = i16(comm.commData.weaponCount[0]);
    if (weaponCount > 15) {
        weaponCount = i16(15);
    }
    for (recIdx = i16(0); ((u16(recIdx)) <= (u16(param))) && at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status; recIdx = i16(recIdx + 1)) {
        unitId = i16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).unitId);
        switch (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x3f) {
        case 8:
            if (recIdx !== 0) {
                ejected = i16(1);
            }
            break;
        case 1:
        case 12:
            if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x80) {
                D.primaryHit = 1;
                ++D.airKilled;
            } else if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x40) {
                D.secondaryHit = 1;
                ++D.airKilled;
            } else if (D.unitTypeTable[unitId & 0x7f] & 0x40) {
                ++D.airMissed;
            } else if (!((i16(D.slotInfoTable[unitId * 16])) & 0x500)) {
                ++D.airKilled;
            } else {
                ++D.airMissed;
            }
            break;
        case 3:
            if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x80) {
                D.primaryHit = 1;
                ++D.samKilled;
            } else if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x40) {
                D.secondaryHit = 1;
                ++D.samKilled;
            } else if (at(SamDataEntry, ptrAdd(ptrAdd(D.weaponDataBlock, 0x156), ((unitId & 0x7f) + 1) * 32)).validFlag === (-1)) {
                ++D.samMissed;
            } else {
                ++D.samKilled;
            }
            break;
        case 2:
            if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x80) {
                D.primaryHit = 1;
                ++D.groundKilled;
            } else if (at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).status & 0x40) {
                D.secondaryHit = 1;
                ++D.groundKilled;
            } else if (D.unitTypeTable[unitId & 0x7f] & 0x40) {
                ++D.groundMissed;
            } else {
                if (!(D.gridFlags[(((at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).mapY & 0xff) >> 4) << 4) + ((u8(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (recIdx) * 6)).mapX)) >> 4)] & 3)) {
                    ++D.groundKilled;
                } else {
                    ++D.groundMissed;
                }
            }
            break;
        case 10:
            waypointCount = i16(waypointCount + 1);
            break;
        }
    }
    score = i32(((((((D.airKilled - (D.airMissed * 2)) * weaponCount) * 25) + (((D.samKilled - (D.samMissed * 2)) * (comm.gameData.difficulty + 1)) * 50)) + (((D.groundKilled - (D.groundMissed * 2)) * weaponCount) * 20)) + ((weaponCount * D.primaryHit) * 200)) + ((weaponCount * D.secondaryHit) * 100));
    score = i32(idiv(score * 2, waypointCount + 1));
    if (ejected !== 0) {
        if (score < 0) {
            score = i32(0);
        }
        switch (comm.commData.setupDone) {
        case 1:
            score = i32(idiv(score, 2));
            break;
        case 2:
            score = i32(idiv(score * 3, 4));
            break;
        }
    }
    return score;
}

export function showEventPopup(): void {
    let spriteIdx: number = 0;
    if (D.popupVisible === 1) {
        gfx_copyRect(1, 0, 150, 0, D.popupX, D.popupY, 48, 40);
        D.popupVisible = 0;
    }
    spriteIdx = i16(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).status & 0x3f);
    switch (spriteIdx) {
    case 1:
        if (D.slotInfoTable[(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).unitId & 0x7f) * 16] & 8) {
            spriteIdx = i16(15);
        } else {
            spriteIdx = i16(0);
        }
        break;
    case 12:
        spriteIdx = i16(2);
        break;
    case 3:
        spriteIdx = i16(1);
        break;
    case 2:
        spriteIdx = i16(2);
        break;
    case 5:
        spriteIdx = i16(3);
        break;
    case 8:
        if (D.curRecordIdx === 0) {
            spriteIdx = i16(8);
        } else {
            if (comm.commData.setupDone === 3) {
                D.ejectedFlag = 1;
                spriteIdx = i16(7);
            } else if (comm.commData.setupDone === 1) {
                D.ejectedFlag = 1;
                spriteIdx = i16(14);
            } else if (D.missionResult === 0) {
                D.ejectedFlag = 1;
                spriteIdx = i16(11);
            } else {
                D.ejectedFlag = 1;
                spriteIdx = i16(13);
            }
        }
        break;
    case 10:
        spriteIdx = i16(10);
        break;
    }
    if (((u16(mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1)) < 115) && ((u16(mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1)) < 89)) {
        D.popupX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) + 10;
        D.popupY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) + 10;
    } else if (((u16(mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1)) >= 115) && ((u16(mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1)) < 89)) {
        D.popupX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) - 58;
        D.popupY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) + 10;
    } else if (((u16(mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1)) >= 115) && ((u16(mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1)) >= 89)) {
        D.popupX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) - 58;
        D.popupY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) - 40;
    } else {
        D.popupX = (mapToScreenX(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapX) + D.mapViewX1) + 10;
        D.popupY = (mapToScreenY(at(FlightRecord, ptrAdd(ptrAdd(D.flightDataBuf, 2), (D.curRecordIdx) * 6)).mapY) + D.mapViewY1) - 40;
    }
    gfx_copyRect(0, D.popupX, D.popupY, 1, 0, 150, 48, 40);
    gfx_copyRect(1, D.popupSpriteX[spriteIdx], D.popupSpriteY[spriteIdx], 0, D.popupX, D.popupY, 48, 40);
    D.popupVisible = 1;
}
