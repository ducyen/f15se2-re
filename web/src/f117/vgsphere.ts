/* Translated from vgsphere.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { blitSprite } from './vgmfd';
import { drawFlatHorizon, drawPolygonOutline, drv_188, drv_19c, drv_1ec, drv_250, fixedMulQ14, sub_1001_024c } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function drawProjectionSphere(sky: any = 0): void {
    let ringRad: number = 0;
    let facePts = new Int16Array(8);
    let foreY = new Int16Array(17);
    let foreX = new Int16Array(17);
    let rearYa = new Int16Array(17);
    let bandColor: number = 0;
    let rearX = new Int16Array(17);
    let ringIx: number = 0;
    let radiusScale: number = 0;
    bandColor = i16(0);
    D.sphereTiltZ = -D.spherePitch;
    D.savedSphereRoll = D.sphereRoll;
    D.savedSphereRadius = D.sphereRadius;
    D.savedSphereDistZ = D.sphereDistZ;
    if ((i8(D.detailLevel)) < 3) {
        drawFlatHorizon(peek_i16(sky, (2) * 2));
        return;
    }
    if ((D.word_4360 !== 0) && (D.word_43b2 !== 0)) {
        bandColor = i16(1);
    }
    for (ringIx = i16(0); ringIx < 16; ringIx = i16(ringIx + 1)) {
        D.sphereRingRadii[ringIx] = D.sphereRingTable[ringIx];
    }
    radiusScale = i16(i16(idiv((D.sphereRadius) << 8, (D.sphereDistZ < 0x200 ? 0x200 : D.sphereDistZ))));
    if (D.extraScaleShift !== 0) {
        radiusScale = i16(radiusScale << D.extraScaleShift);
    }
    if (D.byte_294b !== 0) {
        radiusScale = i16(radiusScale >> 1);
    }
    let i: number = 0;
    let j: number = 0;
    for (ringIx = i16(0); ringIx < 17; ringIx = i16(ringIx + 1)) {
        if (ringIx < 16) {
            ringRad = i16(D.sphereRingRadii[ringIx] + radiusScale);
        } else {
            ringRad = i16(0x5848);
        }
        i = i16(fixedMulQ14(-0x5848, D.sphereRoll));
        j = i16(fixedMulQ14(ringRad, D.sphereTiltZ));
        rearX[ringIx] = (D.viewCenterX - j) + i;
        foreX[ringIx] = (D.viewCenterX - j) - i;
        i = i16(fixedMulQ14(ringRad, D.sphereRoll));
        j = i16(fixedMulQ14(-0x5848, D.sphereTiltZ));
        rearYa[ringIx] = ((((i + j) >> 2) - j) - i) + D.viewCenterY;
        foreY[ringIx] = ((((i - j) >> 2) - i) + D.viewCenterY) + j;
    }
    for (ringIx = i16(0); ringIx < 16; ringIx = i16(ringIx + 1)) {
        facePts[0] = rearX[ringIx];
        facePts[1] = rearYa[ringIx];
        facePts[2] = foreX[ringIx];
        facePts[3] = foreY[ringIx];
        facePts[4] = foreX[ringIx + 1];
        facePts[5] = foreY[ringIx + 1];
        facePts[6] = rearX[ringIx + 1];
        facePts[7] = rearYa[ringIx + 1];
        drawPolygonOutline(sky, 4, facePts, (bandColor ? 0x88 : ringIx + 0x80));
    }
    D.sphereRingRadii[0] = idiv(D.viewPosZ, 0x200);
    for (ringIx = i16(1); ringIx < 16; ringIx = i16(ringIx + 1)) {
        D.sphereRingRadii[ringIx] = (idiv(D.viewPosZ, (16 - ringIx) << 5)) - D.sphereRingRadii[0];
    }
    i = 0;
    j = 0;
    for (ringIx = i16(D.sphereRingRadii[0] = 0); ringIx < 17; ringIx = i16(ringIx + 1)) {
        if (ringIx < 16) {
            ringRad = i16(radiusScale - D.sphereRingRadii[ringIx]);
        } else {
            ringRad = i16(-0x5848);
        }
        i = i16(fixedMulQ14(-0x5848, D.sphereRoll));
        j = i16(fixedMulQ14(ringRad, D.sphereTiltZ));
        rearX[ringIx] = (D.viewCenterX - j) + i;
        foreX[ringIx] = (D.viewCenterX - j) - i;
        i = i16(fixedMulQ14(ringRad, D.sphereRoll));
        j = i16(fixedMulQ14(-0x5848, D.sphereTiltZ));
        rearYa[ringIx] = ((((i + j) >> 2) - j) - i) + D.viewCenterY;
        foreY[ringIx] = ((((i - j) >> 2) - i) + D.viewCenterY) + j;
    }
    for (ringIx = i16(0); ringIx < 16; ringIx = i16(ringIx + 1)) {
        facePts[0] = rearX[ringIx];
        facePts[1] = rearYa[ringIx];
        facePts[2] = foreX[ringIx];
        facePts[3] = foreY[ringIx];
        facePts[4] = foreX[ringIx + 1];
        facePts[5] = foreY[ringIx + 1];
        facePts[6] = rearX[ringIx + 1];
        facePts[7] = rearYa[ringIx + 1];
        drawPolygonOutline(sky, 4, facePts, (bandColor ? 0x7c : ringIx + 0x70));
    }
}

export function drawAttitudeBall(): void {
    let radiusScale: number = 0;
    let ringIx: number = 0;
    let rearX = new Int16Array(2);
    let rearY = new Int16Array(2);
    let foreX = new Int16Array(2);
    let foreY = new Int16Array(2);
    let facePts = new Int16Array(8);
    let ringRad: number = 0;
    let i: number = 0;
    let j: number = 0;
    drv_19c(drv_250(0x109, 0x8c));
    D.clipMaxX = 0x20;
    D.clipMaxY = 0x1c;
    poke_i16(D.adiCtx, 0, D.adiPage);
    poke_i16(D.adiCtx, (2) * 2, 9);
    sub_1001_024c(D.adiCtx, 0, 0, 0x20, 0x1c);
    radiusScale = i16(i16(idiv((D.savedSphereRadius) << 4, (D.savedSphereDistZ < 0x20 ? 0x20 : D.savedSphereDistZ))));
    for (ringIx = i16(0); ringIx < 2; ringIx = i16(ringIx + 1)) {
        if (ringIx === 0) {
            ringRad = i16(radiusScale);
        } else {
            ringRad = i16(-0x5848);
        }
        i = i16(fixedMulQ14(-0x5848, D.savedSphereRoll));
        j = i16(fixedMulQ14(ringRad, D.sphereTiltZ));
        rearX[ringIx] = (i - j) + 0x10;
        foreX[ringIx] = (0x10 - j) - i;
        i = i16(fixedMulQ14(ringRad, D.savedSphereRoll));
        j = i16(fixedMulQ14(-0x5848, D.sphereTiltZ));
        rearY[ringIx] = ((((i + j) >> 2) - j) - i) + 0xe;
        foreY[ringIx] = ((((i - j) >> 2) - i) + j) + 0xe;
    }
    facePts[0] = rearX[0];
    facePts[1] = rearY[0];
    facePts[2] = foreX[0];
    facePts[3] = foreY[0];
    facePts[4] = foreX[1];
    facePts[5] = foreY[1];
    facePts[6] = rearX[1];
    facePts[7] = rearY[1];
    drawPolygonOutline(D.adiCtx, 4, facePts, 1);
    D.clipMaxX = 0x13f;
    D.clipMaxY = 0xc7;
    drv_19c(0);
    blitSprite(0x109, 0x8a, 0x11c, 0x21, 0x21, 0x21, 0);
    drv_1ec(D.adiPage, 0x109, 0x8c, 1 - D.adiPage, 0x109, 0x8c, 0x20, 0x1c);
}

export function drawGroundBands(y: number = 0): void {
    y = i16(y);
    let pts = new Int16Array(8);
    let edge: number = 0;
    let ringIx: number = 0;
    let donej: number = 0;
    edge = i16(y);
    pts[0] = pts[6] = 0xa9;
    pts[2] = pts[4] = 0xf5;
    for (ringIx = i16(donej = i16(0)); ringIx < 16; ringIx = i16(ringIx + 1)) {
        edge = i16(y - D.sphereRingTable[ringIx + 1]);
        if (edge <= 0x6e) {
            edge = i16(0x6e);
            donej = i16(1);
        }
        pts[1] = pts[3] = edge;
        pts[5] = pts[7] = y - D.sphereRingTable[ringIx];
        drawPolygonOutline(D.adiCtx, 4, pts, ringIx + 0x80);
        if (donej) {
            break;
        }
    }
}

export function drawSkyBands(y: number = 0, mode: number = 0): void {
    y = i16(y);
    mode = i16(mode);
    let pts = new Int16Array(8);
    let edge: number = 0;
    let basef: number = 0;
    let ringIx: number = 0;
    let donej: number = 0;
    basef = i16(0x70);
    donej = i16(0);
    if (mode === 1) {
        basef = i16(0xf0);
    }
    edge = i16(y);
    pts[0] = pts[6] = 0xa9;
    pts[2] = pts[4] = 0xf5;
    for (ringIx = i16(0); ringIx < 16; ringIx = i16(ringIx + 1)) {
        edge = i16(D.sphereRingTable[ringIx + 1] + y);
        if (edge >= 0xa9) {
            edge = i16(0xa9);
            donej = i16(1);
        }
        pts[1] = pts[3] = edge;
        pts[5] = pts[7] = D.sphereRingTable[ringIx] + y;
        drawPolygonOutline(D.adiCtx, 4, pts, ringIx + basef);
        if (donej) {
            break;
        }
    }
}

export function drawViewSprite(x: number = 0, y: number = 0, size: number = 0, idx: number = 0): void {
    x = i16(x);
    y = i16(y);
    size = i16(size);
    idx = i16(idx);
    let height: number = 0;
    height = i16(size - (size >> 2));
    drv_188((D.word_348 !== 0 ? D.altViewParams : D.viewParams), x - (idiv(size, 2)), y - (idiv(height, 2)), size, height, D.viewSprites[idx]);
}

export function drawMapSprite(x: number = 0, y: number = 0, size: number = 0, idx: number = 0): void {
    x = i16(x);
    y = i16(y);
    size = i16(size);
    idx = i16(idx);
    let height: number = 0;
    height = i16(size - (size >> 2));
    drv_188(D.viewParams, x - (idiv(size, 2)), y - (idiv(height, 2)), size, height, D.mapSprites[idx]);
}

export function drawAltSprite(x: number = 0, y: number = 0, size: number = 0, idx: number = 0): void {
    x = i16(x);
    y = i16(y);
    size = i16(size);
    idx = i16(idx);
    let height: number = 0;
    height = i16(size - (size >> 2));
    drv_188(D.altViewParams, x - (idiv(size, 2)), y - (idiv(height, 2)), size, height, D.mapSprites[idx]);
}
