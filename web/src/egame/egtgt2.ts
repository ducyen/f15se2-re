/* Translated from egtgt2.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileObject } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { findNearestTileObject } from './eg3dmap';
import { fixedMulQ14 } from './eg3dmath';
import { computeBearing, rangeApprox } from './egmath';
import { abs } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function projectWorldToHud(worldX: number = 0, worldY: number = 0, worldZ: number = 0): void {
    worldX = i16(worldX);
    worldY = i16(worldY);
    worldZ = i16(worldZ);
    let relX: number = 0;
    let camX: number = 0;
    let relY: number = 0;
    let camY: number = 0;
    let relZ: number = 0;
    let camDepth: number = 0;
    relX = i16(D.g_viewX_ - worldX);
    relY = i16(worldY - D.g_viewY_);
    relZ = i16((worldZ - D.g_viewZ) >> 5);
    if (D.g_viewMode & 0x80) {
        relX = i16(relX - (i16((D.g_ViewX - D.g_camEyeX) >> 5)));
        relY = i16(relY - (i16((D.g_ViewY - D.g_camEyeY) >> 5)));
        relZ = i16(relZ - (i16((-((u16(D.g_viewZ)) - (D.g_camEyeZ))) >> 5)));
    }
    camX = i32(rotateVectorComponent(0, relX, relY, relZ));
    camY = i32(rotateVectorComponent(1, relX, relY, relZ));
    camDepth = i32(rotateVectorComponent(2, relX, relY, relZ));
    if (camDepth >= 0) {
        D.vtxScratch.vproj.x.lo = -1;
        return;
    }
    if (D.g_halfScaleRender) {
        camX = i32(camX >> 1);
        camY = i32(camY >> 1);
    }
    if (((-camDepth) < camX) || (camX < camDepth)) {
        D.vtxScratch.vproj.x.lo = -1;
        return;
    }
    D.vtxScratch.vproj.x.lo = (i16(idiv(camX << 8, camDepth))) + 160;
    D.vtxScratch.vproj.y.lo = i16(idiv(camY << 8, camDepth));
    D.vtxScratch.vproj.y.lo = D.vtxScratch.vproj.y.lo - ((D.vtxScratch.vproj.y.lo >> 1) >> 1);
    D.vtxScratch.vproj.y.lo = D.vtxScratch.vproj.y.lo + ((peek_i16(D.g_pageFront, (8) * 2) === 199 ? 100 : 56));
    D.g_projDepth = i16(camDepth >> 3);
    if ((D.vtxScratch.vproj.x.lo < 0) || (D.vtxScratch.vproj.x.lo > 319)) {
        D.g_offscreenProjX = D.vtxScratch.vproj.x.lo;
        D.vtxScratch.vproj.x.lo = -1;
    }
    if ((D.vtxScratch.vproj.y.lo < 0) || (peek_i16(D.g_pageFront, (8) * 2) < D.vtxScratch.vproj.y.lo)) {
        D.g_offscreenProjX = D.vtxScratch.vproj.x.lo;
        D.vtxScratch.vproj.x.lo = -1;
    }
}

export function rotateVectorComponent(axis: number = 0, vecX: number = 0, vecY: number = 0, vecZ: number = 0): number {
    axis = i16(axis);
    vecX = i16(vecX);
    vecY = i16(vecY);
    vecZ = i16(vecZ);
    let sum: number = 0;
    sum = i32(fixedMulQ14(D.g_camRotMatrix[axis], vecX));
    sum = i32(sum + (fixedMulQ14(D.g_camRotMatrix[3 + axis], vecZ)));
    sum = i32(sum + (fixedMulQ14(D.g_camRotMatrix[6 + axis], vecY)));
    return sum;
}

export function findWaypointEntry(mapX: number = 0, mapY: number = 0): number {
    mapX = i16(mapX);
    mapY = i16(mapY);
    let idx: number = 0;
    if (D.g_nearestTileObj = findNearestTileObject((mapX) << 5, (0x8000 - (mapY)) << 5)) {
        mapX = i16(at(TileObject, D.g_nearestTileObj).x >> 5);
        mapY = i16(-((i16(at(TileObject, D.g_nearestTileObj).y >> 5)) - 0x8000));
        for (idx = i16(1); idx < D.g_planeCount; idx = i16(idx + 1)) {
            if ((D.g_planeTable.planes[idx].mapX === mapX) && (D.g_planeTable.planes[idx].mapY === mapY)) {
                return i16(idx);
            }
        }
        D.g_planeTable.planes[0].mapX = mapX;
        D.g_planeTable.planes[0].mapY = mapY;
        D.g_planeTable.planes[0].nameIndex = at(TileObject, D.g_nearestTileObj).id + 0x100;
        if (D.g_smokeSourceIdx === 0) {
            D.g_smokeSourceIdx = -1;
        }
        return i16(0);
    } else {
        return i16(-1);
    }
}

export function computeMapTargetRange(targetIdx: number = 0): number {
    targetIdx = i16(targetIdx);
    return i16(computeTargetBearing(D.g_planeTable.planes[targetIdx].mapX, D.g_planeTable.planes[targetIdx].mapY, 1));
}

export function computeSimObjectRange(objIdx: number = 0): number {
    objIdx = i16(objIdx);
    return i16(computeTargetBearing(D.g_simObjects[objIdx].posX, D.g_simObjects[objIdx].posY, 0));
}

export function computeTargetBearing(targetX: number = 0, targetY: number = 0, wantBearing: number = 0): number {
    targetX = i16(targetX);
    targetY = i16(targetY);
    wantBearing = i16(wantBearing);
    let dx: number = 0;
    let dy: number = 0;
    dx = i16(D.g_viewX_ - targetX);
    dy = i16(D.g_viewY_ - targetY);
    if (wantBearing !== 0) {
        D.g_targetBearing = computeBearing(-dx, dy);
    }
    D.g_targetRange = rangeApprox(dx, dy);
    return i16(D.g_targetRange);
}

export function computeLoftAngle(): number {
    return i16((i16(idiv(u32((0x4000 - abs(D.g_ourPitch)) << 12), u16(D.g_viewZ + 0x1000)))) - 0x4000);
}

export function getTargetSymbol(wpIdx: number = 0): number {
    wpIdx = i16(wpIdx);
    if (D.g_planeTable.planes[wpIdx].flags & 0x80) {
        return i16(((isTargetOverWater(wpIdx) ? i8(D.g_waterTargetId[0]) : i8(D.g_landTargetId[0]))) + 0x100);
    }
    return i16(D.g_planeTable.planes[wpIdx].nameIndex);
}

export function isTargetOverWater(wpIdx: number = 0): number {
    wpIdx = i16(wpIdx);
    let category: number = 0;
    category = i16(peek_i8(D.g_shapeTargetCategory, D.g_planeTable.planes[wpIdx].nameIndex & 0x7f) & 0xf);
    return i16((((category === 12) || (category === 9)) || (category === 11) ? 1 : 0));
}
