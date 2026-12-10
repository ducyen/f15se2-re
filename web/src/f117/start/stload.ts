/* Translated from stload.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { briefingSetup } from './stbrief';
import { pollMenuInput, waitMenuChoice } from './stinput';
import { randomInt } from './stmisc';
import { drawText, fadeOut, hideCursor, loadPicture, menuItemAt, queuePalette, runMenu, setMouse, showScreen } from './stscreen';
import { layoutText, orderAsc, orderDesc, restoreBoxRect, showTextBox } from './stui';
import { drv_6a8a, drv_6bb1, fillBox, getTicks, sprintf, srand, sub_826c } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function quitAnimation(): Promise<number> {
    let k: number = 0;
    let i: number = 0;
    drv_6bb1(0x1f);
    for (i = i16(0); i < 0x12; i = i16(i + 1)) {
        D.vblTicks = 0;
        if ((k = i16(D.quitSeqA[i])) !== (-1)) {
            drv_6a8a(4, 0x1e, 0x6c, 1, 0x1e, 0x6c, 0x69, 0x5c);
            drv_6a8a(3, D.quitRect[(k) * 6 + 0], D.quitRect[(k) * 6 + 1], 1, D.quitRect[(k) * 6 + 2], D.quitRect[(k) * 6 + 3], D.quitRect[(k) * 6 + 4], D.quitRect[(k) * 6 + 5]);
            drv_6a8a(1, 0x1e, 0x6c, 0, 0x1e, 0x6c, 0x69, 0x5c);
        }
        if ((k = i16(D.quitSeqB[i])) !== (-1)) {
            drv_6a8a(3, D.quitRect[(k + 13) * 6 + 0], D.quitRect[(k + 13) * 6 + 1], 0, D.quitRect[(k + 13) * 6 + 2], D.quitRect[(k + 13) * 6 + 3], D.quitRect[(k + 13) * 6 + 4], D.quitRect[(k + 13) * 6 + 5]);
        }
        if ((await pollMenuInput(8 - D.vblTicks))) {
            return i16(0);
        }
    }
    drv_6a8a(4, 0x1e, 0x6c, 0, 0x1e, 0x6c, 0x69, 0x5c);
    (await pollMenuInput(0x78));
    (await fadeOut(1));
    return 0; // falls off the end (AX unspecified in C)
}

export function quizDraw(): void {
    let n: number = 0;
    let pic: number = 0;
    let i: number = 0;
    let y: number = 0;
    let x: number = 0;
    let b: number = 0;
    let a: number = 0;
    let unusedl = new Int8Array(16);
    srand(getTicks());
    D.quizAnswer = randomInt(20);
    pic = i16(D.quizAnswer >> 2);
    x = i16((D.quizAnswer & 1) * 0xa0);
    y = i16(((D.quizAnswer & 2) >> 1) * 0x4f);
    drv_6a8a(0, 0, 0, 1, 0, 0, 0x140, 0xc8);
    loadPicture(pic + 0x19, 4);
    drv_6a8a(4, x, y, 1, 0x92, 0x30, 0x96, 0x4f);
    drv_6a8a(2, 0xf1, 0xb4, 1, 0x92, 0x7a, 0x13, 5);
    do {
        a = i16(randomInt(20));
    } while (D.quizAnswer === a);
    do {
        b = i16(randomInt(20));
    } while ((D.quizAnswer === b) || (a === b));
    D.textCtx.fc = 1;
    D.textCtx.f4 = 0xff;
    x = i16(0x1f);
    y = i16(0x8e);
    for (n = i16(i = i16(0)); i < 18; --D.textCtx.f4, i = i16(i + 1), n = i16(n + 1)) {
        if ((a === n) || (b === n)) {
            n = i16(n + 1);
        }
        D.quizOrder[i] = n;
        drawText(D.textCtx, D.quizWords[n], x, y);
        if ((i % 6) === 5) {
            x = i16(x + 0x5f);
            y = i16(0x8e);
        } else {
            y = i16(y + 9);
        }
    }
    drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
}

export async function securityCheck(): Promise<void> {
    let cd: number = 0;
    let msg: any = 0;
    comm.commData.field22 = 0;
    (await showScreen(0, quizDraw));
    while ((cd = i16((await runMenu(D.quizMenu)))) === 0x63) {
    }
    if (D.quizOrder[cd - 1] === D.quizAnswer) {
        comm.commData.field22 = 1;
        msg = D.strCorrect;
    } else {
        comm.commData.field22 = 0;
        msg = D.strIncorrect;
    }
    hideCursor();
    showTextBox(msg, 0xa0, 0x5a, 4, 1, 0xa0);
    (await waitMenuChoice(0xf0));
    restoreBoxRect();
}

export function quizHover(): void {
    let item: number = 0;
    item = u8(menuItemAt(D.quizMenu.items, D.quizMenu.count));
    if ((item !== 0) && (item !== D.byte_d096)) {
        queuePalette(0x100 - item, ptrAdd(D.rgb11c4, 3), 1);
    }
    if ((D.byte_d096 !== 0) && (D.byte_d096 !== item)) {
        queuePalette(0x100 - D.byte_d096, ptrAdd(D.rgb11c4, 0x12), 1);
    }
    D.byte_d096 = item;
}

export function loadoutDraw(): void {
    let id: number = 0;
    let buf = new Int8Array(20);
    D.weaponUnavail[0] = D.weaponUnavail[1] = comm.gameData.field42;
    for (id = i16(0); id < 4; id = i16(id + 1)) {
        if ((D.flag_d2a2 === 0) || ((u16((2 - comm.gameData.field42) * 2)) <= u16(id))) {
            comm.commData.weaponType[id] = 0x13;
        }
    }
    for (id = i16(0); id < 16; id = i16(id + 1)) {
        if (D.weaponUnavail[id] !== 0) {
            copyStruct(ptrAdd(D.palette, (0xff - id) * 3), ptrAdd(D.rgb11c4, 6), 3);
            orderDesc(addrOf(D.loadoutMenu.items[id], 'x1'));
        } else {
            orderAsc(addrOf(D.loadoutMenu.items[id], 'x1'));
        }
    }
    D.byte_d096 = 0;
    loadPicture(0xf, 2);
    loadPicture(0xd, 3);
    loadPicture(0xe, 4);
    for (id = i16(0); (u16((2 - comm.gameData.field42) * 2)) > u16(id); id = i16(id + 1)) {
        drawWeaponSlot(id, comm.commData.weaponType[id]);
    }
    if (D.flag_d2a2 === 0) {
        comm.commData.flightTime = 0;
    }
    D.textCtx.f4 = 0xf;
    D.textCtx.fc = 3;
    sprintf(buf, D.fmtLbs, comm.commData.flightTime);
    drawText(D.textCtx, buf, 0x76, 0x39);
    drv_6a8a(1, 0x76, 0x39, 0, 0x76, 0x39, 0x2c, 5);
    drawWeight();
    setMouse(0x10f, 0x94);
}

export async function loadoutScreen(): Promise<number> {
    let slota: number = 0;
    let c: number = 0;
    slota = i8(0);
    c = i16(0);
    (await showScreen(1, loadoutDraw));
    for (; ; ) {
        switch (c = i16((await runMenu(D.loadoutMenu)))) {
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
        case 11:
        case 12:
        case 13:
        case 14:
        case 15:
        case 16:
        case 17:
        case 18:
            if (comm.commData.weaponType[slota] === 0x12) {
                hideCursor();
                drv_6bb1(0x22);
                loadPicture(0xb, 2);
                showTextBox(D.strNeedSpecial, 0xa0, 0x64, 4, 1, 0x78);
                (await waitMenuChoice(0xd2));
                restoreBoxRect();
                loadPicture(0xf, 2);
            } else {
                drv_6bb1(0x1e);
                comm.commData.weaponType[slota] = c - 1;
                comm.commData.weaponCount[slota] = D.weaponLoadouts[c - 1];
                drawWeaponSlot(slota, c - 1);
                drawWeight();
                c = i16(slota + 0x14);
                if (c > 0x16) {
                    c = i16(0x13);
                }
            }
            break;
        case 0x13:
        case 0x14:
        case 0x15:
        case 0x16:
            drv_6bb1(0x1d);
            if ((comm.gameData.field42 !== 0) && (c > 0x14)) {
                break;
            }
            if ((c - slota) === 0x13) {
                break;
            }
            queuePalette(0x100 - c, ptrAdd(D.bytes11be, 3), 1);
            queuePalette(0xed - slota, D.rgb11ac, 1);
            slota = i8(c - 0x13);
            break;
        case 0x17:
            hideCursor();
            loadPicture(0xb, 2);
            return i16(5);
        case 0x18:
        case 0x63:
            hideCursor();
            loadPicture(0xb, 2);
            return i16(0);
        }
    }
}

export function loadoutHover(): void {
    let item: number = 0;
    item = u8(menuItemAt(D.loadoutMenu.items, D.loadoutMenu.count));
    if (item !== 0) {
        if ((item <= 0x12) && (item !== D.byte_d096)) {
            queuePalette(0x100 - item, D.bytes11be, 1);
            drawWeaponInfo(item);
        } else if ((item >= 0x17) && (item !== D.byte_d096)) {
            queuePalette(0x100 - item, D.bytes11be, 1);
        }
    }
    if ((D.byte_d096 !== 0) && (item !== D.byte_d096)) {
        if (D.byte_d096 <= 0x12) {
            queuePalette(0x100 - D.byte_d096, D.rgb11c4, 1);
            if (item === 0) {
                drawWeaponInfo(0x14);
            }
        } else if (D.byte_d096 >= 0x17) {
            queuePalette(0x100 - D.byte_d096, D.rgb11c4, 1);
        }
    }
    D.byte_d096 = item;
}

export function drawWeaponInfo(w: number = 0): number {
    w = i16(w);
    let pagea: number = 0;
    let n: number = 0;
    let sy: number = 0;
    let sx: number = 0;
    let unused: number = 0;
    if (w === 0x14) {
        D.textCtx.f4 = 3;
        fillBox(D.textCtx, 9, 0x88, 0xdd, 0xc1);
        D.fillRect.f4 = 3;
        fillBox(D.fillRect, 9, 0x88, 0xdd, 0xc1);
        return i16(0);
    }
    if (w === 0) {
        w = i16(0x14);
    }
    n = u16(w = i16(w - 1));
    D.textCtx.f4 = 3;
    fillBox(D.textCtx, 9, 0xaa, 0xdd, 0xc1);
    pagea = i16(3);
    if (n > 9) {
        pagea = i16(4);
        n = u16(n - 10);
    }
    drv_6a8a(pagea, D.weaponPicX[n], D.weaponPicY[n], 1, 0x3f, 0x88, 0xa0, 0x28);
    if (pagea === 3) {
        sx = i16(0xcc);
    } else {
        sx = i16(0x106);
    }
    drv_6a8a(2, sx, sy = i16((n * 12) + 0x50), 1, 9, 0x88, 0x3a, 6);
    drv_6a8a(2, sx, sy + 6, 1, 9, 0x90, 0x3a, 6);
    D.textCtx.f0 = 1;
    D.textCtx.fc = 4;
    D.textCtx.f4 = 0xf;
    layoutText(D.textCtx, D.weaponDescs[w], 9, 0xaa, 0xd5, D.textCtx.f6 = 8, 0);
    drv_6a8a(1, 9, 0x88, 0, 9, 0x88, 0xd5, 0x3a);
    return 0; // falls off the end (AX unspecified in C)
}

export function drawWeaponSlot(slot: number = 0, weapon: number = 0): void {
    slot = u16(slot);
    weapon = u16(weapon);
    let unused1: number = 0;
    let unused2: number = 0;
    let x: number = 0;
    let y: number = 0;
    x = i16(D.slotX[(comm.gameData.field42) * 4 + slot]);
    y = i16(D.slotY[(comm.gameData.field42) * 4 + slot]);
    drv_6a8a(2, ((slot & 1) * 0x37) + 0xd2, (slot & (~1)) * 0x12, 1, x, y, 0x37, 0x24);
    drv_6a8a(2, (idiv(weapon, 6)) * 0x33, (weapon % 6) << 5, 1, x + 2, y + 2, 0x33, 0x20);
    drv_6a8a(1, x, y, 0, x, y, 0x37, 0x24);
}

export function drawWeight(): void {
    let weighte: number = 0;
    let id: number = 0;
    let buf = new Int8Array(20);
    D.textCtx.f4 = 0x42;
    fillBox(D.textCtx, 0x76, 0x4d, 0xa1, 0x51);
    if (D.flag_d2a2 !== 0) {
        weighte = i16(10000);
    } else {
        weighte = i16(0);
    }
    for (id = u16(0); id < 4; id = u16(id + 1)) {
        if (comm.commData.weaponType[id] === 0x11) {
            weighte = i16(weighte + 0x76c);
        }
    }
    D.textCtx.f4 = 0xf;
    D.textCtx.fc = 3;
    sprintf(buf, D.fmtLbs2, weighte);
    drawText(D.textCtx, buf, 0x76, 0x4d);
    drv_6a8a(1, 0x76, 0x4d, 0, 0x76, 0x4d, 0x2c, 5);
}

export async function sub_0f4e(): Promise<void> {
    D.byte_d096 = 0;
    D.rangeMax = 0;
    D.mapView = D.shownView = 1;
    (await fadeOut(1));
    loadPicture(2, 3);
    loadPicture(comm.gameData.theater + 0x10, 4);
    sub_826c(2);
    (await briefingSetup());
    setMouse(0x110, 0x77);
}
