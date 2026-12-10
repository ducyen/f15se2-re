/* Translated from vgmfd.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Point16 } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { clampRange, drawPanelButton, sub_c987, sub_c9d6, sub_caee, sub_cb07, sub_cb39 } from './vgdraw';
import { renderMapTerrain } from './vgmap';
import { buildObjectShortName } from './vgworld';
import { abs, drv_133, drv_160, drv_19c, drv_1bf, drv_1ec, drv_1fb, drv_250, drv_27d, drv_287, itoa, strcat, strcpy, strlen, strupr, sub_1001_024c, sub_1001_032a, ultoa } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function setLeftMfdMode(mode: number = 0): void {
    mode = i16(mode);
    if (D.cockpitView) {
        if (mode !== D.word_deda) {
            drawPanelButton(D.mfdPage1, D.leftMfdButtons[D.word_deda], 0);
        }
        switch (mode) {
        case 0:
            drawMap(D.ourX, D.ourZ);
            break;
        case 1:
            clearMfd(1, 0);
            break;
        }
        D.word_deda = mode;
        if (D.panelButtons[D.leftMfdButtons[mode]].active === 0) {
            drawPanelButton(D.mfdPage1, D.leftMfdButtons[mode], 1);
        }
    }
}

export function setRightMfdMode(mode: number = 0): void {
    mode = i16(mode);
    if (!D.cockpitView) {
        return;
    }
    if (mode !== D.word_dfdc) {
        drawPanelButton(D.mfdPage1, D.rightMfdButtons[D.word_dfdc], 0);
        if (D.word_dfdc === 0x13) {
            drawPanelButton(D.mfdPage1, 0x1b, 0);
            if (D.word_480e) {
                drawPanelButton(D.mfdPage1, 0x19, 0);
            }
        }
    }
    switch (mode) {
    case 0x13:
        drawViewDirection();
        clearMfd(2, 0x9f);
        break;
    case 0x14:
        drawNavPage();
        break;
    case 0x15:
        drawStoresPage();
        break;
    case 0x18:
        drawMissionPage();
        break;
    }
    D.word_dfdc = mode;
    if (D.panelButtons[D.rightMfdButtons[mode]].active === 0) {
        drawPanelButton(D.mfdPage1, D.rightMfdButtons[mode], 1);
        if (mode === 0x13) {
            drawPanelButton(D.mfdPage1, 0x1b, 1);
            if (D.word_43b2 && (!D.word_480e)) {
                drawPanelButton(D.mfdPage1, 0x19, 1);
            }
        }
    }
}

export function drawViewDirection(): void {
    let saved6: number = 0;
    let saved2: number = 0;
    let color2: number = 0;
    let color1: number = 0;
    if (!D.cockpitView) {
        return;
    }
    if (D.word_4826 === 1) {
        color1 = i16(0x2f);
        color2 = i16(0x2e);
    } else {
        color1 = i16(0x2d);
        color2 = i16(0x2c);
    }
    switch (D.viewDirection) {
    case 0:
        strcpy(D.messageBuf, D.strAhead);
        break;
    case 0x4000:
        strcpy(D.messageBuf, D.strRight);
        break;
    case 0x8000:
        strcpy(D.messageBuf, D.strRear);
        break;
    case 0xc000:
        strcpy(D.messageBuf, D.strLeft);
        break;
    }
    saved2 = i16(peek_i16(D.mfdPage1, (1) * 2));
    saved6 = i16(peek_i16(D.mfdPage1, (3) * 2));
    poke_i16(D.mfdPage1, (3) * 2, color2);
    poke_i16(D.mfdPage1, (1) * 2, 1);
    drawString(D.mfdPage1, D.messageBuf, 0xc5, 0xc1, color1);
    poke_i16(D.mfdPage1, (3) * 2, saved6);
    poke_i16(D.mfdPage1, (1) * 2, saved2);
}

export function updateDamageMfd(mode: number = 0): void {
    mode = i16(mode);
    let i: number = 0;
    if (mode === 0x16) {
        for (i = i16(0); i < 7; i = i16(i + 1)) {
            setIndicator(i + 10, (D.word_3632 & (1 << i) ? 0x29 : 0xa));
        }
    }
    if (mode === D.word_dfdc) {
        setRightMfdMode(mode);
    }
}

export function drawPanelBar(value: number = 0, color: number = 0, a: number = 0, b: number = 0): void {
    value = i16(value);
    color = i16(color);
    a = i16(a);
    b = i16(b);
    if (D.cockpitView) {
        poke_i16(D.mfdPage1, (2) * 2, color);
        if (value > 0) {
            sub_1001_024c(D.mfdPage1, 0x56, a + 0xbb, (idiv(value, 2)) + 0x56, b + 0xbb);
            return;
        }
        if (value < 0) {
            sub_1001_024c(D.mfdPage1, (idiv(value, 2)) + 0x88, a + 0xbb, 0x88, b + 0xbb);
        }
    }
}

export function drawMap(x: number = 0, z: number = 0): void {
    x = i16(x);
    z = i16(z);
    let pad2f: number = 0;
    let pad4d: number = 0;
    let pad6b: number = 0;
    let pad8: number = 0;
    let i: number = 0;
    D.word_deda = 0;
    if (!D.cockpitView) {
        return;
    }
    D.word_c042 = D.word_c044 = 0;
    clearMfd(1, 6);
    D.mapCenterX = clampRange(sub_caee(D.ourHead, 0x8000 >> D.mapZoom) + x, 0x4d << (9 - D.mapZoom), 0x7fff - (0x4d << (9 - D.mapZoom)));
    D.mapCenterZ = clampRange(z - sub_cb07(D.ourHead, 0x8000 >> D.mapZoom), (idiv(0x3c << (9 - D.mapZoom), 3)) * 4, 0x7fff - ((idiv(0x3c << (9 - D.mapZoom), 3)) * 4));
    renderMapTerrain(D.mapTransform, idiv(D.mapCenterX, 2), 0x4000 - (idiv(D.mapCenterZ, 2)), 9 - D.mapZoom);
    for (i = i16(1); D.worldObjectCount > i; i = i16(i + 1)) {
        if (D.worldObjects[i].radarType && (((i16(D.worldObjects[i].flags)) & 0x84) === 4)) {
            plotMapPoint(D.worldObjects[i].x, D.worldObjects[i].z, ((i16(D.worldObjects[i].flags)) & 2 ? 0 : 8), 1);
        }
    }
    saveMapArea();
}

export function zoomMapIn(): void {
    if (D.keyFlags & 0x80) {
        --D.word_3d70;
        return;
    }
    if ((D.word_deda === 0) && (D.mapZoom < 9)) {
        ++D.mapZoom;
        drawMap(D.ourX, D.ourZ);
    }
    if ((D.word_deda === 1) && (D.word_4082 < 7)) {
        ++D.word_4082;
    }
}

export function zoomMapOut(): void {
    if (D.keyFlags & 0x80) {
        ++D.word_3d70;
        return;
    }
    if ((D.word_deda === 0) && (D.mapZoom > 2)) {
        --D.mapZoom;
        drawMap(D.ourX, D.ourZ);
    }
    if ((D.word_deda === 1) && (D.word_4082 !== 0)) {
        --D.word_4082;
    }
}

export function mapScreenX(x: number = 0): number {
    x = i16(x);
    return i16(((x - D.mapCenterX) >> (10 - D.mapZoom)) + 0x70);
}

export function mapScreenY(z: number = 0): number {
    z = i16(z);
    return i16(((((z - D.mapCenterZ) >> (10 - D.mapZoom)) * 3) >> 2) + 0x8b);
}

export function plotMapPoint(x: number = 0, z: number = 0, color: number = 0, big: number = 0): number {
    x = i16(x);
    z = i16(z);
    color = i16(color);
    big = i16(big);
    let sy: number = 0;
    let sx: number = 0;
    if (D.word_deda || (!D.cockpitView)) {
        return i16(0);
    }
    sx = i16(mapScreenX(x));
    sy = i16(mapScreenY(z));
    if ((((sx >= D.mapLeft) && ((D.mapRight - 1) > sx)) && (sy >= D.mapTop)) && ((D.mapBottom - 1) > sy)) {
        if (color === (-1)) {
            return i16(0);
        }
        plotPixel(sx, sy, color);
        if (!big) {
            return i16(0);
        }
        plotPixel(sx + 1, sy, color);
        plotPixel(sx, sy + 1, color);
        plotPixel(sx + 1, sy + 1, color);
        return i16(0);
    }
    return i16(1);
}

export function mapPointOnScreen(x: number = 0, z: number = 0, sx: any = 0, sy: any = 0): number {
    x = i16(x);
    z = i16(z);
    if (!D.cockpitView) {
        return i16(0);
    }
    poke_i16(sx, 0, mapScreenX(x));
    poke_i16(sy, 0, mapScreenY(z));
    if (((((peek_i16(sx, 0)) <= D.mapLeft) || ((D.mapRight - 1) <= (peek_i16(sx, 0)))) || ((peek_i16(sy, 0)) <= D.mapTop)) || ((D.mapBottom - 1) <= (peek_i16(sy, 0)))) {
        return i16(0);
    }
    return i16(1);
}

export function drawMapArc(x: number = 0, z: number = 0, radius: number = 0, color: number = 0, lines: number = 0, from: number = 0, to: number = 0): void {
    x = i16(x);
    z = i16(z);
    radius = i16(radius);
    color = i16(color);
    lines = i16(lines);
    from = i16(from);
    to = i16(to);
    let lastZ: number = 0;
    let unusedh: number = 0;
    let pzb: number = 0;
    let lastX: number = 0;
    let ag: number = 0;
    let px: number = 0;
    let angle: number = 0;
    if (to < from) {
        from = i16(from + 0x100);
    }
    setMfdColor(color);
    for (ag = i16(from); ag <= to; ag = i16(ag + 0x10)) {
        angle = i16(ag << 8);
        px = i16(sub_caee(angle, radius) + x);
        pzb = i16(z - sub_cb07(angle, radius));
        if ((u16(px)) > 0xc000) {
            px = i16(0);
        }
        if ((u16(pzb)) > 0xc000) {
            pzb = i16(0);
        }
        if ((ag !== from) && lines) {
            drawMapLine(px, pzb, lastX, lastZ);
        } else {
            plotMapPoint(px, pzb, color, 0);
        }
        lastX = i16(px);
        lastZ = i16(pzb);
    }
}

export function drawMapLine(x1: number = 0, z1: number = 0, x2: number = 0, z2: number = 0): void {
    x1 = i16(x1);
    z1 = i16(z1);
    x2 = i16(x2);
    z2 = i16(z2);
    drawClippedLine(mapScreenX(x1), mapScreenY(z1), mapScreenX(x2), mapScreenY(z2), D.mapLeft, D.mapRight, D.mapTop, D.mapBottom, 1);
}

export function drawScreenLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    drawClippedLine(x1, y1, x2, y2, 0, 0x13f, 0, 0xc7, 0);
}

export function drawMfdLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    let widthi: number = 0;
    let height: number = 0;
    widthi = i16((peek_i16(D.mfdPage1, (10) * 2) - peek_i16(D.mfdPage1, (9) * 2)) + 1);
    height = i16((peek_i16(D.mfdPage1, (8) * 2) - peek_i16(D.mfdPage1, (7) * 2)) + 1);
    drv_19c(drv_250(peek_i16(D.mfdPage1, (9) * 2), peek_i16(D.mfdPage1, (7) * 2)));
    D.clipMaxX = widthi - 1;
    D.clipMaxY = height - 1;
    drv_1bf(peek_i16(D.mfdPage1, (2) * 2));
    D.clipRect[0] = x1;
    D.clipRect[2] = y1;
    D.clipRect[1] = x2;
    D.clipRect[3] = y2;
    sub_1001_032a();
}

export function drawClippedLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0, left: number = 0, right: number = 0, top_: number = 0, bottom: number = 0, both: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    left = i16(left);
    right = i16(right);
    top_ = i16(top_);
    bottom = i16(bottom);
    both = i16(both);
    let unused: number = 0;
    let height: number = 0;
    height = i16((bottom - top_) + 1);
    drv_19c(drv_250(left, top_));
    D.clipMaxX = right - left;
    D.clipMaxY = height - 1;
    drv_1bf(peek_i16(D.mfdPage1, (2) * 2));
    D.clipRect[0] = x1 - left;
    D.clipRect[2] = y1 - top_;
    D.clipRect[1] = x2 - left;
    D.clipRect[3] = y2 - top_;
    sub_1001_032a();
    if (both) {
        D.adiPage = drv_1fb();
        drv_160((D.adiPage ? 0 : 1));
        drv_1bf(peek_i16(D.mfdPage1, (2) * 2));
        D.clipRect[0] = x1 - left;
        D.clipRect[2] = y1 - top_;
        D.clipRect[1] = x2 - left;
        D.clipRect[3] = y2 - top_;
        sub_1001_032a();
        drv_160(((D.adiPage !== 0) ? 1 : 0));
    }
    D.clipMaxX = 0x13f;
    D.clipMaxY = 0xc7;
    drv_19c(0);
}

export function drawScreenLine2(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    drawClippedLine(x1, y1, x2, y2, 0, 0x13f, 0, 0xc7, 0);
}

export function drawRect(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0, color: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    color = i16(color);
    setMfdColor(color);
    drawScreenLine2(x1, y1, x2, y1);
    drawScreenLine2(x1, y2, x2, y2);
    drawScreenLine2(x1, y1, x1, y2);
    drawScreenLine2(x2, y1, x2, y2);
}

export function drawViewLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    if (D.byte_294b) {
        drawClippedLine(x1, y1, x2, y2, 0x63, 0xdc, 0x1e, 0x5a, 0);
    } else {
        drawClippedLine(x1, y1, x2, y2, 0x30, 0x10f, 0xf, 0x5a, 0);
    }
}

export function setMfdColor(color: number = 0): void {
    color = i16(color);
    poke_i16(D.mfdPage1, (2) * 2, color);
    poke_i16(D.mfdPage2, (2) * 2, color);
}

export function fillMfdRect(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    sub_1001_024c(D.mfdPage1, x1, y1, x2, y2);
    sub_1001_024c(D.mfdPage2, x1, y1, x2, y2);
}

export function plotPixel(x: number = 0, y: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    setMfdColor(color);
    drawScreenLine(x, y, x, y);
}

export function setIndicator(idx: number = 0, value: number = 0): void {
    idx = i16(idx);
    value = i16(value);
    if (D.cockpitView && (D.indicators[idx].shown !== value)) {
        drawPanelButton(D.mfdPage1, D.indicators[idx].button, (D.indicators[idx].lit === value ? 0 : 1));
        if (idx === 2) {
            drawPanelButton(D.mfdPage3, D.indicators[idx].button, (D.indicators[idx].lit === value ? 0 : 1));
        }
        D.indicators[idx].shown = value;
    }
}

export function drawMfdText(side: number = 0, col: number = 0, row: number = 0, s: any = 0, color: number = 0): void {
    side = i16(side);
    col = i16(col);
    row = i16(row);
    color = i16(color);
    if (D.cockpitView) {
        if (side === 1) {
            drawStringActivePage(s, (col * 4) + 0x4a, (row * 6) + 0x6e, color);
        }
        if (side === 2) {
            drawStringActivePage(s, (col * 4) + 0xa9, (row * 6) + 0x6e, color);
        }
    }
}

export function clearMfd(side: number = 0, color: number = 0): void {
    side = i16(side);
    color = i16(color);
    clearMfdSide(side, color);
}

export function clearMfdSide(side: number = 0, color: number = 0): void {
    side = i16(side);
    color = i16(color);
    setMfdColor(color);
    if (side === 1) {
        sub_1001_024c((D.adiPage ? D.mfdPage2 : D.mfdPage1), 0x4a, 0x6e, 0x96, 0xa9);
    } else {
        sub_1001_024c((D.adiPage ? D.mfdPage2 : D.mfdPage1), 0xa9, 0x6e, 0xf5, 0xa9);
    }
}

export function drawStringActivePage(s: any = 0, x: number = 0, y: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    if (D.adiPage === 0) {
        drawString(D.mfdPage1, s, x, y, color);
    } else {
        drawString(D.mfdPage2, s, x, y, color);
    }
}

export function drawStringActivePage2(s: any = 0, x: number = 0, y: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    if (D.adiPage === 0) {
        drawString(D.mfdPage1, s, x, y, color);
    } else {
        drawString(D.mfdPage2, s, x, y, color);
    }
}

export function drawString(ctx: any = 0, s: any = 0, x: number = 0, y: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    poke_i16(ctx, (6) * 2, 0);
    poke_i16(ctx, (4) * 2, x);
    poke_i16(ctx, (5) * 2, y);
    poke_i16(ctx, (2) * 2, color);
    drv_133(ctx, strupr(s), strlen(s));
}

export function drawNumber(value: number = 0, x: number = 0, y: number = 0, color: number = 0): void {
    value = i16(value);
    x = i16(x);
    y = i16(y);
    color = i16(color);
    itoa(value, D.numText, 10);
    drawStringActivePage(D.numText, x, y, color);
}

export function drawNumberRight(value: number = 0, x: number = 0, y: number = 0, color: number = 0): void {
    value = i16(value);
    x = i16(x);
    y = i16(y);
    color = i16(color);
    let len: number = 0;
    ultoa(u16(value), D.numText, 10);
    len = i16(strlen(D.numText));
    drawStringActivePage(D.numText, x - (len = i16(len << 2)), y, color);
}

export function showMessage(str: any = 0): void {
    strcpy(D.shownMessage, str);
    D.messageTimer = D.word_3660 * 3;
}

export function damageFactor(kind: number = 0, obj: number = 0): number {
    kind = i16(kind);
    obj = i16(obj);
    return i16(D.damageTable[(kind) * 16 + D.shapeTargetCategory[D.worldObjects[obj].name & 0x7f] & 0xf]);
}

export function copyToPages(x: number = 0, y: number = 0, w: number = 0, h: number = 0): void {
    x = i16(x);
    y = i16(y);
    w = i16(w);
    h = i16(h);
    drv_1ec(2, x, y, 0, x, y, w, h);
    drv_1ec(2, x, y, 1, x, y, w, h);
}

export function drawThreatMap(page: number = 0): void {
    page = i16(page);
    let na: number = 0;
    let lod: number = 0;
    let len: number = 0;
    let gzn: number = 0;
    let iv: number = 0;
    let gx: number = 0;
    let dj: number = 0;
    let lvl: number = 0;
    let y1: number = 0;
    let sym: number = 0;
    let x1: number = 0;
    len = i16(D.word_4082 + 1);
    setMfdColor(0);
    sub_1001_024c((i8(page) ? D.mfdPage2 : D.mfdPage1), 0x49, 0x6d, 0x97, 0xaa);
    setMfdColor(8);
    na = i16(1);
    if ((D.word_4082 < 2) && (D.detailLevel !== 0)) {
        na = i16((1 << (2 - D.word_4082)) + 1);
    }
    gx = i16(D.ourX & 0xfc00);
    gzn = i16(D.ourZ & 0xfc00);
    for (iv = i16(lod = i16(1 - na)); iv <= na; iv = i16(iv + 1)) {
        placeBlip((iv << 10) + gx, gzn + 0x1400);
        x1 = i16(D.blipX);
        y1 = i16(D.blipY);
        placeBlip((iv << 10) + gx, gzn - 0x1000);
        drawClippedLine(x1, y1, D.blipX, D.blipY, 0x4a, 0x96, 0x6e, 0xa9, 0);
    }
    for (iv = i16(lod); iv <= na; iv = i16(iv + 1)) {
        placeBlip(gx + 0x1400, (iv << 10) + gzn);
        x1 = i16(D.blipX);
        y1 = i16(D.blipY);
        placeBlip(gx - 0x1000, (iv << 10) + gzn);
        drawClippedLine(x1, y1, D.blipX, D.blipY, 0x4a, 0x96, 0x6e, 0xa9, 0);
    }
    for (iv = i16(0); iv < D.aircraftCount; iv = i16(iv + 1)) {
        if ((D.aircraft[iv].flags & 2) && (D.aircraft[iv].speed !== 0)) {
            placeBlip(D.aircraft[iv].x, D.aircraft[iv].z);
            if (D.blipOff !== (-1)) {
                if ((D.word_e2fe === 1) && (D.word_3d64 === iv)) {
                    drawBlipBox(D.blipX, D.blipY, 7);
                }
                if ((D.radarLock > 0) && (D.lockedRadar === ((-1) - iv))) {
                    drawBlipBox(D.blipX, D.blipY, D.word_9872);
                }
                sym = i16((D.aircraft[iv].heading - D.ourHead) + 0x800);
                dj = i16(D.aircraft[iv].alt - D.ourAlt);
                lvl = i16(0);
                if (dj < (-1000)) {
                    lvl = i16(1);
                }
                if (dj > 1000) {
                    lvl = i16(2);
                }
                drawRadarSymbol((sym >> 12) & 0xf, lvl, D.blipX, D.blipY);
            }
        }
    }
    for (iv = i16(0); iv < 12; iv = i16(iv + 1)) {
        if (D.missiles[iv].time === 0) {
            continue;
        }
        placeBlip(D.missiles[iv].x, D.missiles[iv].z);
        if (D.blipOff !== (-1)) {
            setMfdColor((D.missileTypes[D.missiles[iv].type].guidance > 0 ? 0x11 : 0x29));
            if (iv >= 8) {
                setMfdColor(15);
            }
            sym = i16(D.missiles[iv].heading - D.ourHead);
            drawClippedLine(D.blipX, D.blipY, D.blipX - sub_caee(sym, len), sub_cb07(sym, len) + D.blipY, 0x4a, 0x96, 0x6e, 0xa9, 0);
        }
    }
    for (iv = i16(0); iv < D.worldObjectCount; iv = i16(iv + 1)) {
        if (((i16(D.worldObjects[iv].flags)) & 0x80) && (!((i16(D.worldObjects[iv].flags)) & 0x200))) {
            continue;
        }
        placeBlip(D.worldObjects[iv].x, D.worldObjects[iv].z);
        if (D.blipOff === (-1)) {
            continue;
        }
        if ((D.word_e2fe === 2) && (D.word_3d66 === iv)) {
            drawBlipBox(D.blipX, D.blipY, 7);
        }
        if ((D.radarLock > 0) && (D.lockedRadar === iv)) {
            drawBlipBox(D.blipX, D.blipY, D.word_9872);
        }
        sym = i16(5);
        if ((i16(D.worldObjects[iv].flags)) & 0x201) {
            sym = i16((((0x1000 - D.ourHead) & 0x6000) >> 13) + 8);
        }
        if (D.worldObjects[iv].radarType !== 0) {
            sym = i16(1);
        }
        if ((i16(D.worldObjects[iv].flags)) & 8) {
            sym = i16(7);
        }
        drawRadarSymbol(sym, 3, D.blipX, D.blipY);
    }
    placeBlip(D.ourX, D.ourZ);
    if (D.blipOff !== (-1)) {
        drawRadarSymbol(0, 3, D.blipX, D.blipY);
    }
    for (iv = i16(0); iv < 4; iv = i16(iv + 1)) {
        if (D.decoys[iv].timer === 0) {
            continue;
        }
        placeBlip(D.decoys[iv].x, D.decoys[iv].z);
        if (D.blipOff !== (-1)) {
            switch (D.decoys[iv].type) {
            case 1:
                drawRadarSymbol(2, 3, D.blipX, D.blipY);
                break;
            case 2:
                drawRadarSymbol(3, 3, D.blipX, D.blipY);
                break;
            case 3:
                drawRadarSymbol(6, 3, D.blipX, D.blipY);
                break;
            }
        }
    }
}

export function drawBlipBox(x: number = 0, z: number = 0, color: number = 0): void {
    x = i16(x);
    z = i16(z);
    color = i16(color);
    setMfdColor(color);
    drawScreenLine2(D.blipX - 4, D.blipY - 3, D.blipX + 4, D.blipY - 3);
    drawScreenLine2(D.blipX + 4, D.blipY - 3, D.blipX + 4, D.blipY + 3);
    drawScreenLine2(D.blipX + 4, D.blipY + 3, D.blipX - 4, D.blipY + 3);
    drawScreenLine2(D.blipX - 4, D.blipY + 3, D.blipX - 4, D.blipY - 3);
}

export function placeBlip(x: number = 0, z: number = 0): void {
    x = i16(x);
    z = i16(z);
    let dz: number = 0;
    let dx: number = 0;
    D.blipOff = 0;
    dx = i16((x - D.ourX) >> (7 - D.word_4082));
    dz = i16((D.ourZ - z) >> (7 - D.word_4082));
    D.blipX = sub_cb07(D.ourHead, dx) - sub_caee(D.ourHead, dz);
    D.blipY = sub_caee(D.ourHead, dx) + sub_cb07(D.ourHead, dz);
    D.blipY = 0x98 - D.blipY;
    D.blipX = D.blipX + 0x70;
    if ((D.blipX < 0x4e) || (D.blipX > 0x93)) {
        D.blipOff = -1;
    }
    if ((D.blipY < 0x71) || (D.blipY > 0xa6)) {
        D.blipOff = -1;
    }
}

export function drawRadarSymbol(col: number = 0, row: number = 0, x: number = 0, y: number = 0): void {
    col = i16(col);
    row = i16(row);
    x = i16(x);
    y = i16(y);
    D.symBlit.buf = D.gfxBufPtr;
    D.symBlit.sx = (col * 8) + 1;
    D.symBlit.sy = (row * 8) + 0x29;
    D.symBlit.page = ((D.adiPage !== 0) ? 1 : 0);
    D.symBlit.dx = x - 3;
    D.symBlit.dy = y - 3;
    D.symBlit.h = D.symBlit.w = 7;
    drv_27d(D.symBlit);
}

export function blitSprite(dx: number = 0, dy: number = 0, sx: number = 0, sy: number = 0, w: number = 0, h: number = 0, mode: number = 0): void {
    dx = i16(dx);
    dy = i16(dy);
    sx = i16(sx);
    sy = i16(sy);
    w = i16(w);
    h = i16(h);
    mode = i16(mode);
    D.spriteBlit.buf = D.gfxBufPtr;
    D.spriteBlit.sx = sx;
    D.spriteBlit.sy = sy;
    D.spriteBlit.page = ((D.adiPage !== 0) ? 1 : 0);
    D.spriteBlit.dx = dx;
    D.spriteBlit.dy = dy;
    D.spriteBlit.w = w;
    D.spriteBlit.h = h;
    D.spriteBlit.mode = mode;
    if (mode) {
        D.spriteBlit.flags = 1;
        drv_27d(D.spriteBlit);
    } else {
        D.spriteBlit.flags = 0x10;
        drv_287(D.spriteBlit);
    }
}

export function drawNavPage(): void {
    let eta: number = 0;
    let pz: number = 0;
    let pxa: number = 0;
    let te: number = 0;
    let i: number = 0;
    let rowa: number = 0;
    let fuelUse = new Int16Array(4);
    let fuelh: number = 0;
    let dist: number = 0;
    let colora: number = 0;
    clearMfd(2, (D.word_b80c ? 1 : 0x2a));
    te = u16(D.missionTime);
    drawMfdText(2, 2, 0, D.strTime, 15);
    formatClockSeconds(te);
    drawMfdText(2, 8, 0, D.messageBuf, 15);
    rowa = i16(1);
    for (i = i16(0); i < 4; i = i16(i + 1)) {
        if (i <= D.targetsDone) {
            colora = i16(0);
            pxa = i16(D.ourX);
            pz = i16(D.ourZ);
            if (D.word_b80c && (i === D.targetsDone)) {
                colora = i16(15);
            }
            if (i === D.targetsDone) {
                if (D.word_b80c) {
                    colora = i16(15);
                } else {
                    colora = i16((i & 1 ? 3 : 11));
                }
            }
        } else {
            colora = i16((i & 1 ? 3 : 11));
            pxa = i16(at(Point16, ptrAdd(D.worldBlock2E6C, (i - 1) * 4)).x);
            pz = i16(at(Point16, ptrAdd(D.worldBlock2E6C, (i - 1) * 4)).y);
        }
        if ((!D.word_b80c) && (D.selectedWaypoint === i)) {
            colora = i16(15);
        }
        strcpy(D.messageBuf, D.strWaypoint);
        strcat(D.messageBuf, itoa(i + 1, D.digitBuf, 10));
        strcat(D.messageBuf, D.strWaypointSep);
        dist = i16(sub_c987(pxa - at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).x, pz - at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).y));
        strcat(D.messageBuf, itoa(dist >> 6, D.digitBuf, 10));
        strcat(D.messageBuf, D.strKm);
        drawMfdText(2, 0, ((__t) => (rowa = i16(__t + 1), __t))(rowa), D.messageBuf, colora);
        eta = i16(idiv(u16(dist), (((u16(D.ourSpeed)) > 2000 ? u16(D.ourSpeed) : 10800)) >> 6));
        fuelUse[i] = ((((D.word_3632 & 0x20 ? D.word_c5c8 : 0)) + (idiv(D.counter4Value * D.counter4Value, 1000))) * eta) * 5;
        strcpy(D.messageBuf, D.strEmpty);
        strcat(D.messageBuf, itoa(eta >> 2, D.digitBuf, 10));
        strcat(D.messageBuf, D.strMinEta);
        drawMfdText(2, 1, rowa, D.messageBuf, colora);
        if (i >= D.targetsDone) {
            te = u16(te + (eta << 3));
        }
        formatClock(te);
        drawMfdText(2, 13, ((__t) => (rowa = i16(__t + 1), __t))(rowa), D.messageBuf, colora);
    }
    drawFuelBar(10000, 0);
    fuelh = i16(D.counter3Source);
    for (i = i16(0); i < 4; i = i16(i + 1)) {
        if (i >= D.targetsDone) {
            drawFuelBar(fuelh, (i === D.targetsDone ? 15 : (i & 1 ? 3 : 11)));
            fuelh = i16(fuelh - fuelUse[i]);
        }
    }
    drawFuelBar(fuelh, 0x2f);
}

export function drawRoute(): void {
    let pz: number = 0;
    let pxa: number = 0;
    let i: number = 0;
    if (D.word_deda === 0) {
        pxa = i16(D.ourX);
        pz = i16(D.ourZ);
        setMfdColor(15);
        for (i = i16(D.targetsDone); i < 4; i = i16(i + 1)) {
            if (at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).x) {
                drawMapLine(pxa, pz, at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).x, at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).y);
                pxa = i16(at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).x);
                pz = i16(at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).y);
                setMfdColor(10);
            }
        }
    }
}

export function drawFuelBar(value: number = 0, color: number = 0): void {
    value = i16(value);
    color = i16(color);
    if ((value = i16(clampRange(value, 0, 10000))) > 0x86) {
        setMfdColor(color);
        sub_1001_024c((D.adiPage ? D.mfdPage2 : D.mfdPage1), 0xaa, 0xa4, (idiv(value, 0x87)) + 0xaa, 0xa7);
    }
}

export function formatClock(t: number = 0): void {
    t = u16(t);
    t = u16(t + D.word_9870);
    strcpy(D.messageBuf, D.strClockStart);
    appendTwoDigits(idiv(t, 1800));
    D.messageBuf[0] = D.messageBuf[0] + D.nightMission;
    D.messageBuf[1] = D.messageBuf[1] + ((D.nightMission ? 8 : 6));
    if (D.messageBuf[1] > 57) {
        D.messageBuf[1] = D.messageBuf[1] - 10;
        ++D.messageBuf[0];
    }
    strcat(D.messageBuf, D.strClockColon);
    appendTwoDigits(idiv(t, 30));
}

export function formatClockSeconds(t: number = 0): void {
    t = u16(t);
    t = u16(t + D.word_9870);
    strcpy(D.messageBuf, D.strClockStart2);
    appendTwoDigits(idiv(t, 1800));
    D.messageBuf[0] = D.messageBuf[0] + D.nightMission;
    D.messageBuf[1] = D.messageBuf[1] + ((D.nightMission ? 8 : 6));
    if (D.messageBuf[1] > 57) {
        D.messageBuf[1] = D.messageBuf[1] - 10;
        ++D.messageBuf[0];
    }
    strcat(D.messageBuf, D.strClockColon2);
    appendTwoDigits(idiv(t, 30));
    strcat(D.messageBuf, D.strClockColon3);
    appendTwoDigits(t * 2);
}

export function appendTwoDigits(n: number = 0): void {
    n = i16(n);
    if ((n = i16(n % 60)) < 10) {
        strcat(D.messageBuf, D.strZero);
    }
    strcat(D.messageBuf, itoa(n, D.digitBuf, 10));
}

export function drawStoresPage(): void {
    let color: number = 0;
    let n: number = 0;
    let i: number = 0;
    let y: number = 0;
    y = i16(0x70);
    color = i16(0x2f);
    n = i16((comm.gameData.field42 ? 2 : 4));
    drv_1ec(2, 0xa9, 0x6e, 1, 0xa9, 0x6e, 0x4d, 0x3c);
    for (i = i16(0); n > i; i = i16(i + 1)) {
        strcpy(D.messageBuf, D.strStoresCount);
        strcat(D.messageBuf, itoa(D.weaponBays[i].count, D.digitBuf, 10));
        drawStringActivePage2(D.messageBuf, 0xac, y + 6, color);
        strcpy(D.messageBuf, D.strStoresName);
        strcat(D.messageBuf, D.weapons[D.weaponBays[i].type].name);
        drawStringActivePage2(D.messageBuf, 0xac, y, color);
        y = i16(y + 0xf);
    }
}

export function saveMapArea(): void {
    let page: number = 0;
    page = i16(peek_i16((D.adiPage ? D.mfdPage2 : D.mfdPage1), 0));
    drv_1ec(page, 0x4a, 0x6e, peek_i16(D.mfdPage3, 0), 0x4a, 0x6e, 0x4d, 0x3c);
}

export function restoreMapArea(): void {
    let page: number = 0;
    page = i16(peek_i16((D.adiPage ? D.mfdPage2 : D.mfdPage1), 0));
    drv_1ec(peek_i16(D.mfdPage3, 0), 0x4a, 0x6e, page, 0x4a, 0x6e, 0x4d, 0x3c);
}

export function drawMissionPage(): void {
    let row: number = 0;
    let t: number = 0;
    let bufc = new Int8Array(24);
    clearMfd(2, row = i16(0));
    for (t = i16(0); t < 2; t = i16(t + 1)) {
        if (D.statusFlags & (0x4000 >> t)) {
            strcpy(D.messageBuf, (t ? D.strSecondary : D.strPrimary));
            strcat(D.messageBuf, D.strMission);
            drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.messageBuf, 0xf);
            drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.strCompleted, 0xf);
        } else {
            switch (D.missionTargets[t].unk0) {
            case 1:
                strcpy(D.messageBuf, D.strPhotograph);
                break;
            case 4:
                strcpy(D.messageBuf, D.strLandSupplies);
                break;
            case 3:
                strcpy(D.messageBuf, D.strDropSupplies);
                break;
            case 2:
                strcpy(D.messageBuf, D.strDestroyEnemy);
                break;
            case 5:
                strcpy(D.messageBuf, D.strHitFlyingTo);
                break;
            case 7:
                strcpy(D.messageBuf, D.strHitLeaving);
                break;
            case 6:
                strcpy(D.messageBuf, D.strPlaneReturning);
                break;
            case 8:
                strcpy(D.messageBuf, D.strDestroyPlane);
                break;
            }
            drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.messageBuf, (t === 0 ? 0x11 : 0x29));
            strcpy(D.messageBuf, D.objectNames[D.worldObjects[D.missionTargets[t].obj].name & 0x7f]);
            if (strlen(D.objectNames[D.worldObjects[D.missionTargets[t].obj].kind])) {
                strcat(D.messageBuf, D.strAt2);
                drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.messageBuf, (t === 0 ? 0x11 : 0x29));
                buildObjectShortName(D.missionTargets[t].obj);
                drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.messageBuf, (t === 0 ? 0x11 : 0x29));
            } else {
                drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.messageBuf, (t === 0 ? 0x11 : 0x29));
            }
            if (D.missionTargets[t].unk6 & 2) {
                formatClockSeconds(D.word_de88);
                strcpy(bufc, D.strBefore);
                strcat(bufc, D.messageBuf);
                if (D.missionTime > D.word_de88) {
                    strcpy(D.messageBuf, D.strTimeExpired);
                }
                drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), bufc, 7);
            }
        }
    }
    drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.strReturnTo, 10);
    buildObjectShortName(D.homeBase);
    drawMfdText(2, 1, ((__t) => (row = i16(__t + 1), __t))(row), D.messageBuf, 10);
}

export function doNothing5(): void {
}

export function drawIls(): void {
    let unusedj: number = 0;
    let dz: number = 0;
    let dx: number = 0;
    let bearing: number = 0;
    if (((!D.cockpitView) || D.byte_294b) || (D.worldObjects[D.approachObject].flags2 & 8)) {
        return;
    }
    dx = i16(D.worldObjects[D.approachObject].x - D.ourX);
    dz = i16(D.worldObjects[D.approachObject].z - D.ourZ);
    bearing = i16(sub_c9d6(dx, (sub_cb39(dz) * abs(dx)) - dz));
    if (dz < 0) {
        dz = i16(-dz);
    }
    if ((dz < 0x40) || (dz > 0xa00)) {
        return;
    }
    setMfdColor(D.ilsColor);
    D.blipX = clampRange((i8((bearing - D.ourHead) >> 8)) + 0x9f, 0x8b, 0xb5);
    drawScreenLine2(D.blipX, 0x27, D.blipX, 0x49);
    drawStringActivePage2(D.strIls, D.blipX - 6, 0x21, D.ilsColor);
    if (D.worldObjects[D.approachObject].flags2 & 2) {
        D.blipY = ((u16(D.ourAlt - 0x80)) >> 7) - ((abs(dz) - 0x18) >> 5);
    } else {
        D.blipY = ((u16(D.ourAlt)) >> 7) - ((abs(dz) - 0x38) >> 6);
    }
    D.blipY = clampRange(D.blipY, -0x10, 0x10) + 0x38;
    drawScreenLine2(0x8c, D.blipY, 0xb4, D.blipY);
}
