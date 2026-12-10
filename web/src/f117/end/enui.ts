/* Translated from enui.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Menu, MenuItem, PalChange, TextCtx } from './endata.generated';
import { comm } from './comm';
import { callNear } from './encode';
import { biosTicks } from '../start/stext';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { MK_FP } from '../../c/cstd';
import { exitProgram, quitPrompt } from './enmain';
import { FP_OFF, FP_SEG, abs, dos_alloc, dos_close, dos_free, dos_open, dos_printstring, dos_read, drv_69d1, drv_6a26, drv_6a8a, drv_6aa3, drv_6b7a, drv_6b7f, drv_6b89, drv_6bb1, memcpy, mouseButton, pointDistance, pollMouse, restoreTimer, setPalette, sub_816f, sub_845a, sub_85a7, sub_8ca8, waitFrame } from './enext';
void D; void ADDR; void mem; void comm; void at;

export function paletteWait(pal: any = 0): void {
    // the original sets the palette until the BIOS tick count (0:46C) has moved 4 on;
    // here that count moves only between frames (waitFrame), so: once, and the 4 ticks
    setPalette(pal);
    ++D.byte_b304;
    biosTicks(4);
}

export function drawText(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    at(TextCtx, ctx).x = x;
    at(TextCtx, ctx).y = y;
    drv_69d1(ctx, s);
}

export function drawTextCentered(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    at(TextCtx, ctx).x = x - (textWidth(ctx, s) >> 1);
    at(TextCtx, ctx).y = y;
    drv_69d1(ctx, s);
}

export function checkBreak(): void {
    if (D.cbreakHit) {
        exitProgram(0);
    }
}

export async function waitFrames(n: number = 0): Promise<void> {
    n = i16(n);
    while (n !== 0) {
        (await waitFrame());
        n = i16(n - 1);
    }
}

export function fadeIn(speed: number = 0): void {
    speed = i16(speed);
    fadePalette(D.palette, 0, 0x100, speed);
}

export function fadeOut(speed: number = 0): void {
    speed = i16(speed);
    fadePalette(D.palette, 0x100, 0, speed);
}

export function fadePalette(pal: any = 0, from: number = 0, to: number = 0, speed: number = 0): void {
    from = i16(from);
    to = i16(to);
    speed = i16(speed);
    let out = new Uint8Array(768);
    let level: number = 0;
    let i: number = 0;
    let step: number = 0;
    let v: number = 0;
    let count: number = 0;
    if (D.timerHooked) {
        while (drv_6bb1(2) !== 0) {
        }
        restoreTimer();
    }
    count = i16(0);
    if (speed !== 0) {
        level = i32(from);
    } else {
        level = i32(to);
    }
    for (; ; ) {
        for (i = i16(0); i < 0x300; i = i16(i + 1)) {
            v = i32(i8(peek_u8(pal, i)));
            out[i] = u8(((v * level) * level) >> 16);
        }
        if (D.byte_b304 !== 0) {
            setPalette(out);
        } else {
            paletteWait(out);
        }
        if (level === to) {
            break;
        }
        if (count === 0) {
            count = i16((i8(D.byte_b304)) * speed);
            step = i16(idiv(to - from, (count !== 0 ? count : 0xff)));
        }
        if ((count = i16(count - 1)) > 0) {
            level = i32(level + step);
        } else {
            level = i32(to);
        }
    }
    sub_8ca8();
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

export function readPicture(name_: any = 0, buf: any = 0): number {
    let fd: number = 0;
    let r: number = 0;
    r = i16(sub_816f(fd = i16(dos_open(name_, 0)), -1, buf));
    dos_close(fd);
    return i16(r);
}

export function readFile(name_: any = 0, buf: any = 0): number {
    let fc: number = 0;
    let count: number = 0;
    fc = i16(dos_open(name_, 0));
    count = i16(dos_read(fc, -1, buf));
    dos_close(fc);
    return i16(count);
}

export function drawImage(ctx: any = 0, x: number = 0, y: number = 0, seg: number = 0): void {
    x = i16(x);
    y = i16(y);
    seg = u16(seg);
    let p: any = 0;
    p = MK_FP(seg, 0);
    drv_6a26(ctx, x, y, peek_i16(p, (0) * 2), peek_i16(p, (1) * 2), p);
}

export function drawTextShadow(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    let tmp: any = localStruct(TextCtx, 22);
    if (at(TextCtx, ctx).f6 !== (-1)) {
        copyStruct(tmp, ctx, 22);
        tmp.f4 = tmp.f6;
        drawTextCentered(tmp, s, x + 1, y);
        drawTextCentered(tmp, s, x, y + 1);
        drawTextCentered(tmp, s, x + 1, y + 1);
    }
    drawTextCentered(ctx, s, x, y);
}

export function drawTextShadow2(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    let tmp: any = localStruct(TextCtx, 22);
    if (at(TextCtx, ctx).f6 !== (-1)) {
        copyStruct(tmp, ctx, 22);
        tmp.f4 = tmp.f6;
        drawText(tmp, s, x + 1, y);
        drawText(tmp, s, x, y + 1);
        drawText(tmp, s, x + 1, y + 1);
    }
    drawText(ctx, s, x, y);
}

export function textWidth(ctx: any = 0, s: any = 0): number {
    let unusedc: number = 0;
    let font: number = 0;
    let w: number = 0;
    font = i16(at(TextCtx, ctx).fc);
    w = i16(0);
    while (peek_i8(s, 0)) {
        w = i16(w + drv_6aa3(u8(peek_i8(((__t: any) => (s = ptrAdd(__t, +1), __t))(s), 0)), font));
    }
    return i16(w);
}

export function layoutText(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0, width: number = 0, lineH: number = 0, center: number = 0): number {
    x = i16(x);
    y = i16(y);
    width = u16(width);
    lineH = i16(lineH);
    center = i16(center);
    let qm: any = 0;
    let bufa = new Int8Array(256);
    let n: number = 0;
    let unusedi: number = 0;
    let doneg: number = 0;
    let pm: any = 0;
    let maxW: number = 0;
    let w: number = 0;
    let lineStarta: any = 0;
    let font: number = 0;
    maxW = u16(0);
    pm = lineStarta = s;
    font = i16(at(TextCtx, ctx).fc);
    at(TextCtx, ctx).y = y;
    doneg = i8(0);
    do {
        w = u16(n = i16(0));
        while (w <= width) {
            if (((peek_i8(pm, 0)) === 0) || ((peek_i8(pm, 0)) === 10)) {
                break; // out
            }
            qm = ((__t: any) => (pm = ptrAdd(__t, +1), __t))(pm);
            w = u16(w + drv_6aa3(u8(peek_i8(qm, 0)), font));
            n = i16(n + 1);
        }
        let back = w > width; // goto back: into the loop body
        for (;;) {
            if (!back) {
                if ((peek_i8(pm, 0)) === 32) break;
                if (((((peek_i8(pm, 0)) === 0) || ((peek_i8(pm, 0)) === 10)) || ((peek_i8(pm, 0)) === 45)) || (ptrDiff(pm, s) <= 0)) break; // out2
            }
            back = false;
            pm = ptrAdd(pm, -1);
            n = i16(n - 1);
        }
        if ((peek_i8(pm, 0)) === 45) {
            n = i16(n + 1);
        }
        if ((peek_i8(pm, 0)) === 0) {
            doneg = i8(1);
        }
        if (n !== 0) {
            memcpy(bufa, lineStarta, n);
            bufa[n] = 0;
            w = u16(textWidth(ctx, bufa));
            if (w > maxW) {
                maxW = u16(w);
            }
            if (at(TextCtx, ctx).f0 !== (-1)) {
                at(TextCtx, ctx).x = (center === 0 ? x : (idiv(width - w, 2)) + x);
                drawTextShadow2(ctx, bufa, at(TextCtx, ctx).x, at(TextCtx, ctx).y);
            }
            at(TextCtx, ctx).y = at(TextCtx, ctx).y + lineH;
        } else if ((peek_i8(pm, 0)) === 10) {
            at(TextCtx, ctx).y = at(TextCtx, ctx).y + lineH;
        }
        pm = ptrAdd(pm, +1);
        lineStarta = pm;
    } while (!doneg);
    return i16(maxW);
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

export async function menuInput(menu: any = 0): Promise<number> {
    let bestDistm: number = 0;
    let result: number = 0;
    let dh: number = 0;
    let ic: number = 0;
    const keyc__ = new Int16Array(1);
    let cy: number = 0;
    let cx: number = 0;
    let b2f: number = 0;
    let b1g: number = 0;
    let ok: number = 0;
    let bestYa: number = 0;
    let oldY: number = 0;
    let bestXa: number = 0;
    let itemh: any = 0;
    let oldX: number = 0;
    b1g = i16(b2f = i16(0));
    if (comm.commData.inputFlags & 1) {
        b1g = i16(drv_6b89(0));
        b2f = i16(drv_6b89(1));
    }
    if (comm.commData.inputFlags & 2) {
        pollMouse();
        oldX = i16(D.mouseX);
        oldY = i16(D.mouseY);
        b1g = i16(b1g | mouseButton(0));
        b2f = i16(b2f | mouseButton(1));
    }
    keyc__[0] = i16(0);
    if (drv_6b7a() === 0) {
        keyc__[0] = i16(drv_6b7f());
    } else if (b1g) {
        keyc__[0] = i16(0xd);
    } else if (b2f) {
        keyc__[0] = i16(0x1b);
    }
    switch (keyc__[0]) {
    case 0:
        if (comm.commData.inputFlags & 1) {
            D.mouseX = D.mouseX + (idiv((D.joyX) - 0x80, 0x1e));
            D.mouseY = D.mouseY + (idiv((D.joyY) - 0x80, 0x1e));
        }
        break;
    case 0x1000:
        (await quitPrompt(0));
        break;
    case 0x4800:
    case 0x4b00:
    case 0x4d00:
    case 0x5000:
        bestDistm = i16(1000);
        itemh = at(Menu, menu).items;
        bestXa = i16(-1);
        for (ic = i16(0); ic < at(Menu, menu).count; ic = i16(ic + 1), itemh = ptrAdd(itemh, +8)) {
            cx = i16((at(MenuItem, itemh).x2 + at(MenuItem, itemh).x1) >> 1);
            cy = i16((at(MenuItem, itemh).y2 + at(MenuItem, itemh).y1) >> 1);
            ok = i8(0);
            switch (keyc__[0]) {
            case 0x4800:
                if ((D.mouseY > cy) && (abs(D.mouseY - cy) >= abs(D.mouseX - cx))) {
                    ok = i8(1);
                }
                break;
            case 0x4b00:
                if ((D.mouseX > cx) && (abs(D.mouseY - cy) <= abs(D.mouseX - cx))) {
                    ok = i8(1);
                }
                break;
            case 0x4d00:
                if ((D.mouseX < cx) && (abs(D.mouseY - cy) <= abs(D.mouseX - cx))) {
                    ok = i8(1);
                }
                break;
            case 0x5000:
                if ((D.mouseY < cy) && (abs(D.mouseY - cy) >= abs(D.mouseX - cx))) {
                    ok = i8(1);
                }
                break;
            }
            if (ok) {
                dh = i16(pointDistance(D.mouseX, D.mouseY, cx, cy));
                if (dh < bestDistm) {
                    bestDistm = i16(dh);
                    bestXa = i16(cx);
                    bestYa = i16(cy);
                }
            }
        }
        if (bestXa !== (-1)) {
            D.mouseX = bestXa;
            D.mouseY = bestYa;
        }
        break;
    }
    if (D.mouseX < D.textCtx.minX) {
        D.mouseX = D.textCtx.minX;
    } else if (D.mouseX > D.textCtx.maxX) {
        D.mouseX = D.textCtx.maxX;
    }
    if (D.mouseY < D.textCtx.minY) {
        D.mouseY = D.textCtx.minY;
    } else if (D.mouseY > D.textCtx.maxY) {
        D.mouseY = D.textCtx.maxY;
    }
    if (comm.commData.inputFlags & 2) {
        if ((oldX !== D.mouseX) || (oldY !== D.mouseY)) {
            sub_85a7();
        }
    }
    drv_6a8a(1, D.cursorOldX, D.cursorOldY, 0, D.cursorOldX, D.cursorOldY, D.cursorW, D.cursorH);
    drawImage(D.fillRect, D.mouseX, D.mouseY, D.cursorSeg);
    D.cursorOldX = D.mouseX;
    D.cursorOldY = D.mouseY;
    checkBreak();
    result = i16(0);
    if (keyc__[0] === 0x5300) {
        result = i16(0x62);
    } else {
        poke_u8(keyc__, 1, 0);
        if (keyc__[0] === 8) {
            result = i16(0x62);
        } else if ((keyc__[0] === 0xd) && (D.lastKey !== 0xd)) {
            result = i16(1);
        } else if ((keyc__[0] === 0x1b) && (D.lastKey !== 0x1b)) {
            result = i16(2);
        }
    }
    D.lastKey = keyc__[0];
    if (result === 0) {
        result = i16(keyc__[0]);
    }
    return i16(result);
}

export async function pollMenuInput(timeout: number = 0): Promise<number> {
    timeout = i16(timeout);
    const key__ = new Int16Array(1);
    let u: number = 0;
    let resulta: number = 0;
    while (timeout !== 0) {
        (await waitFrame());
        if (timeout !== (-1)) {
            timeout = i16(timeout - 1);
        }
        resulta = u8(0);
        if (comm.commData.inputFlags & 1) {
            if (drv_6b89(0) || drv_6b89(1)) {
                resulta = u8(1);
            }
        }
        if (comm.commData.inputFlags & 2) {
            pollMouse();
            if (mouseButton(0) || mouseButton(1)) {
                resulta = u8(1);
            }
        }
        if (!resulta) {
            break;
        }
    }
    resulta = u8(0);
    let atReadKey = true; // the original jumps into the loop at readKey
    do {
        if (!atReadKey) {
        if (resulta) {
            break;
        }
        (await waitFrame());
        if (timeout !== (-1)) {
            timeout = i16(timeout - 1);
        }
        if (comm.commData.inputFlags & 1) {
            if (drv_6b89(0)) {
                resulta = u8(1);
            }
            if (drv_6b89(1)) {
                resulta = u8(2);
            }
        }
        if (comm.commData.inputFlags & 2) {
            pollMouse();
            if (mouseButton(0)) {
                resulta = u8(1);
            }
            if (mouseButton(1)) {
                resulta = u8(2);
            }
        }
        }
        atReadKey = false;
        if (drv_6b7a() === 0) {
            key__[0] = i16(drv_6b7f());
            if (key__[0] === 0x1000) {
                (await quitPrompt(1));
            }
            poke_u8(key__, 1, 0);
            if (key__[0] === 0xd) {
                resulta = u8(1);
            }
            if (key__[0] === 0x1b) {
                resulta = u8(2);
            }
            if (key__[0] === 0x20) {
                resulta = u8(3);
            }
        }
    } while (timeout !== 0);
    switch (resulta) {
    case 1:
        drv_6bb1(0x1a);
        break;
    case 2:
        drv_6bb1(0x23);
        break;
    case 3:
        drv_6bb1(0x1a);
        return i16(1);
    }
    return i16(0);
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

export function setMouse(x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    D.mouseX = x;
    D.mouseY = y;
    if (comm.commData.inputFlags & 2) {
        sub_85a7();
    }
}

export function initCursor(seg: number = 0): void {
    seg = u16(seg);
    let p: any = 0;
    p = MK_FP(seg, 0);
    D.cursorSeg = seg;
    D.cursorW = peek_u8(p, 0);
    D.cursorH = peek_u8(p, 2);
    D.byte_e094 = D.byte_e095 = 2;
    D.mouseX = D.cursorOldX = D.mouseY = D.cursorOldY = 0;
}

export function allocBuffer(size: number = 0): number {
    size = i16(size);
    let segment: number = 0;
    if ((segment = u16(dos_alloc(size))) < 0x10) {
        dos_printstring(D.strAllocError);
        exitProgram(0);
    }
    return u16(segment);
}

export function freeBuffer(segment: number = 0): void {
    segment = u16(segment);
    if (dos_free(segment) !== 0) {
        dos_printstring(D.strDeallocError);
        exitProgram(0);
    }
}
