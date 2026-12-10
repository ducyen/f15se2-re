/* Translated from stscreen.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Menu, MenuItem, MsgBox, PalChange, TextCtx } from './stdata.generated';
import { callNear } from "./stcode";
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { fadePalette, readPicture } from './stinit';
import { quitAnimation } from './stload';
import { drawQuitScreen } from './stpilot';
import { drawButton, drawFrame, layoutText, menuInput } from './stui';
import { decodePicture, drv_69d1, drv_6a8a, drv_6b11, drv_6b16, drv_6bb1, fillBox, sprintf, sub_826c, sub_845a, sub_85a7, waitFrame } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function quitMenu(): Promise<number> {
    if ((D.worldObjects[D.targets[0].baseIdx].targetFlags & 0x200) === 0) {
        (await showScreen(4, drawQuitScreen));
    } else {
        (await showScreen(0x20, 0));
    }
    if (D.flag_d2a2 === 0) {
        (await showMessage(D.msgNoMission, 0xa5, 0x9e));
        return i16(0);
    }
    switch ((await showMessage(D.msgQuit, 0xa1, 0xa4))) {
    case 1:
        copyStruct(D.drvArea67e0, D.bytes11be, 3);
        hideCursor();
        (await waitFrames(0x14));
        if ((D.worldObjects[D.targets[0].baseIdx].targetFlags & 0x200) === 0) {
            (await quitAnimation());
        }
        drv_6b11();
        fillBox(D.fillRect, 0, D.fillRect.f4 = 0, 0x13f, 0xc8);
        return i16(1);
    case 2:
    case 0x63:
        hideCursor();
        return i16(0);
    }
    return 0; // falls off the end (AX unspecified in C)
}

export async function waitFrames(n: number = 0): Promise<void> {
    n = i16(n);
    while (n !== 0) {
        (await waitFrame());
        n = i16(n - 1);
    }
}

export async function fadeIn(speed: number = 0): Promise<void> {
    speed = i16(speed);
    (await fadePalette(D.palette, 0, 0x100, speed));
}

export async function fadeOut(speed: number = 0): Promise<void> {
    speed = i16(speed);
    (await fadePalette(D.palette, 0x100, 0, speed));
}

export function loadPicture(pic: number = 0, page: number = 0): void {
    pic = i16(pic);
    page = i16(page);
    let u: number = 0;
    let name_ = new Int8Array(16);
    sprintf(name_, D.picNameFormat, D.picNames[pic]);
    readPicture(name_, D.terrainCands);
    decodePicture(D.worldBufSeg, D.pageSegs[page]);
}

export async function showScreen(pic: number = 0, draw: any = 0): Promise<void> {
    pic = i16(pic);
    (await fadeOut(1));
    loadPicture(pic, 1);
    sub_826c(pic);
    drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
    if (draw) {
        (await callNear(draw));
    }
    (await fadeIn(1));
    drv_6b16();
}

export async function runMenu(menu: any = 0): Promise<number> {
    let keyf: number = 0;
    let result: number = 0;
    result = i16(0);
    do {
        if (comm.commData.inputFlags & 1) {
            sub_845a();
        }
        (await waitFrame());
        if (at(Menu, menu).draw) {
            (await callNear(at(Menu, menu).draw));
        }
        keyf = i8((await menuInput(menu)));
        if (keyf !== 0) {
            if (keyf === 1) {
                if ((result = i16(menuItemAt(at(Menu, menu).items, at(Menu, menu).count))) !== 0) {
                    drv_6bb1(0x1a);
                } else {
                    drv_6bb1(0x22);
                }
            } else if (keyf === 2) {
                result = i16(0x63);
                drv_6bb1(0x23);
            } else if (keyf === at(Menu, menu).key) {
                result = i16(keyf + 0x100);
            }
        }
    } while (result === 0);
    return i16(result);
}

export function menuItemAt(items: any = 0, count: number = 0): number {
    count = i16(count);
    let i: number = 0;
    for (i = i16(0); i < count; i = i16(i + 1), items = ptrAdd(items, +8)) {
        if ((((at(MenuItem, items).x1 <= u16(D.mouseX)) && (at(MenuItem, items).x2 >= u16(D.mouseX))) && (at(MenuItem, items).y1 <= u16(D.mouseY))) && (at(MenuItem, items).y2 >= u16(D.mouseY))) {
            break;
        }
    }
    if (i < count) {
        return i16(i + 1);
    } else {
        return i16(0);
    }
}

export function hideCursor(): void {
    drv_6a8a(1, D.cursorOldX, D.cursorOldY, 0, D.cursorOldX, D.cursorOldY, D.cursorW, D.cursorH);
}

export function restoreBox(box: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    drv_6a8a(2, 0, at(MsgBox, box).height + 4, 1, x, y, at(MsgBox, box).width, at(MsgBox, box).height);
    drv_6a8a(2, 0, at(MsgBox, box).height + 4, 0, x, y, at(MsgBox, box).width, at(MsgBox, box).height);
}

export function drawBox(box: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    let b2x: number = 0;
    let b1x: number = 0;
    let tw: number = 0;
    let ctxa: any = localStruct(TextCtx, 22);
    D.boxText.fc = 4;
    copyStruct(ctxa, D.boxText, 22);
    ctxa.f0 = -1;
    at(MsgBox, box).width = layoutText(ctxa, at(MsgBox, box).text, 0, 0, at(MsgBox, box).width - 12, 8, 0) + 12;
    at(MsgBox, box).height = ctxa.y + 0x1a;
    drawFrame(D.boxText, 0, 4, at(MsgBox, box).width, at(MsgBox, box).height);
    D.boxText.f4 = 0xf;
    D.boxText.f6 = 8;
    layoutText(D.boxText, at(MsgBox, box).text, 6, 8, at(MsgBox, box).width - 12, 8, 1);
    if (at(MsgBox, box).btn2) {
        b1x = i16((idiv(at(MsgBox, box).width - 4, 3)) + 2);
        b2x = i16((idiv((at(MsgBox, box).width - 4) * 2, 3)) + 2);
    } else {
        b1x = i16((idiv(at(MsgBox, box).width - 4, 2)) + 2);
    }
    tw = i16(drawButton(at(MsgBox, box).btn1, b1x, ctxa.y + 10, 0xe8));
    at(MsgBox, box).menu.items[0].x1 = (x - (tw >> 1)) + b1x;
    at(MsgBox, box).menu.items[0].x2 = ((tw >> 1) + x) + b1x;
    at(MsgBox, box).menu.items[0].y1 = (y + ctxa.y) + 6;
    at(MsgBox, box).menu.items[0].y2 = (y + ctxa.y) + 0x16;
    if (at(MsgBox, box).btn2) {
        tw = i16(drawButton(at(MsgBox, box).btn2, b2x, ctxa.y + 10, 0xe7));
        at(MsgBox, box).menu.items[1].x1 = (x - (tw >> 1)) + b2x;
        at(MsgBox, box).menu.items[1].x2 = ((tw >> 1) + x) + b2x;
        at(MsgBox, box).menu.items[1].y1 = (y + ctxa.y) + 6;
        at(MsgBox, box).menu.items[1].y2 = (y + ctxa.y) + 0x16;
    }
    drv_6a8a(1, x, y, 2, 0, at(MsgBox, box).height + 4, at(MsgBox, box).width, at(MsgBox, box).height);
    drv_6a8a(2, 0, 4, 1, x, y, at(MsgBox, box).width, at(MsgBox, box).height);
    drv_6a8a(2, 0, 4, 0, x, y, at(MsgBox, box).width, at(MsgBox, box).height);
}

export function queuePalette(index: number = 0, rgb: any = 0, count: number = 0): void {
    index = i16(index);
    count = i16(count);
    let p: any = 0;
    p = D.palQueue[D.palQueueLen];
    at(PalChange, p).index = index;
    at(PalChange, p).rgb = typeof rgb === 'number' ? rgb : ptrAdd(rgb, 0); // a view (D.bytes11be) as its near offset, not NaN = 0
    at(PalChange, p).count = count;
    ++D.palQueueLen;
}

export function drawText(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    at(TextCtx, ctx).x = x;
    at(TextCtx, ctx).y = y;
    drv_69d1(ctx, s);
}

export async function showMessage(box: any = 0, x: number = 0, y: number = 0): Promise<number> {
    x = i16(x);
    y = i16(y);
    let u1i: number = 0;
    let u2h: number = 0;
    let result: number = 0;
    let my: number = 0;
    let mx: number = 0;
    let saved: number = 0;
    saved = i16(D.byte_d096);
    mx = i16(D.mouseX);
    my = i16(D.mouseY);
    copyStruct(ptrAdd(D.palette, 0xe8 * 3), D.rgb11c4, 3);
    copyStruct(ptrAdd(D.palette, 0xe7 * 3), ptrAdd(D.palette, 0xe8 * 3), 3);
    queuePalette(0xe7, ptrAdd(D.palette, 0xe7 * 3), 2);
    (await waitFrame());
    drawBox(box, x, y);
    copyStruct(D.msgMenu, at(MsgBox, box).menu, 132);
    setMouse(D.msgMenu.items[0].x2 - 3, D.msgMenu.items[0].y2 - 3);
    do {
        result = i16((await runMenu(D.msgMenu)));
    } while (result === 0x63);
    (await waitFrames(6));
    restoreBox(box, x, y);
    D.byte_d096 = saved;
    setMouse(mx, my);
    return i16(result);
}

export function setMouse(x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    D.mouseX = x;
    D.mouseY = y;
    if (comm.commData.inputFlags & 2) {
        sub_85a7();
    }
}
