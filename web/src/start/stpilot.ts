/* Translated from stpilot.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Pilot } from './stdata.generated';
import { comm } from '../egame/comm';
import { structAssign, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { clearRect } from './gfximpl';
import { pollMenuInput, waitMdaCgaStatus } from './stmissn';
import { showSprite } from './stsprit';
import { drawStringCentered, my_itoa, my_ltoa, stringWidth } from './textfmt';
import { cleanup, doFcbSearch, drawStringAt, exit, fclose, fopen, fread, fwrite, gfx_commitPage, gfx_flipPage, gfx_setDac, gfx_setFadeSteps, gfx_switchColor, gfx_waitRetrace, loadPic, misc_checkKeyBuf, misc_clearKeyFlags, misc_getKey, misc_readJoystick, mystrcat, mystrcpy, mystrlen, openShowPic, putch, restoreCbreakHandler, restoreTimerIrqHandler, setTimerIrqHandler } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function pilotSelect(needSplash: number = 0): Promise<void> {
    needSplash = i16(needSplash);
    let unused: number = 0;
    (await gfx_waitRetrace());
    loadHallfame();
    if (needSplash === 0) {
        (await updateHallfame());
    }
    gfx_setFadeSteps(4);
    loadPic("ArmPiece.Pic", D.menuSprites);
    gfx_setFadeSteps(7);
    (await openShowPic("HiScore.Pic", peek_i16(D.screenBuf, 0)));
    displayPilots();
    gfx_setDac(1);
    gfx_flipPage();
    (await processPilotInput());
    0;
    pilotToGameData(D.hallfameBuf[D.selectedPilotIdx]);
    poke_i16(D.screenBuf, (3) * 2, 0);
    clearRect(D.screenBuf, 0, 0, 319, 199);
}

export async function updateHallfame(): Promise<void> {
    let shiftIdx: number = 0;
    if (comm.gameData.hallOfFameEligible !== 0) {
        D.selectedPilotIdx = 8 - 2;
        for (; D.selectedPilotIdx >= 0; --D.selectedPilotIdx) {
            if (D.hallfameBuf[D.selectedPilotIdx].total_score >= comm.gameData.totalScore) {
                break;
            }
        }
        ++D.selectedPilotIdx;
        for (shiftIdx = i16(comm.gameData.pilotIdx - 1); shiftIdx >= D.selectedPilotIdx; shiftIdx = i16(shiftIdx - 1)) {
            structAssign(D.hallfameBuf[shiftIdx + 1], D.hallfameBuf[shiftIdx]);
        }
    } else {
        D.selectedPilotIdx = comm.gameData.pilotIdx;
    }
    gameDataToPilot(D.hallfameBuf[D.selectedPilotIdx]);
    if (doFcbSearch() !== 0) {
        saveHallfame();
        return;
    }
    poke_i16(D.screenBuf, (3) * 2, 0);
    clearRect(D.screenBuf, 0, 0, 319, 199);
    gfx_commitPage();
    poke_i16(D.screenBuf, (2) * 2, 0xf);
    drawStringCentered(D.screenBuf, "Original Disk in drive.  Roster will not be saved.", 0, 100, 320);
    drawStringCentered(D.screenBuf, "Press a key to continue.", 0, 150, 320);
    poke_i16(D.screenBuf, (2) * 2, 7);
    gfx_flipPage();
    (await misc_getKey());
    (await gfx_waitRetrace());
}

export function displayPilots(): void {
    let pilotIdx: number = 0;
    poke_i16(D.screenBuf, (3) * 2, 0);
    pilotIdx = i16(0);
    do {
        0;
        printPilot(pilotIdx);
    } while ((pilotIdx = i16(pilotIdx + 1)) < 8);
    D.screenDesc.color = 0xf;
    drawStringCentered(D.pageNumPtr, "Use SELECTOR to choose pilot,  ESC to enter new pilot.", 0, 192, 320);
    gfx_commitPage();
}

export function printPilot(pilotIdx: number = 0): void {
    pilotIdx = i16(pilotIdx);
    let pilot: any = 0;
    let xPos: number = 0;
    let yPos: number = 0;
    let medalIdx: number = 0;
    let totalMedalWidth: number = 0;
    pilot = D.hallfameBuf[pilotIdx];
    xPos = i16((pilotIdx < 4 ? 16 : 160));
    yPos = i16(((pilotIdx & (4 - 1)) * 44) + 20);
    clearRect(D.screenBuf, xPos, yPos - 1, xPos + 143, yPos + 32);
    D.screenDesc.color = (pilotIdx === D.selectedPilotIdx ? 0xf : 7);
    mystrcpy(D.todayMissStrBuf, D.ranks[at(Pilot, pilot).rank & 0xf]);
    0;
    mystrcat(D.todayMissStrBuf, at(Pilot, pilot).name);
    0;
    drawStringCentered(D.screenBuf, D.todayMissStrBuf, xPos, yPos, 144);
    0;
    D.screenDesc.color = 0xc;
    D.screenDesc.font = 4;
    my_ltoa(at(Pilot, pilot).total_score, D.todayMissStrBuf);
    0;
    mystrcat(D.todayMissStrBuf, " (");
    0;
    my_itoa(at(Pilot, pilot).last_score, ptrAdd(D.todayMissStrBuf, mystrlen(D.todayMissStrBuf)));
    mystrcat(D.todayMissStrBuf, ")");
    0;
    drawStringCentered(D.screenBuf, D.todayMissStrBuf, xPos, yPos + 9, 144);
    D.screenDesc.font = 1;
    for (medalIdx = i16(0), totalMedalWidth = i16(0); medalIdx < 7; medalIdx = i16(medalIdx + 1)) {
        if ((at(Pilot, pilot).medals & (1 << medalIdx)) === 0) {
            continue;
        }
        totalMedalWidth = i16(totalMedalWidth + (D.medalWidth[medalIdx] + 4));
    }
    0;
    xPos = i16(xPos + (idiv(144 - totalMedalWidth, 2)));
    yPos = i16(yPos + 17);
    medalIdx = i16(0);
    do {
        if ((at(Pilot, pilot).medals & (1 << medalIdx)) === 0) {
            continue;
        }
        showSprite(peek_i16(D.screenBuf, (0) * 2), xPos, yPos, D.medalSpriteX[medalIdx], D.medalSpriteY[medalIdx], D.medalWidth[medalIdx], 16);
        xPos = i16(xPos + (D.medalWidth[medalIdx] + 4));
    } while ((medalIdx = i16(medalIdx + 1)) < 7);
}

export async function processPilotInput(): Promise<void> {
    let prevIdx: number = 0;
    let xPos: number = 0;
    let shiftIdx: number = 0;
    let yPos: number = 0;
    D.pilotSelectFlag = 1;
    setTimerIrqHandler();
    while ((prevIdx = i16(D.selectedPilotIdx), 1)) {
        const __key = (await pollMenuInput());
        switch (__key) {
        case 0xd:
            if ((D.hallfameBuf[D.selectedPilotIdx].medals & 0x60) === 0) {
                restoreTimerIrqHandler();
                D.pilotSelectFlag = 0;
                0;
                return;
            }
            putch(0x7);
            continue;
        case 0x1b:
            D.hallfameBuf[D.selectedPilotIdx].theater = D.hallfameBuf[D.selectedPilotIdx].difficulty = D.hallfameBuf[D.selectedPilotIdx].total_score = D.hallfameBuf[D.selectedPilotIdx].last_score = D.hallfameBuf[D.selectedPilotIdx].medals = D.hallfameBuf[D.selectedPilotIdx].rank = 0;
            (await pilotNameInput(D.screenBuf, 20, 8, 8, D.hallfameBuf[D.selectedPilotIdx]));
            pilotToGameData(D.hallfameBuf[D.selectedPilotIdx]);
            shiftIdx = i16(D.selectedPilotIdx);
            while (shiftIdx < (8 - 1)) {
                structAssign(D.hallfameBuf[shiftIdx], D.hallfameBuf[shiftIdx + 1]);
                shiftIdx = i16(shiftIdx + 1);
            }
            gameDataToPilot(D.hallfameBuf[8 - 1]);
            D.selectedPilotIdx = 8 - 1;
            displayPilots();
            if (doFcbSearch() !== 0) {
                saveHallfame();
            }
            continue;
        case 0x4800:
        case 0x5000:
        case 0x4b00:
        case 0x4d00:
            D.selectedPilotIdx = D.selectedPilotIdx + ({ 0x4800: -1, 0x5000: 1, 0x4b00: -4, 0x4d00: 4 } as Record<number, number>)[__key];
            D.selectedPilotIdx = D.selectedPilotIdx & (8 - 1);
            xPos = i16((prevIdx < 4 ? 16 : 160));
            yPos = i16(((prevIdx & (4 - 1)) * 44) + 20);
            gfx_switchColor(D.screenBuf, xPos, yPos, xPos + 143, yPos + 8, 0xf, 7);
            xPos = i16((D.selectedPilotIdx < 4 ? 16 : 160));
            yPos = i16(((D.selectedPilotIdx & (4 - 1)) * 44) + 20);
            gfx_switchColor(D.screenBuf, xPos, yPos, xPos + 143, yPos + 8, 7, 0xf);
        }
    }
    0;
}

export async function blinkPilot(): Promise<void> {
    let xPos: number = 0;
    let yPos: number = 0;
    if (D.pilotSelectFlag === 0) {
        return;
    }
    (await waitMdaCgaStatus(6));
    xPos = i16((D.selectedPilotIdx < 4 ? 16 : 160));
    yPos = i16(((D.selectedPilotIdx & (4 - 1)) * 44) + 20);
    gfx_switchColor(D.screenBuf, xPos, yPos, xPos + 143, yPos + 8, D.blinkColors[D.blinkColorIdx], D.blinkColors[D.blinkColorIdx ^ 1]);
    D.blinkColorIdx = D.blinkColorIdx ^ 1;
}

export function gameDataToPilot(pilot: any = 0): void {
    let charIdx: number = 0;
    for (charIdx = i16(0); at(Pilot, pilot).name[charIdx] = comm.gameData.pilotName[charIdx]; charIdx = i16(charIdx + 1)) {
    }
    at(Pilot, pilot).total_score = comm.gameData.totalScore;
    at(Pilot, pilot).last_score = comm.gameData.lastScore;
    at(Pilot, pilot).theater = comm.gameData.theater;
    at(Pilot, pilot).difficulty = comm.gameData.difficulty;
    at(Pilot, pilot).rank = (comm.gameData.rankHigh * 64) + comm.gameData.rank;
    at(Pilot, pilot).medals = ((u8((comm.gameData.campaignProgress === 2 ? 0x20 : 0))) + (u8((comm.gameData.campaignProgress === 1 ? 0x40 : 0)))) + comm.gameData.medals;
}

export function pilotToGameData(pilotData: any = 0): void {
    let charIdx: number = 0;
    for (charIdx = i16(0); 1; charIdx = i16(charIdx + 1)) {
        if ((comm.gameData.pilotName[charIdx] = peek_u8(pilotData, charIdx)) === 0) {
            break;
        }
    }
    comm.gameData.totalScore = peek_u32(ptrAdd(pilotData, 0x16), 0);
    comm.gameData.lastScore = peek_u16(ptrAdd(pilotData, 0x1a), 0);
    comm.gameData.theater = peek_u8(ptrAdd(pilotData, 0x1e), 0);
    comm.gameData.difficulty = peek_u8(ptrAdd(pilotData, 0x1f), 0);
    comm.gameData.rank = (peek_u8(ptrAdd(pilotData, 0x1c), 0)) & 0xf;
    comm.gameData.medals = (peek_u8(ptrAdd(pilotData, 0x1d), 0)) & 0x1f;
    comm.gameData.rankHigh = (peek_u8(ptrAdd(pilotData, 0x1c), 0)) >> 6;
    comm.gameData.campaignProgress = 0;
    comm.gameData.pilotIdx = D.selectedPilotIdx;
}

export async function pilotNameInput(page: any = 0, a: number = 0, b: number = 0, c: number = 0, pilot: any = 0): Promise<void> {
    a = i16(a);
    b = i16(b);
    c = i16(c);
    let blinkToggle: number = 0;
    let xPos: number = 0;
    let yPos: number = 0;
    let nameLen: number = 0;
    let cursorX: number = 0;
    let keyCode: number = 0;
    let rankWidth: number = 0;
    blinkToggle = i16(0);
    0;
    xPos = i16((D.selectedPilotIdx < 4 ? 16 : 160));
    yPos = i16(((D.selectedPilotIdx & (4 - 1)) * 44) + 20);
    clearRect(page, xPos, yPos, xPos + 143, yPos + 35);
    drawStringAt(page, D.ranks[0], xPos, yPos);
    xPos = i16(xPos + (rankWidth = i16(stringWidth(page, D.ranks[0]))));
    rankWidth = i16(143 - rankWidth);
    poke_i16(D.screenBuf, (3) * 2, 0);
    clearRect(page, 15, 192, 303, 197);
    drawStringCentered(D.pageNumPtr, "\xfeENTER YOUR NAME !", 15, 192, 289);
    misc_clearKeyFlags();
    keyCode = u16(0x18);
    do {
        0;
        switch (keyCode) {
        case 0x18:
            nameLen = i16(0);
            at(Pilot, pilot).name[0] = 0;
            clearRect(page, xPos, yPos, xPos + rankWidth, yPos + c);
            drawStringAt(page, at(Pilot, pilot).name, xPos, yPos);
            cursorX = i16(peek_i16(page, (4) * 2));
            break;
        case 8:
            if (nameLen > 0) {
                nameLen = i16(nameLen - 1);
                at(Pilot, pilot).name[nameLen] = 0;
                clearRect(page, xPos, yPos, xPos + rankWidth, yPos + c);
                drawStringAt(page, at(Pilot, pilot).name, xPos, yPos);
                cursorX = i16(peek_i16(page, (4) * 2));
            }
            break;
        default:
            if ((((keyCode >= 0x20) && (keyCode <= 0x7f)) && (nameLen < a)) && (stringWidth(page, at(Pilot, pilot).name) <= 144)) {
                0;
                at(Pilot, pilot).name[((__t) => (nameLen = i16(__t + 1), __t))(nameLen)] = keyCode;
                at(Pilot, pilot).name[nameLen] = 0;
                clearRect(page, xPos, yPos, xPos + rankWidth, yPos + c);
                drawStringAt(page, at(Pilot, pilot).name, xPos, yPos);
                cursorX = i16(peek_i16(page, (4) * 2));
            }
            break;
        }
        while ((await getJoyKey()) === 0) {
            (await waitMdaCgaStatus(3));
            gfx_switchColor(page, xPos, yPos - 1, xPos + rankWidth, yPos + c, D.pilotNameInputColors[blinkToggle], D.pilotNameInputColors[blinkToggle ^ 1]);
            blinkToggle = i16(blinkToggle ^ 1);
            poke_i16(page, (3) * 2, D.pilotNameInputColors[blinkToggle]);
        }
        keyCode = u16((await readInputKey()));
        if ((keyCode & 0xff) !== 0) {
            keyCode = u16(keyCode & 0xff);
        }
        0;
        if (keyCode === 0xd) {
            poke_i16(D.screenBuf, (3) * 2, 0);
            clearRect(page, 15, 192, 303, 197);
            return;
        }
    } while (1);
}

export function loadHallfame(): void {
    let slotIdx: number = 0;
    let handle: any = 0;
    0;
    handle = fopen("HallFame", "rb");
    fread(ADDR.selectedPilotIdx, 2, 1, handle);
    0;
    slotIdx = i16(0);
    do {
        fread(ptrAdd(D.hallfameBuf, (slotIdx) * 32), 32, 1, handle);
        slotIdx = i16(slotIdx + 1);
    } while (slotIdx < 8);
    fclose(handle);
}

export function saveHallfame(): void {
    let fp: any = 0;
    let idx: number = 0;
    fp = fopen("HallFame", "wb");
    fwrite(ADDR.selectedPilotIdx, 2, 1, fp);
    idx = i16(0);
    do {
        fwrite(D.hallfameBuf[idx], 32, 1, fp);
    } while ((idx = i16(idx + 1)) < 8);
    fclose(fp);
}

export async function getJoyKey(): Promise<number> {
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
    return i16((((await misc_checkKeyBuf()) === 0) ? 1 : 0));
}

export async function readInputKey(): Promise<number> {
    let key: number = 0;
    if (comm.commData.setupUseJoy === 1) {
        do {
            if ((await misc_checkKeyBuf()) === 0) {
                break;
            }
        } while (misc_readJoystick(0) === 0);
        if ((await misc_checkKeyBuf()) !== 0) {
            key = i16(0xd);
        }
    }
    if (key !== 0xd) key = i16((await misc_getKey()));
    if ((key === 0x1000) || (D.cbreakHit !== 0)) {
        cleanup();
        if (D.cbreakHit !== 0) {
            restoreCbreakHandler();
        }
        exit(0);
    }
    return i16(key);
}
