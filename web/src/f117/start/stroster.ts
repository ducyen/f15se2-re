/* Translated from stroster.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, GameData } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { rosterDraw } from './stco';
import { saveRoster } from './stmain';
import { randomInt } from './stmisc';
import { lastWord } from './stpilot';
import { drawText, hideCursor, menuItemAt, queuePalette, runMenu, showMessage, showScreen, waitFrames } from './stscreen';
import { drawImage, drawTextCentered, textWidth } from './stui';
import { drv_69d1, drv_6a8a, drv_6b7a, drv_6b7f, drv_6bb1, isprint, itoa, ltoa, sprintf, strcpy, strlen, waitFrame, zeroMem } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function rosterScreen(): Promise<number> {
    let cl: number = 0;
    let item: number = 0;
    poke_i16(D.resumeFlag, 0, 0);
    (await showScreen(7, rosterDraw));
    for (; ; ) {
        cl = i16((await runMenu(D.rosterMenu)));
        switch (cl) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
        case 6:
        case 7:
        case 8:
        case 9:
        case 10:
            switch (D.pilots[cl - 1].field4e) {
            case 0:
                if (D.flag_d2a2 && ((await showMessage(D.msgChangePilot, 0x56, 0x46)) === 2)) {
                    continue;
                }
                D.flag_d2a2 = 0;
                queuePalette(0xff - comm.gameData.pilotIdx, ptrAdd(D.rgb11c4, 9), 1);
                copyStruct(D.pilots[comm.gameData.pilotIdx], comm.gameData, 80);
                copyStruct(comm.gameData, D.pilots[cl - 1], 80);
                comm.gameData.pilotIdx = cl - 1;
                if (comm.commData.field22 === 0) {
                    comm.gameData.theater = 0;
                    comm.gameData.field3c = comm.gameData.field3c | 2;
                }
                queuePalette(0x100 - cl, ptrAdd(D.rgb11c4, 3), 1);
                (await pilotSettings());
                break;
            case 1:
                (await showMessage(D.msgRetired, 0x56, 0x46));
                break;
            case 2:
                (await showMessage(D.msgDeceased, 0x56, 0x46));
                break;
            }
            break;
        case 0x162:
            item = i16(menuItemAt(D.rosterMenu.items, D.rosterMenu.count));
            if ((item === 0) || (item > 10)) {
                continue;
            }
            if (D.flag_d2a2 && ((await showMessage(D.msgChangePilot, 0x56, 0x46)) === 2)) {
                continue;
            }
            (await nameEntry(item - 1));
            D.flag_d2a2 = 0;
            break;
        case 11:
        case 0x63:
            hideCursor();
            switch (comm.gameData.field4e) {
            case 0:
                D.weaponUnavail[0] = D.weaponUnavail[1] = comm.gameData.field42;
                (await saveRoster(1));
                return i16(0);
            case 1:
                (await showMessage(D.msgRetired, 0x56, 0x46));
                break;
            case 2:
                (await showMessage(D.msgDeceased, 0x56, 0x46));
                break;
            }
            break;
        }
    }
}

export function rosterHover(): void {
    let item: number = 0;
    item = u8(menuItemAt(D.rosterMenu.items, D.rosterMenu.count));
    if ((D.byte_d096 !== 0) && (D.byte_d096 !== item)) {
        if ((comm.gameData.pilotIdx - D.byte_d096) !== (-1)) {
            queuePalette(0x100 - D.byte_d096, ptrAdd(D.rgb11c4, 9), 1);
        }
        if (D.byte_d096 <= 10) {
            drv_6a8a(3, 0x24, 0x9f, 1, 0x24, 0x9f, 0xe0, 0x29);
            drv_6a8a(3, 0x24, 0x9f, 0, 0x24, 0x9f, 0xe0, 0x29);
        }
    }
    if ((item !== 0) && (D.byte_d096 !== item)) {
        if ((comm.gameData.pilotIdx - item) !== (-1)) {
            queuePalette(0x100 - item, ptrAdd(D.bytes11be, 3), 1);
        }
        if (item <= 10) {
            drawPilotSummary(item - 1);
        }
    }
    D.byte_d096 = item;
}

export function drawPilotSummary(i: number = 0): void {
    i = i16(i);
    let xe: number = 0;
    let pm: any = 0;
    let buf = new Int8Array(40);
    let last: any = 0;
    D.textCtx.fc = 4;
    D.textCtx.f4 = 1;
    pm = D.pilots[i];
    last = lastWord(at(GameData, pm).name);
    sprintf(buf, D.fmtRankName1, D.rankNames[at(GameData, pm).rank], last);
    buf[24] = 0;
    drawText(D.textCtx, buf, 0x32, 0x9f);
    D.textCtx.f4 = 0x1c;
    sprintf(buf, D.fmtBest, at(GameData, pm).bestMission);
    drawText(D.textCtx, buf, 0x32, 0xa8);
    sprintf(buf, D.fmtLast, at(GameData, pm).lastMission);
    drawText(D.textCtx, buf, 0x32, 0xb0);
    drawText(D.textCtx, D.qualityShort[at(GameData, pm).field3e], 0xa2, 0xa0);
    drawText(D.textCtx, D.landingShort[at(GameData, pm).field40], 0xa2, 0xa8);
    drawText(D.textCtx, D.levelNames[at(GameData, pm).field42], 0xa2, 0xb0);
    xe = i16(0x24);
    if (at(GameData, pm).cmhs !== 0) {
        drv_6a8a(4, 0, 0x98, 1, 0x24, 0xbf, 0x22, 8);
        sprintf(buf, D.fmtCMH, at(GameData, pm).cmhs);
        drawTextCentered(D.textCtx, buf, 0x35, 0xb8);
        xe = i16(0x4a);
    }
    if (at(GameData, pm).dfcs !== 0) {
        drv_6a8a(4, 0, 0xa0, 1, xe, 0xbf, 0x22, 8);
        sprintf(buf, D.fmtDFC, at(GameData, pm).dfcs);
        drawTextCentered(D.textCtx, buf, xe + 0x11, 0xb8);
        xe = i16(xe + 0x26);
    }
    if (at(GameData, pm).afcs !== 0) {
        drv_6a8a(4, 0, 0xa8, 1, xe, 0xbf, 0x22, 8);
        sprintf(buf, D.fmtAFC, at(GameData, pm).afcs);
        drawTextCentered(D.textCtx, buf, xe + 0x11, 0xb8);
        xe = i16(xe + 0x26);
    }
    if (at(GameData, pm).silverStars !== 0) {
        drv_6a8a(4, 0, 0xb0, 1, xe, 0xbf, 0x22, 8);
        sprintf(buf, D.fmtSS, at(GameData, pm).silverStars);
        drawTextCentered(D.textCtx, buf, xe + 0x11, 0xb8);
        xe = i16(xe + 0x26);
    }
    if (at(GameData, pm).airMedals !== 0) {
        drv_6a8a(4, 0, 0xb8, 1, xe, 0xbf, 0x22, 8);
        sprintf(buf, D.fmtAM, at(GameData, pm).airMedals);
        drawTextCentered(D.textCtx, buf, xe + 0x11, 0xb8);
        xe = i16(xe + 0x26);
    }
    if (at(GameData, pm).purpleHearts !== 0) {
        drv_6a8a(4, 0, 0xc0, 1, xe, 0xbf, 0x22, 8);
        sprintf(buf, D.fmtPH, at(GameData, pm).purpleHearts);
        drawTextCentered(D.textCtx, buf, xe + 0x11, 0xb8);
        xe = i16(xe + 0x26);
    }
    drv_6a8a(1, 0x24, 0x9f, 0, 0x24, 0x9f, 0xe0, 0x29);
}

export function drawRosterLine(i: number = 0, y: number = 0): void {
    i = i16(i);
    y = i16(y);
    let pm: any = 0;
    let buf = new Int8Array(80);
    let w: number = 0;
    drv_6a8a(3, 0x1e, y, 1, 0x1e, y, 0x102, 8);
    pm = D.pilots[i];
    sprintf(buf, D.fmtRankName2, D.rankNames[at(GameData, pm).rank], at(GameData, pm).name);
    drawText(D.textCtx, buf, 0x1e, y);
    ltoa(at(GameData, pm).score, buf, 10);
    drawText(D.textCtx, buf, 0xe0 - (w = i16(textWidth(D.textCtx, buf))), y);
    itoa(at(GameData, pm).field36, buf, 10);
    drawText(D.textCtx, buf, 0xf6 - (w = i16(textWidth(D.textCtx, buf))), y);
    strcpy(buf, D.statusNames[at(GameData, pm).field4e]);
    drawText(D.textCtx, buf, (idiv(0x23 - (w = i16(textWidth(D.textCtx, buf))), 2)) + 0xfd, y);
    sprintf(buf, D.fmtRankName3, D.rankNames[at(GameData, pm).rank], at(GameData, pm).name);
    drawText(D.textCtx, buf, 0x1e, y);
    ltoa(at(GameData, pm).score, buf, 10);
    drawText(D.textCtx, buf, 0xe0 - (w = i16(textWidth(D.textCtx, buf))), y);
    itoa(at(GameData, pm).field36, buf, 10);
    drawText(D.textCtx, buf, 0xf6 - (w = i16(textWidth(D.textCtx, buf))), y);
    strcpy(buf, D.statusNames[at(GameData, pm).field4e]);
    drawText(D.textCtx, buf, (idiv(0x23 - (w = i16(textWidth(D.textCtx, buf))), 2)) + 0xfd, y);
}

export async function nameEntry(i: number = 0): Promise<number> {
    i = i16(i);
    let start: number = 0;
    let key: number = 0;
    let lenj: number = 0;
    let y: number = 0;
    let pf: any = 0;
    let done: number = 0;
    let bufc = new Int8Array(50);
    hideCursor();
    pf = D.pilots[i];
    y = i16((i * 10) + 0x2c);
    D.textCtx.f4 = 0xff - i;
    drv_6a8a(3, 0x1e, y, D.textCtx.fc = 1, 0x1e, y, 0x9e, 8);
    strcpy(bufc, D.rankNames[0]);
    drawText(D.textCtx, bufc, 0x1e, y);
    drv_69d1(D.textCtx, D.strCursor);
    start = i16(lenj = i16(strlen(bufc)));
    drv_6a8a(1, 0x1e, y, 0, 0x1e, y, 0x9e, 8);
    done = i8(0);
    do {
        if (((start - lenj) === (-0x1d)) || (textWidth(D.textCtx, bufc) > 0x96)) {
            key = i8(13);
        } else {
            while (drv_6b7a() !== 0) {
                await waitFrame(); // the original busy-waits for a key
            }
            key = i8(drv_6b7f());
        }
        switch (key) {
        default:
            if (isprint(key)) {
                bufc[((__t) => (lenj = i16(__t + 1), __t))(lenj)] = key;
                bufc[lenj] = 0;
            }
            break;
        case 13:
            queuePalette(0xff - comm.gameData.pilotIdx, ptrAdd(D.rgb11c4, 9), 1);
            queuePalette(0xff - i, ptrAdd(D.rgb11c4, 3), 1);
            zeroMem(pf, 80);
            strcpy(at(GameData, pf).name, ptrAdd(bufc, start));
            at(GameData, pf).pilotIdx = i;
            at(GameData, pf).field3a = 2;
            at(GameData, pf).field3c = 3;
            at(GameData, pf).field4e = 0;
            copyStruct(comm.gameData, pf, 80);
        case 0x1b:
            drawRosterLine(i, y);
            drv_6a8a(1, 0x1e, y, 0, 0x1e, y, 0x10e, 8);
            return i16(0);
        case 98:
            if (lenj > start) {
                bufc[lenj = i16(lenj - 1)] = 0;
            }
            break;
        }
        drv_6a8a(3, 0x1e, y, 1, 0x1e, y, 0x9e, 8);
        drawText(D.textCtx, bufc, 0x1e, y);
        if (!done) {
            drv_69d1(D.textCtx, D.strCursor2);
        }
        drv_6a8a(1, 0x1e, y, 0, 0x1e, y, 0x9e, 8);
    } while (!done);
    return 0; // falls off the end (AX unspecified in C)
}

export async function pilotSettings(): Promise<void> {
    let old: number = 0;
    let onei = new Int8Array(50);
    let k: number = 0;
    let y: number = 0;
    let x: number = 0;
    let bufk = new Int8Array(50);
    let doneb: number = 0;
    let ce: number = 0;
    let oldY: number = 0;
    let oldX: number = 0;
    let saved: number = 0;
    hideCursor();
    saved = i16(D.byte_d096);
    D.byte_d096 = 0;
    oldX = i16(D.mouseX);
    oldY = i16(D.mouseY);
    D.mouseX = 0x103;
    D.mouseY = 0xb4;
    queuePalette(0xeb, ptrAdd(D.palette, 0xeb * 3), 10);
    drv_6a8a(1, 0xc0, 0x28, 4, 0x6f, 0, 0x6f, 0x98);
    drv_6a8a(4, 0, 0, 1, 0xc0, 0x28, 0x6f, 0x98);
    drawImage(D.textCtx, D.settingX[comm.gameData.field3e + 1] + 0xc0, D.settingY[comm.gameData.field3e + 1] + 0x28, D.pageSegs[5]);
    drawImage(D.textCtx, D.settingX[comm.gameData.field40 + 5] + 0xc0, D.settingY[comm.gameData.field40 + 5] + 0x28, D.pageSegs[5]);
    drawImage(D.textCtx, D.settingX[comm.gameData.field42 + 8] + 0xc0, D.settingY[comm.gameData.field42 + 8] + 0x28, D.pageSegs[5]);
    drv_6a8a(1, 0xc0, 0x28, 0, 0xc0, 0x28, 0x6f, 0x98);
    sprintf(bufk, D.fmtRankName4, D.rankNames[comm.gameData.rank], lastWord(D.pilots[comm.gameData.pilotIdx].name));
    D.fillRect.fc = D.textCtx.fc = 3;
    D.fillRect.f4 = D.textCtx.f4 = 0x1c;
    for (k = i16(0); (k < 0x32) && (((await waitFrames(randomInt(6) + 6)), ((bufk[k] !== 0) ? 1 : 0))); k = i16(k + 1)) {
        onei[k] = bufk[k];
        onei[k + 1] = 0;
        if (textWidth(D.fillRect, onei) > 0x52) {
            break;
        }
        drv_6bb1(0x21);
        drawText(D.fillRect, onei, 0xd9, 0x37);
        drawText(D.textCtx, onei, 0xd9, 0x37);
    }
    doneb = i8(0);
    while (!doneb) {
        ce = i16((await runMenu(D.pilotMenu)));
        switch (ce) {
        case 1:
        case 2:
        case 3:
        case 4:
            old = i16(comm.gameData.field3e + 1);
            comm.gameData.field3e = ce - 1;
            break;
        case 5:
        case 6:
        case 7:
            old = i16(comm.gameData.field40 + 5);
            comm.gameData.field40 = ce - 5;
            break;
        case 8:
        case 9:
            old = i16(comm.gameData.field42 + 8);
            comm.gameData.field42 = ce - 8;
            if ((comm.gameData.field42 !== 0) && ((comm.gameData.field3c === 0) || (comm.gameData.field3c === 2))) {
                ++comm.gameData.field3c;
            }
            break;
        case 10:
        case 0x63:
            doneb = i8(1);
            break;
        }
        if (ce < 10) {
            drv_6a8a(4, x, y, 1, (x = i16(D.settingX[old])) + 0xc0, (y = i16(D.settingY[old])) + 0x28, 0xc, 8);
            drv_6a8a(4, x, y, 0, x + 0xc0, y + 0x28, 0xc, 8);
            x = i16(D.settingX[ce] + 0xc0);
            y = i16(D.settingY[ce] + 0x28);
            drv_6bb1(0x1b);
            drawImage(D.textCtx, x, y, D.pageSegs[5]);
            drawImage(D.fillRect, x, y, D.pageSegs[5]);
        }
    }
    drv_6a8a(4, 0x6f, 0, 1, 0xc0, 0x28, 0x6f, 0x98);
    drv_6a8a(4, 0x6f, 0, 0, 0xc0, 0x28, 0x6f, 0x98);
    D.byte_d096 = saved;
    if (ce === 0x63) {
        copyStruct(comm.gameData, D.pilots[comm.gameData.pilotIdx], 80);
        D.mouseX = oldX;
        D.mouseY = oldY;
    } else {
        copyStruct(D.pilots[comm.gameData.pilotIdx], comm.gameData, 80);
        D.mouseX = 0x129;
        D.mouseY = 0xb6;
    }
}

export function pilotSettingsHover(): void {
    let item: number = 0;
    item = u8(menuItemAt(D.pilotMenu.items, D.pilotMenu.count));
    if ((D.byte_d096 !== 0) && (D.byte_d096 !== item)) {
        queuePalette(0xf5 - D.byte_d096, ptrAdd(D.rgb11c4, 12), 1);
    }
    if ((item !== 0) && (D.byte_d096 !== item)) {
        queuePalette(0xf5 - item, ptrAdd(D.bytes11be, 3), 1);
    }
    D.byte_d096 = item;
}
