/* Translated from stco.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { saveRoster } from './stmain';
import { drawRosterLine } from './stroster';
import { drawText, hideCursor, loadPicture, menuItemAt, queuePalette, runMenu, setMouse, showMessage, showScreen, waitFrames } from './stscreen';
import { animRunning, animateStep, drawImage, drawTextCentered, layoutText, orderAsc, orderDesc, startAnim } from './stui';
import { drv_6a8a, drv_6bb1, waitFrame } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function coDraw(): void {
    let kb: number = 0;
    let it: any = 0;
    loadPicture(0xa, 4);
    drv_6a8a(1, 0, 0, 3, 0, 0, 0x140, 0xc8);
    D.coChanged = D.byte_d096 = 0;
    copyStruct(ptrAdd(D.palette, D.theaterColor[comm.gameData.theater] * 3), ptrAdd(D.rgb11c4, 3), 3);
    if (comm.gameData.field42 !== 0) {
        copyStruct(ptrAdd(D.palette, 0xf1 * 3), copyStruct(ptrAdd(D.palette, 0xf3 * 3), ptrAdd(D.rgb11c4, 6), 3), 3);
    }
    for (it = addrOf(D.coMenu.items[12], 'x1'), kb = i16(0); kb < 2; kb = i16(kb + 1), it = ptrAdd(it, ((8) * 2))) {
        if (comm.gameData.field42 !== 0) {
            orderDesc(it);
        } else {
            orderAsc(it);
        }
    }
    if (comm.commData.field22 === 0) {
        copyStruct(ptrAdd(D.palette, 0xf3 * 3), copyStruct(ptrAdd(D.palette, 0xf2 * 3), ptrAdd(D.rgb11c4, 6), 3), 3);
        orderDesc(addrOf(D.coMenu.items[12], 'x1'));
        orderDesc(addrOf(D.coMenu.items[13], 'x1'));
    }
    drawImage(D.fillRect, D.markX[comm.gameData.field3a], D.markY[comm.gameData.field3a], D.pageSegs[5]);
    drawImage(D.textCtx, D.markX[comm.gameData.field3a], D.markY[comm.gameData.field3a], D.pageSegs[5]);
    drawImage(D.fillRect, D.markX[comm.gameData.field3c + 3], D.markY[comm.gameData.field3c + 3], D.pageSegs[5]);
    drawImage(D.textCtx, D.markX[comm.gameData.field3c + 3], D.markY[comm.gameData.field3c + 3], D.pageSegs[5]);
    drawTheaterName();
}

export async function coOffice(): Promise<number> {
    let prev: number = 0;
    let i: number = 0;
    let y: number = 0;
    let x: number = 0;
    let c: number = 0;
    (await showScreen(6, coDraw));
    for (; ; ) {
        c = i16((await runMenu(D.coMenu)));
        if ((D.flag_d2a2 !== 0) && (c < 0x11)) {
            if ((await showMessage(D.msgNewMission, 0x56, 0x46)) === 2) {
                c = i16(0);
            } else {
                D.flag_d2a2 = 0;
            }
        }
        switch (c) {
        case 1:
        case 2:
        case 3:
        case 5:
        case 6:
        case 7:
        case 8:
        case 9:
            if (comm.commData.field22 === 0) {
                (await showMessage(D.msgClearance, 0x46, 0x3c));
                break;
            }
        case 4:
            if (D.itemTheater[c] === comm.gameData.theater) {
                break;
            }
            queuePalette(D.theaterColor[comm.gameData.theater], D.rgb11ac, 1);
            comm.gameData.theater = D.itemTheater[c];
            queuePalette(D.theaterColor[comm.gameData.theater], ptrAdd(D.rgb11c4, 3), 1);
            drawTheaterName();
            break;
        case 10:
        case 11:
        case 12:
            if ((comm.gameData.field3a - c) === (-10)) {
                break;
            }
            prev = i16(comm.gameData.field3a);
            comm.gameData.field3a = c - 10;
            break;
        case 13:
        case 14:
        case 15:
        case 16:
            if ((comm.gameData.field3c - c) === (-13)) {
                break;
            }
            prev = i16(comm.gameData.field3c + 3);
            comm.gameData.field3c = c - 13;
            break;
        case 0x63:
            hideCursor();
            return i16(0);
        case 0x11:
            hideCursor();
            (await saveRoster(0));
            if (D.coChanged) {
                startAnim(4, ADDR.coAnimFrames, ADDR.coAnimScriptOut, 7);
            }
            i = i16(0);
            do {
                (await waitFrame());
                drv_6a8a(2, i + 0xf1, 0xa7, 0, i + 0x102, 0xbc, 1, 0xc);
                animateStep();
                i = i16(i + 1);
            } while (i < 0x3e);
            (await waitFrames(0x1e));
            return i16(0);
        }
        if (c > 9) {
            drv_6a8a(3, x = i16(D.markX[prev]), y = i16(D.markY[prev]), 1, x, y, 0xc, 8);
            drv_6a8a(3, x, y, 0, x, y, 0xc, 8);
            x = i16(D.markX[c - 10]);
            y = i16(D.markY[c - 10]);
            drv_6bb1(0x1b);
            drawImage(D.textCtx, x, y, D.pageSegs[5]);
            drawImage(D.fillRect, x, y, D.pageSegs[5]);
        }
    }
}

export function coHover(): void {
    let hl: number = 0;
    let restore: number = 0;
    let itema: number = 0;
    itema = u8(menuItemAt(D.coMenu.items, D.coMenu.count));
    if ((D.byte_d096 !== 0) && (D.byte_d096 !== itema)) {
        restore = i8(0);
        if (D.byte_d096 <= 9) {
            if (D.itemTheater[D.byte_d096] !== comm.gameData.theater) {
                queuePalette(0x100 - D.byte_d096, D.rgb11ac, 1);
            }
        } else {
            restore = i8(1);
        }
        if (restore) {
            queuePalette(0x100 - D.byte_d096, ptrAdd(D.rgb11c4, 0xc), 1);
        }
        if ((itema === 0) || (itema === 0x11)) {
            clearCoText();
        }
    }
    if ((itema !== 0) && (D.byte_d096 !== itema)) {
        hl = i8(0);
        if (itema <= 9) {
            if (D.itemTheater[itema] !== comm.gameData.theater) {
                hl = i8(1);
            }
            coShowText(D.theaterDescs[D.itemTheater[itema]]);
        } else if (itema <= 0xc) {
            hl = i8(1);
            coShowText(D.tensionDescs[itema - 10]);
        } else if (itema <= 0x10) {
            hl = i8(1);
            coShowText(D.missionDescs[itema - 13]);
        } else {
            hl = i8(1);
        }
        if (hl) {
            queuePalette(0x100 - itema, ptrAdd(D.bytes11be, 3), 1);
        }
    }
    D.byte_d096 = itema;
    if (animRunning() && (!animateStep())) {
        D.coChanged = 1;
        if (itema !== 0) {
            if (itema <= 9) {
                coShowText(D.theaterDescs[D.itemTheater[itema]]);
            } else if (itema <= 0xc) {
                coShowText(D.tensionDescs[itema - 10]);
            } else if (itema <= 0x10) {
                coShowText(D.missionDescs[itema - 13]);
            }
        }
    }
}

export function clearCoText(): void {
    if (!animRunning()) {
        drv_6a8a(4, 0xba, 0x68, 1, 0, 0x68, 0x86, 0x60);
        drv_6a8a(4, 0xba, 0x68, 0, 0, 0x68, 0x86, 0x60);
    }
}

export function coShowText(s: any = 0): void {
    if (D.coChanged === 0) {
        startAnim(4, ADDR.coAnimFrames, ADDR.coAnimScriptIn, 9);
    } else {
        drv_6a8a(4, 0xba, 0x68, 1, 0, 0x68, 0x86, 0x60);
        D.textCtx.fc = 4;
        D.textCtx.f6 = -1;
        layoutText(D.textCtx, s, 0xf, 0x78, 0x6e, 8, D.textCtx.f4 = 0);
        drv_6a8a(1, 0, 0x68, 0, 0, 0x68, 0x86, 0x61);
    }
}

export function drawTheaterName(): void {
    let name_: any = 0;
    let unused: number = 0;
    name_ = D.theaterNames[comm.gameData.theater];
    drv_6a8a(3, 0xd4, 0x79, 1, 0xd4, 0x79, 0x46, 0xb);
    D.textCtx.fc = 4;
    D.textCtx.f4 = 8;
    drawText(D.textCtx, name_, 0xd4, 0x7c);
    drv_6a8a(1, 0xd4, 0x79, 0, 0xd4, 0x79, 0x46, 0xb);
}

export function rosterDraw(): void {
    let i: number = 0;
    let y: number = 0;
    loadPicture(0xc, 4);
    drv_6a8a(1, 0, 0, 3, 0, 0, 0x140, 0xc8);
    D.textCtx.fc = 1;
    D.textCtx.f4 = 0xff;
    for (i = i16(0), y = i16(0x2c); i < 10; --D.textCtx.f4, i = i16(i + 1), y = i16(y + 10)) {
        drawRosterLine(i, y);
    }
    D.textCtx.fc = 3;
    D.textCtx.f4 = 0x1a;
    drawTextCentered(D.textCtx, D.strPressDelete, 0xa0, 0x90);
    copyStruct(ptrAdd(D.palette, (0xff - comm.gameData.pilotIdx) * 3), ptrAdd(D.rgb11c4, 3), 3);
    drv_6a8a(1, 0x1e, 0x2c, 0, 0x1e, 0x2c, 0x10e, 0x6e);
    setMouse(0xa0, (comm.gameData.pilotIdx * 10) + 0x2f);
}
