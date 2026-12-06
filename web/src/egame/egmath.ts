/* Translated from egmath.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { host } from './host';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { setViewPosition } from './eg3dcam';
import { printError, strcpyFromDot } from './eg3dload';
import { rasterize3DWorld, setup3DTransform } from './eg3dmap';
import { fixedMulQ14, shiftLongLeftInPlace, shiftLongRightInPlace, sine } from './eg3dmath';
import { drawStringActivePage } from './egtacmap';
import { FP_OFF, FP_SEG, X, abs, fclose, fillSpanRect, fopen, fread, getTimeOfDay, itoa, labs, misc_readJoystick, movedata, projectSceneObject, rand, segread, srand, strcat, strcpy, uintptr_t, memcpy } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function load15Flt3d3(): void {
    let bytesLeft: number = 0;
    let chunkSize: number = 0;
    let dest: any = 0;
    strcpyFromDot(D.a15flt_xxx, ".3D3");
    D.fileHandle = fopen(D.a15flt_xxx, "rb");
    if (D.fileHandle === 0) {
        printError("Open Error on *.3D3");
        return;
    }
    fread(ADDR.flt15HeaderWord, 2, 1, D.fileHandle);
    fread(ADDR.flt15_size, 2, 1, D.fileHandle);
    fread(D.flt15_buf1, 2, D.flt15_size, D.fileHandle);
    const lenBuf = new Int16Array(1);
    fread(lenBuf, 2, 1, D.fileHandle);
    bytesLeft = lenBuf[0];
    dest = 0xadd4; // g_aircraftModels: offset in the model segment
    while (bytesLeft > 0) {
        chunkSize = i16((bytesLeft <= 0x800 ? bytesLeft : 0x800));
        fread(D.flt15_buf2, 1, chunkSize, D.fileHandle);
        X.g_world3dData.set(D.flt15_buf2.subarray(0, Math.min(chunkSize, 0x10000 - dest)), dest);
        bytesLeft = i16(bytesLeft - 0x800);
        dest = (dest + 0x800) & 0xffff;
    }
    fclose(D.fileHandle);
}

export function drawWorldObject(shapeId: number = 0, worldX: number = 0, worldY: number = 0, altitude: number = 0, objYaw: number = 0, objPitch: number = 0, objRoll: number = 0, scaleShift: number = 0): void {
    shapeId = i16(shapeId);
    altitude = i16(altitude);
    objYaw = i16(objYaw);
    objPitch = i16(objPitch);
    objRoll = i16(objRoll);
    scaleShift = i16(scaleShift);
    let drawPg: any = 0;
    let dataOff: number = 0;
    let relX: number = 0;
    let relY: number = 0;
    let altDiff: number = 0;
    let shiftAmt: number = 0;
    dataOff = i16(shapeDataOffset(shapeId));
    drawPg = (D.g_drawPage === 0 ? D.g_pageFront : D.g_pageBack);
    relX = i32(worldX - D.g_ViewX);
    relY = i32((worldY + D.g_ViewY) - 0x1000000);
    altDiff = i16(altitude - D.g_viewZ);
    if ((D.g_viewMode & 0x80) !== 0) {
        relX = i32(relX + (D.g_ViewX - D.g_camEyeX));
        relY = i32(relY + (D.g_camEyeY - D.g_ViewY));
        altDiff = i16(altDiff + (D.g_viewZ - D.g_camEyeZ));
    }
    scaleShift = i16((D.g_halfScaleRender !== 0 ? scaleShift - 2 : scaleShift - 3));
    if (scaleShift > 0) {
        relX = i32(relX * 2 ** scaleShift);
        relY = i32(relY * 2 ** scaleShift);
        altDiff = i16(altDiff << (i8(scaleShift)));
    }
    if (scaleShift < 0) {
        shiftAmt = (shiftAmt & ~0xff) | ((-scaleShift) & 0xff);
        relX = relX >> (shiftAmt & 0xff);
        relY = relY >> (shiftAmt & 0xff);
        altDiff = i16(altDiff >> (i8(shiftAmt)));
    }
    if ((labs(relX)) < (0x7fff)) {
        if ((labs(relY)) < (0x7fff)) {
            setViewPosition(0, 0, -altDiff);
            D.g_curLod = 1;
            host.objScale = 2 ** -scaleShift;
            projectSceneObject(dataOff, -objYaw, objPitch, objRoll, i16(relX), -(i16(relY)), ((altitude !== 0) ? 1 : 0));
            host.objScale = 1;
        }
    }
}

export function drawTargetView(shapeId: number = 0, worldX: number = 0, worldY: number = 0, altitude: number = 0, objYaw: number = 0, objPitch: number = 0, objRoll: number = 0, mode: number = 0, shift: number = 0): void {
    shapeId = i16(shapeId);
    worldX = i16(worldX);
    worldY = i16(worldY);
    altitude = i16(altitude);
    objYaw = i16(objYaw);
    objPitch = i16(objPitch);
    objRoll = i16(objRoll);
    mode = i16(mode);
    shift = i16(shift);
    let unused: number = 0;
    let horizonY: number = 0;
    let bearing: number = 0;
    let range: number = 0;
    let pitchDelta: number = 0;
    let category: number = 0;
    let pitch: number = 0;
    let dataOff: number = 0;
    let colorIdx: number = 0;
    let radius: number = 0;
    let bearingDelta: number = 0;
    let relX: number = 0;
    let relY: number = 0;
    let relZ: number = 0;
    let categoryLow: number = 0;
    D.g_targetInHudFlag = 1;
    if ((((mode === 1) && (D.g_detailLevel === 0)) && ((i8(D.gfxModeUnset)) !== 0)) && ((D.frameTick & 3) !== 0)) {
        return;
    }
    dataOff = i16(shapeDataOffset(shapeId));
    if (D.g_drawPage === 0) {
        poke_i16(D.g_targetViewParams, 0, 0);
    } else {
        poke_i16(D.g_targetViewParams, 0, 1);
    }
    if (mode < 2) {
        D.g_trkRoll = 0;
        relX = i16(worldX - D.g_viewX_);
        relY = i16(worldY - D.g_viewY_);
        relZ = i16((altitude - D.g_viewZ) >> 5);
        bearing = i16(computeBearing(relX, -relY));
        pitch = i16(computeBearing(relZ, rangeApprox(relX, relY)));
        range = i16(rangeApprox(relZ, rangeApprox(relX, relY)));
        if (mode === 1) {
            D.g_trkRange = range;
            D.g_trkSize = (range >> 4) + 400;
            D.g_trkScale = idiv(D.g_trkSize << 5, range + 1);
            range = i16(D.g_trkSize << 2);
            D.g_trkBearing = bearing;
            D.g_trkPitch = pitch;
        } else {
            D.g_trkScale = idiv(D.g_trkRange << 5, range + 1);
            if (D.g_trkScale > 0x100) {
                D.g_trkScale = 0x100;
            }
            if (D.g_trkScale < 4) {
                D.g_trkScale = 4;
            }
            bearingDelta = i16(((bearing - D.g_trkBearing) >> 5) * D.g_trkScale);
            pitchDelta = i16(((pitch - D.g_trkPitch) >> 5) * D.g_trkScale);
            if (abs(bearingDelta) > 0x1000) {
                return;
            }
            if (abs(pitchDelta) > 0x1000) {
                return;
            }
            bearing = i16((bearingDelta << 2) + D.g_trkBearing);
            pitch = i16((pitchDelta << 2) + D.g_trkPitch);
            range = i16((idiv(D.g_trkSize << 5, D.g_trkScale)) << 2);
        }
        radius = i16(cosMul(pitch, range));
        D.g_extraScaleShift = 2;
        if (shift < 0) {
            D.g_extraScaleShift = u8(shift + 2);
            shift = i16(0);
        }
        relX = i16(sinMul(bearing, radius) >> (i8(shift)));
        relY = i16((-cosMul(bearing, radius)) >> (i8(shift)));
        relZ = i16(sinMul(pitch, range) >> (i8(shift)));
    } else {
        relX = i16((worldX - D.g_viewX_) << 4);
        relY = i16((worldY - D.g_viewY_) << 4);
        relZ = i16((altitude - D.g_viewZ) >> 1);
        D.g_trkBearing = D.g_ourHead;
        D.g_trkPitch = D.g_extViewPitch;
        D.g_trkRoll = D.g_ourRoll;
        D.g_trkScale = 0x20;
        D.g_extraScaleShift = 2;
    }
    if ((mode === 1) || (mode === 3)) {
        horizonY = i16((i16(((D.g_trkScale) * (D.g_trkPitch >> 2)) >> 5)) + 156);
        if ((horizonY < 128) || (D.g_trkPitch < (0xe800))) {
            horizonY = i16(128);
        }
        if ((horizonY > 184) || (D.g_trkPitch > 0x1800)) {
            horizonY = i16(184);
        }
        poke_i16(ptrAdd(D.g_targetViewParams, (2) * 2), 0, D.colorLut[3]);
        if (horizonY !== 128) {
            fillSpanRect(D.g_targetViewParams, 232, 128, 304, horizonY);
        }
        colorIdx = i16(peek_u8(X.g_world3dData, 0x2f));
        category = i16(i8(D.g_shapeTargetCategory[shapeId & 0x7f]));
        if (category & 0x10) {
            colorIdx = i16(8);
        }
        categoryLow = i8(i8(category & 0xf));
        if (((categoryLow === 12) || (categoryLow === 9)) || (categoryLow === 11)) {
            colorIdx = i16(1);
        }
        poke_i16(ptrAdd(D.g_targetViewParams, (2) * 2), 0, D.colorLut[colorIdx]);
        if (horizonY !== 184) {
            fillSpanRect(D.g_targetViewParams, 232, horizonY, 304, 184);
        }
    }
    D.g_offscreenRender = 1;
    setup3DTransform(D.g_targetViewParams, -D.g_trkBearing, D.g_trkPitch, D.g_trkRoll, 0, 0, 0, 0);
    projectSceneObject(dataOff & 0xffff, -objYaw, objPitch, objRoll, relX, -relY, relZ);
    rasterize3DWorld();
    D.g_offscreenRender = 0;
    if (mode === 1) {
        strcpy(D.strBuf, "BRG ");
        strcat(D.strBuf, itoa(idiv(u16(D.g_trkBearing), 0xb6), D.g_itoaScratch, 10));
        drawStringActivePage(D.strBuf, 248, 176, 0xf);
    }
    D.g_extraScaleShift = 0;
}

export function shapeDataOffset(shapeId: number = 0): number {
    shapeId = i16(shapeId);
    if (shapeId & 0x100) {
        return i16(D.buf3d3[shapeId & 0x7f]);
    }
    return i16(0xadd4 + peek_i16(D.flt15_buf1, shapeId * 2));
}

export function clampRange(value: number = 0, minVal: number = 0, maxVal: number = 0): number {
    value = i16(value);
    minVal = i16(minVal);
    maxVal = i16(maxVal);
    if (value > maxVal) {
        return i16(maxVal);
    }
    if (value >= minVal) {
        return i16(value);
    }
    if (value <= -16384) {
        return i16(maxVal);
    }
    return i16(minVal);
}

export function clampValue(value: number = 0, minVal: number = 0, maxVal: number = 0): number {
    value = i16(value);
    minVal = i16(minVal);
    maxVal = i16(maxVal);
    if (value > maxVal) {
        return i16(maxVal);
    }
    if (value < minVal) {
        return i16(minVal);
    }
    return i16(value);
}

export function rangeApprox(deltaX: number = 0, deltaY: number = 0): number {
    deltaX = i16(deltaX);
    deltaY = i16(deltaY);
    let dist: number = 0;
    deltaX = i16(abs(deltaX));
    deltaY = i16(abs(deltaY));
    if (deltaX > deltaY) {
        dist = i32((deltaY >> 1) + (deltaX));
    } else {
        dist = i32((deltaX >> 1) + (deltaY));
    }
    if (dist > 0x7fff) {
        dist = i32(0x7fff);
    }
    return i16(i16(dist));
}

export function computeBearing(deltaX: number = 0, deltaY: number = 0): number {
    deltaX = i16(deltaX);
    deltaY = i16(deltaY);
    let angle: number = 0;
    let result: number = 0;
    let numer: number = 0;
    let denom: number = 0;
    let swapped: number = 0;
    let ratio: number = 0;
    if (deltaX === 0) {
        if (deltaY > 0) {
            return i16(0);
        }
        return i16(0x8000);
    }
    if (deltaY === 0) {
        if (deltaX > 0) {
            return i16(0x4000);
        }
        return i16(0xc000);
    }
    if (abs(deltaX) > abs(deltaY)) {
        numer = i32((abs(deltaY)) << 0xe);
        denom = i16(abs(deltaX));
        swapped = i16(1);
    } else {
        numer = i32((abs(deltaX)) << 0xe);
        denom = i16(abs(deltaY));
        swapped = i16(0);
    }
    ratio = i16(idiv(numer, denom));
    angle = i16(((0x2800 - (((abs(0x1333 - ratio)) * 0xb00) >> 0xe)) * (ratio)) >> 0xe);
    if (deltaX > 0) {
        if (deltaY > 0) {
            result = i16((swapped ? 0x4000 - angle : angle));
        } else {
            result = i16((swapped ? angle + 0x4000 : 0x8000 - angle));
        }
    } else {
        if (deltaY > 0) {
            result = i16((swapped ? angle + 0xc000 : -angle));
        } else {
            result = i16((swapped ? 0xc000 - angle : angle + 0x8000));
        }
    }
    return i16(result);
}

export function sinMul(angle: number = 0, value: number = 0): number {
    angle = i16(angle);
    value = i16(value);
    return i16(fixedMulQ14(sine(angle), value));
}

export function cosMul(angle: number = 0, value: number = 0): number {
    angle = i16(angle);
    value = i16(value);
    return i16(sinMul(angle + 16384, value));
}

export function signOf(value: number = 0): number {
    value = i16(value);
    if (value === 0) {
        return i16(0);
    }
    if (value > 0) {
        return i16(1);
    }
    return i16(-1);
}

export function seedRng(): void {
    if (D.g_inputDisabled === 0) {
        D.g_rngSeed = getTimeOfDay();
    }
    srand(D.g_rngSeed);
}

export function randomRange(maxVal: number = 0): number {
    maxVal = i16(maxVal);
    return i16(i16(((rand()) * (maxVal)) >> 15));
}

export function readAxisInput(axisIdx: number = 0): number {
    axisIdx = i16(axisIdx);
    let value: number = 0;
    if (D.g_inputDisabled) {
        value = i16(0);
    } else {
        value = i16(((comm.commData.setupUseJoy ? misc_readJoystick(axisIdx) : 0)) + D.g_axisInputAccum[axisIdx]);
    }
    return i16(value);
}
