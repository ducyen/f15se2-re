/* Translated from stui.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, AnimFrame, Menu, MenuItem, Target, TextCtx, WorldObject } from './stdata.generated';
import { MK_FP } from '../../c/cstd';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { quitPrompt } from './stinit';
import { waitMenuChoice } from './stinput';
import { exitProgram } from './stmisc';
import { drawText, menuItemAt, queuePalette } from './stscreen';
import { FP_OFF, FP_SEG, abs, dos_close, dos_open, dos_read, drawLine, drv_69d1, drv_6a26, drv_6a8a, drv_6aa3, drv_6b7a, drv_6b7f, drv_6b89, drv_6bb1, fillBox, memcpy, mouseButton, pointDistance, pollMouse, setPalette, sprintf, strcat, strcpy, strlen, sub_85a7, sub_8c15, sub_8c7c, waitFrame, biosTicks } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function animRunning(): number {
    return i16(D.animLeft);
}

export function drawTextCentered(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    at(TextCtx, ctx).x = x - (textWidth(ctx, s) >> 1);
    at(TextCtx, ctx).y = y;
    drv_69d1(ctx, s);
}

export function sinScale(angle: number = 0, r: number = 0): number {
    angle = i16(angle);
    r = i16(r);
    return i16(sub_8c15(sub_8c7c(angle), r));
}

export function cosScale(angle: number = 0, r: number = 0): number {
    angle = i16(angle);
    r = i16(r);
    return i16(sinScale(angle + 0x4000, r));
}

export function queuePaletteSound(index: number = 0, rgb: any = 0, count: number = 0): void {
    index = i16(index);
    count = i16(count);
    queuePalette(index, rgb, count);
    drv_6bb1(0x1a);
}

export function restoreBoxRect(): void {
    let sy: number = 0;
    let sx: number = 0;
    if (D.boxH > 0x62) {
        sx = i16(D.boxW);
        sy = i16(4);
    } else {
        sx = i16(0);
        sy = i16(D.boxH + 4);
    }
    drv_6a8a(2, sx, sy, 1, D.boxX, D.boxY, D.boxW, D.boxH);
    drv_6a8a(2, sx, sy, 0, D.boxX, D.boxY, D.boxW, D.boxH);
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

export function orderDesc(p: any = 0): void {
    let t: number = 0;
    if (peek_u16(p, (2) * 2) > peek_u16(p, (0) * 2)) {
        t = u16(peek_u16(p, (0) * 2));
        poke_u16(p, (0) * 2, peek_u16(p, (2) * 2));
        poke_u16(p, (2) * 2, t);
    }
}

export function orderAsc(p: any = 0): void {
    let t: number = 0;
    if (peek_u16(p, (2) * 2) < peek_u16(p, (0) * 2)) {
        t = u16(peek_u16(p, (0) * 2));
        poke_u16(p, (0) * 2, peek_u16(p, (2) * 2));
        poke_u16(p, (2) * 2, t);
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

export function checkBreak(): void {
    if (D.cbreakHit) {
        exitProgram(0);
    }
}

export function flushKeys(): void {
    while (drv_6b7a() === 0) {
        drv_6b7f();
    }
}

export async function waitButton(): Promise<number> {
    const key__ = new Int16Array(1);
    for (; ; ) {
        (await waitFrame());
        if (comm.commData.inputFlags & 1) {
            if (drv_6b89(0)) {
                return i16(1);
            }
            if (drv_6b89(1)) {
                return i16(2);
            }
        }
        if (comm.commData.inputFlags & 2) {
            pollMouse();
            if (mouseButton(0)) {
                return i16(1);
            }
            if (mouseButton(1)) {
                return i16(2);
            }
        }
        if (drv_6b7a() === 0) {
            key__[0] = i16(drv_6b7f());
            if (key__[0] === 0x1000) {
                (await quitPrompt());
            }
            poke_u8(key__, 1, 0);
            if (key__[0] === 0xd) {
                return i16(1);
            }
            if (key__[0] === 0x1b) {
                return i16(2);
            }
        }
    }
}

export function drawFrame(ctx: any = 0, x: number = 0, y: number = 0, w: number = 0, h: number = 0): void {
    x = i16(x);
    y = i16(y);
    w = i16(w);
    h = i16(h);
    drv_6a8a(2, 0, 0, at(TextCtx, ctx).f0, x, y, 2, 2);
    drv_6a8a(2, 2, 0, at(TextCtx, ctx).f0, (x + w) - 2, y, 2, 2);
    drv_6a8a(2, 0, 2, at(TextCtx, ctx).f0, x, (y + h) - 2, 2, 2);
    drv_6a8a(2, 2, 2, at(TextCtx, ctx).f0, (x + w) - 2, (y + h) - 2, 2, 2);
    at(TextCtx, ctx).f4 = 0xe0;
    fillBox(ctx, x + 2, y, (x + w) - 3, y + 1);
    at(TextCtx, ctx).f4 = 0xe6;
    fillBox(ctx, x + 2, (y + h) - 2, (x + w) - 3, (y + h) - 1);
    at(TextCtx, ctx).f4 = 0xe1;
    fillBox(ctx, x, y + 2, x + 1, (y + h) - 3);
    at(TextCtx, ctx).f4 = 0xe5;
    fillBox(ctx, (x + w) - 2, y + 2, (x + w) - 1, (y + h) - 3);
    at(TextCtx, ctx).f4 = 0xe2;
    fillBox(ctx, x + 2, y + 2, (x + w) - 3, (y + h) - 3);
}

export function drawButton(s: any = 0, x: number = 0, y: number = 0, color: number = 0): number {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    let w: number = 0;
    D.boxText.fc = 1;
    drawFrame(D.boxText, x = i16(x - (w >> 1)), y, w = i16(textWidth(D.boxText, s) + 8), 0x10);
    D.boxText.f4 = color;
    drawTextShadow(D.boxText, s, x + 4, y + 4);
    return i16(w);
}

export function readFile(name_: any = 0, buf: any = 0): number {
    let fc: number = 0;
    let count: number = 0;
    fc = i16(dos_open(name_, 0));
    count = i16(dos_read(fc, -1, buf));
    dos_close(fc);
    return i16(count);
}

/** frames and script are near addresses (DGROUP offsets): they are kept in 16-bit fields. */
export function startAnim(page: number = 0, frames: number = 0, script: number = 0, count: number = 0): number {
    page = u8(page);
    count = u8(count);
    if (D.animLeft) {
        return i16(0);
    }
    D.animFrames = frames;
    D.animScript = script;
    D.animPage = page;
    D.animLeft = count;
    D.animTick = 0;
    D.animW = 0;
    return 0; // falls off the end (AX unspecified in C)
}

export function paletteWait(pal: any = 0): void {
    // the original sets the palette until the BIOS tick count (0:46C) has moved 4 on;
    // here that count moves only between frames (waitFrame), so: once, and the 4 ticks
    setPalette(pal);
    ++D.byte_b304;
    biosTicks(4);
}

export function updateHover(): void {
    let unusedk: number = 0;
    let item: number = 0;
    item = i16(menuItemAt(D.msgMenu.items, D.msgMenu.count));
    if (item) {
        copyStruct(ptrAdd(D.palette, (0xe9 - item) * 3), D.bytes11be, 3);
        copyStruct(ptrAdd(D.palette, (0xe6 + item) * 3), D.rgb11c4, 3);
    } else {
        copyStruct(ptrAdd(D.palette, 0xe8 * 3), D.rgb11c4, 3);
        copyStruct(ptrAdd(D.palette, 0xe7 * 3), ptrAdd(D.palette, 0xe8 * 3), 3);
    }
    if (D.byte_d096 !== item) {
        queuePalette(0xe7, ptrAdd(D.palette, 0xe7 * 3), 2);
    }
    D.byte_d096 = item;
}

export function drawMapCircle(x: number = 0, y: number = 0, r: number = 0, color: number = 0, lines: number = 0): void {
    x = u16(x);
    y = u16(y);
    r = i16(r);
    color = i16(color);
    lines = i16(lines);
    let lastY: number = 0;
    let pyc: number = 0;
    let lastX: number = 0;
    let step: number = 0;
    let px: number = 0;
    let ae: number = 0;
    let ang: number = 0;
    D.textCtx.f4 = color;
    if (lines) {
        step = i16(8);
    } else {
        step = i16(0x10);
    }
    if ((!lines) && (r >= 3000)) {
        step = i16(8);
    }
    if ((!lines) && (r >= 7000)) {
        step = i16(4);
    }
    r = i16(r >> 7);
    x = u16(idiv(x, 0x92));
    y = u16(idiv(y, 0xc3));
    for (ae = i16(0); ae <= 0x100; ae = i16(ae + step)) {
        ang = i16(ae << 8);
        px = u16((idiv(sinScale(ang, r) << 7, 0x92)) + x);
        pyc = u16((idiv(cosScale(ang, r) << 7, -0xc3)) + y);
        if ((ae !== 0) && lines) {
            drawLine(D.textCtx, px, pyc, lastX, lastY, color);
        } else if ((px < 0x140) && (pyc < 0xc8)) {
            drawLine(D.textCtx, px, pyc, px, pyc, color);
        }
        lastX = u16(px);
        lastY = u16(pyc);
    }
}

export async function drawMapLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0, hit: number = 0): Promise<number> {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    hit = i16(hit);
    let ie: number = 0;
    let u2g: number = 0;
    let u1h: number = 0;
    let n: number = 0;
    let dy: number = 0;
    let dx: number = 0;
    dx = i16(abs(x2 - x1));
    dy = i16(abs(y2 - y1));
    if ((dx === 0) && (dy === 0)) {
        return 0; // AX still holds abs() = 0
    }
    if (dy <= dx) {
        n = i16(dx - 1);
        dy = i16(idiv((y2 - y1) << 6, dx));
        if (x2 > x1) {
            dx = i16(0x40);
        } else {
            dx = i16(-0x40);
        }
    } else {
        n = i16(dy - 1);
        dx = i16(idiv((x2 - x1) << 6, dy));
        if (y2 > y1) {
            dy = i16(0x40);
        } else {
            dy = i16(-0x40);
        }
    }
    x1 = i16((x1 << 6) + 0x20);
    y1 = i16((y1 << 6) + 0x20);
    for (ie = i16(0); ie < n; ie = i16(ie + 1)) {
        if (!hit) {
            hit = i16((await waitMenuChoice(1)));
        }
        x2 = i16(x1 >> 6);
        y2 = i16(y1 >> 6);
        if (ie > 1) {
            drawLine(D.textCtx, x2, y2, x2, y2, 0);
            if (!hit) {
                drawLine(D.fillRect, x2, y2, x2, y2, 0);
            }
        }
        x1 = i16(x1 + dx);
        y1 = i16(y1 + dy);
    }
    return i16(hit);
}

export function drawMapLabel(s: any = 0, a: any = 0, b: any = 0, c: any = 0): void {
    let y2: number = 0;
    let x2: number = 0;
    let y1: number = 0;
    let x1: number = 0;
    let ly: number = 0;
    let lx: number = 0;
    lx = i16(idiv(peek_u16(a, (1) * 2), 0x92));
    ly = i16(idiv(peek_u16(a, (2) * 2), 0xc3));
    x1 = i16(idiv(peek_u16(b, (1) * 2), 0x92));
    y1 = i16(idiv(peek_u16(b, (2) * 2), 0xc3));
    x2 = i16(idiv(peek_u16(c, (1) * 2), 0x92));
    y2 = i16(idiv(peek_u16(c, (2) * 2), 0xc3));
    if ((lx <= x1) && (lx <= x2)) {
        lx = i16(lx - 5);
        ly = i16(ly - 3);
    } else if ((x1 <= lx) && (x2 <= lx)) {
        lx = i16(lx + 3);
        ly = i16(ly - 3);
    } else if ((y1 >= ly) && (y2 >= ly)) {
        lx = i16(lx - 2);
        ly = i16(ly - 8);
    } else if ((y1 <= ly) && (y2 <= ly)) {
        lx = i16(lx - 2);
        ly = i16(ly + 3);
    } else if (((y2 - y1) * (x2 - x1)) > 0) {
        lx = i16(lx - 4);
        ly = i16(ly + 2);
    } else {
        lx = i16(lx + 3);
        ly = i16(ly - 7);
    }
    drawText(D.textCtx, s, lx, ly);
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
        (await quitPrompt());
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

export function animateStep(): number {
    let u2h: number = 0;
    let u1i: number = 0;
    let x1f: number = 0;
    let iv: number = 0;
    let y0f: number = 0;
    let maxY: number = 0;
    let x0f: number = 0;
    let maxX: number = 0;
    let minY: number = 0;
    let minX: number = 0;
    let p: any = 0;
    if ((D.animLeft === 0) || ((D.animTick++) & 7)) {
        return i16(D.animLeft);
    }
    if (D.animW !== 0) {
        drv_6a8a(3, D.animX, D.animY, 1, D.animX, D.animY, D.animW, D.animH);
    }
    minX = u16(minY = u16(0x140));
    p = at(AnimFrame, ptrAdd(D.animFrames, (peek_u8(D.animScript, 0)) * 12));
    iv = u16(maxX = u16(maxY = u16(0)));
    for (; iv < u16(peek_u8(D.animScript, 1)); iv = u16(iv + 1), p = ptrAdd(p, +12)) {
        drv_6a8a(D.animPage, at(AnimFrame, p).sx, at(AnimFrame, p).sy, 1, at(AnimFrame, p).x, at(AnimFrame, p).y, at(AnimFrame, p).w, at(AnimFrame, p).h);
        if (u16(at(AnimFrame, p).x) < minX) {
            minX = u16(at(AnimFrame, p).x);
        }
        if (u16(at(AnimFrame, p).y) < minY) {
            minY = u16(at(AnimFrame, p).y);
        }
        if (u16(at(AnimFrame, p).x + at(AnimFrame, p).w) > maxX) {
            maxX = u16(at(AnimFrame, p).x + at(AnimFrame, p).w);
        }
        if (u16(at(AnimFrame, p).y + at(AnimFrame, p).h) > maxY) {
            maxY = u16(at(AnimFrame, p).y + at(AnimFrame, p).h);
        }
    }
    if (u16(D.animX) >= minX) {
        x0f = u16(minX);
    } else {
        x0f = u16(D.animX);
    }
    if (u16(D.animY) >= minY) {
        y0f = u16(minY);
    } else {
        y0f = u16(D.animY);
    }
    if (u16(D.animX + D.animW) > maxX) {
        x1f = u16(D.animX + D.animW);
    } else {
        x1f = u16(maxX);
    }
    drv_6a8a(1, x0f, y0f, 0, x0f, y0f, x1f - x0f, ((u16(D.animY + D.animH) > maxY ? D.animH + D.animY : maxY)) - y0f);
    D.animY = minY;
    D.animX = minX;
    D.animW = maxX - minX;
    D.animH = maxY - minY;
    D.animScript = ptrAdd(D.animScript, (2));
    --D.animLeft;
    return i16(D.animLeft);
}

export function describeTarget(t: any = 0, out: any = 0): void {
    let whatk: any = 0;
    let bufb = new Int8Array(80);
    let len: number = 0;
    let obj: any = 0;
    let namee: any = 0;
    let kind: number = 0;
    obj = D.worldObjects[at(Target, t).targetIdx];
    if (at(WorldObject, obj).unitRef) {
        namee = D.wldOffsets[at(WorldObject, obj).unitRef];
    } else {
        namee = 0;
    }
    kind = i8(i8(D.missionTable[at(Target, t).missionNum].missionType));
    switch (kind) {
    case 1:
    case 2:
        if (kind === 1) {
            whatk = D.strPhotograph;
        } else {
            whatk = D.strDestroy;
        }
        if (at(WorldObject, obj).unitRef) {
            sprintf(out, D.fmtTheAt, whatk, D.wldOffsets[u8(at(WorldObject, obj).objectIdx)], namee);
        } else {
            sprintf(out, D.fmtThe, whatk, D.wldOffsets[u8(at(WorldObject, obj).objectIdx)]);
        }
        if (D.missionTable[at(Target, t).missionNum].missionCode & 0x20) {
            sprintf(bufb, D.fmtBeforeUnload, D.timeStr2);
        } else if (D.missionTable[at(Target, t).missionNum].missionCode & 2) {
            sprintf(bufb, D.fmtBefore, D.timeStr2);
        } else {
            len = i16(strlen(out) - 1);
            if (peek_i8(out, len) === 44) {
                poke_i8(out, len, 0);
            }
            strcpy(bufb, D.strDot);
        }
        strcat(out, bufb);
        break;
    case 3:
        sprintf(out, D.fmtBeacon, at(Target, t).coord, D.timeStr2);
        strcat(out, D.strBeaconOn);
        break;
    case 4:
        sprintf(out, D.fmtAirstrip, at(Target, t).coord, D.timeStr2);
        strcat(out, D.strAirstripLit);
        break;
    case 5:
        sprintf(out, whatk = D.fmtCoalerLeaving, D.wldOffsets[D.worldObjects[D.playerStartLoc].unitRef], D.timeStr1, namee, D.timeStr2);
        break;
    case 6:
        sprintf(out, whatk = D.fmtCoalerIntercept, namee, D.timeStr1);
        break;
    case 7:
        sprintf(out, whatk = D.fmtTu95, D.startLocStr, D.timeStr1, namee, D.timeStr2);
        break;
    case 8:
        strcpy(bufb, (D.missionTable[at(Target, t).missionNum].extra === (-2) ? D.strFighterPatrol : D.strEmpty));
        sprintf(out, D.fmtInterceptThe, D.planes[D.planeIdx].name, bufb, at(Target, t).coord);
        break;
    }
}

export function showTextBox(text: any = 0, x: number = 0, y: number = 0, font: number = 0, center: number = 0, width: number = 0): void {
    x = i16(x);
    y = i16(y);
    font = i16(font);
    center = i16(center);
    width = i16(width);
    let ctx: any = 0;
    let tmp: any = localStruct(TextCtx, 22);
    ctx = D.boxText;
    D.boxText.fc = font;
    copyStruct(tmp, D.boxText, 22);
    tmp.f0 = -1;
    D.boxW = layoutText(tmp, text, 0, 0, width, 8, 0) + 12;
    D.boxH = tmp.y + 12;
    D.boxX = (center ? x - (D.boxW >> 1) : x);
    if (D.boxX < 0) {
        D.boxX = 0;
    } else if ((D.boxX + D.boxW) > 0x140) {
        D.boxX = 0x140 - D.boxW;
    }
    D.boxY = (center ? y - (D.boxH >> 1) : y);
    if (D.boxY < 0) {
        D.boxY = 0;
    } else if ((D.boxY + D.boxH) > 0xc8) {
        D.boxY = 0xc8 - D.boxH;
    }
    if (D.boxH > 0x62) {
        x = i16(D.boxW);
        y = i16(4);
    } else {
        x = i16(0);
        y = i16(D.boxH + 4);
    }
    drv_6a8a(1, D.boxX, D.boxY, 2, x, y, D.boxW, D.boxH);
    drawFrame(ctx, 0, 4, D.boxW, D.boxH);
    at(TextCtx, ctx).f4 = 0xf;
    at(TextCtx, ctx).f6 = 8;
    layoutText(ctx, text, 6, 10, D.boxW - 12, 8, center);
    drv_6a8a(2, 0, 4, 1, D.boxX, D.boxY, D.boxW, D.boxH);
    drv_6a8a(2, 0, 4, 0, D.boxX, D.boxY, D.boxW, D.boxH);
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
                drawTextShadow(ctx, bufa, at(TextCtx, ctx).x, at(TextCtx, ctx).y);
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
