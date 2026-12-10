/* Translated from stpilot.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { drawText, loadPicture, setMouse } from './stscreen';
import { drv_6a8a, sprintf, strlen } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function drawPilotInfo(): void {
    let buf = new Int8Array(80);
    if (D.flag_d2a2) {
        setMouse(0xa8, 0x4e);
    } else {
        setMouse(0x115, 0x35);
    }
    D.textCtx.fc = 3;
    D.textCtx.f4 = 8;
    sprintf(buf, D.fmtRankName, D.rankNames[comm.gameData.rank], lastWord(D.pilots[comm.gameData.pilotIdx].name));
    buf[0x18] = 0;
    drawText(D.textCtx, buf, 0x69, 0x7a);
    drawText(D.textCtx, D.theaterNames[comm.gameData.theater], 0x67, 0x84);
    drawText(D.textCtx, D.tensionNames[comm.gameData.field3a], 0x73, 0x8b);
    drawText(D.textCtx, D.missionNames[comm.gameData.field3c], 0x72, 0x97);
    drawText(D.textCtx, D.qualityNames[comm.gameData.field3e], 0x82, 0xa7);
    drawText(D.textCtx, D.landingNames[comm.gameData.field40], 0x82, 0xaf);
    drawText(D.textCtx, D.levelNames[comm.gameData.field42], 0x82, 0xb7);
    sprintf(buf, D.fmtNumber, difficultyLevel());
    drawText(D.textCtx, buf, 0xbd, 0x73);
    drv_6a8a(1, 0x67, 0x73, 0, 0x67, 0x73, 0x64, 0x49);
}

export function difficultyLevel(): number {
    let level: number = 0;
    level = u16(((idiv(u16(((D.theaterDiff[comm.gameData.theater] + D.missionDiff[comm.gameData.field3c]) + D.qualityDiff[comm.gameData.field3e]) + D.landingDiff[comm.gameData.field40]), 3)) - comm.gameData.field42) + 2);
    if (level > 10) {
        level = u16(10);
    }
    return u16(level);
}

export function drawQuitScreen(): void {
    loadPicture(0x1e, 3);
    drv_6a8a(1, 0, 0, 4, 0, 0, 0x140, 0xc8);
    drv_6a8a(3, D.quitRect[(0) * 6 + 0], D.quitRect[(0) * 6 + 1], 0, D.quitRect[(0) * 6 + 2], D.quitRect[(0) * 6 + 3], D.quitRect[(0) * 6 + 4], D.quitRect[(0) * 6 + 5]);
    drv_6a8a(3, D.quitRect[(0) * 6 + 0], D.quitRect[(0) * 6 + 1], 1, D.quitRect[(0) * 6 + 2], D.quitRect[(0) * 6 + 3], D.quitRect[(0) * 6 + 4], D.quitRect[(0) * 6 + 5]);
}

export function lastWord(s: any = 0): any {
    let i: number = 0;
    i = i16(strlen(s) - 1);
    while (peek_i8(s, i) !== 32) {
        if (i <= 0) {
            break;
        }
        i = i16(i - 1);
    }
    if (i > 0) {
        i = i16(i + 1);
    }
    return ptrAdd(s, i);
}
