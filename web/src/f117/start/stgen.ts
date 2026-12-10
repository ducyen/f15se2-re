/* Translated from stgen.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, NearestTerrain, WorldObject } from './stdata.generated';
import { farPtr } from '../farmem';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { randomInt } from './stmisc';
import { runGenerator } from './strgen';
import { findNearestTerrain, findTerrainOfType, parseGrid, parseTerrain } from './stterr';
import { FP_OFF, FP_SEG, abs, fclose, fopen, fread, movedata, strcpy } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function missionGenerate(): void {
    let obj: any = 0;
    let j: number = 0;
    let i: number = 0;
    let bufc = new Int8Array(20);
    D.savedField3e = comm.gameData.field3e;
    D.savedTheater = comm.gameData.theater;
    D.savedField3a = comm.gameData.field3a;
    loadTheater(D.theaterFiles[comm.gameData.theater]);
    runGenerator();
    D.commField38 = comm.commData.weaponType[0];
    D.commField3a = comm.commData.weaponType[1];
    D.commField3c = comm.commData.weaponType[2];
    D.commField3e = comm.commData.weaponType[3];
    D.terrainHasFlag10 = 0;
    for (i = i16(0); i < 16; i = i16(i + 1)) {
        for (j = i16(0); j < 16; j = i16(j + 1)) {
            if (D.terrainGrid[(i) * 16 + j] & 0x10) {
                D.terrainHasFlag10 = 1;
            }
        }
    }
    for (obj = D.worldObjects, i = i16(0); i <= D.readItemSize; i = i16(i + 1), obj = ptrAdd(obj, +16)) {
        at(WorldObject, obj).targetFlags = at(WorldObject, obj).targetFlags & (~0xc0);
    }
    i = i16(randomInt(3));
    while (i !== 0) {
        j = i16(randomInt(D.readItemSize));
        obj = D.worldObjects[j];
        if (((((j !== D.targets[0].targetIdx) && (j !== D.targets[1].targetIdx)) && (at(WorldObject, obj).unitType !== 0)) && ((at(WorldObject, obj).targetFlags & 0x400) === 0)) && ((at(WorldObject, obj).targetFlags & 0x100) === 0)) {
            at(WorldObject, obj).targetFlags = at(WorldObject, obj).targetFlags | 0x40;
            i = i16(i - 1);
        }
    }
    for (obj = D.worldObjects, i = i16(0); i <= D.readItemSize; i = i16(i + 1), obj = ptrAdd(obj, +16)) {
        if ((at(WorldObject, obj).targetFlags & 0x40) && (randomInt(3) === 0)) {
            at(WorldObject, obj).targetFlags = at(WorldObject, obj).targetFlags | 0x80;
            at(WorldObject, obj).unitType = 0;
        }
    }
}

export function findOrPlaceItem(wx: number = 0, wy: number = 0, slot: number = 0): number {
    wx = i16(wx);
    wy = i16(wy);
    slot = i16(slot);
    let i: number = 0;
    let nearest: any = 0;
    if ((nearest = findNearestTerrain((wx) << 5, (0x8000 - (wy)) << 5)) !== 0) {
        wx = i16(at(NearestTerrain, nearest).worldX >> 5);
        wy = i16(-((at(NearestTerrain, nearest).worldY >> 5) - 0x8000));
        for (i = i16(3); D.readItemSize > i; i = i16(i + 1)) {
            if ((wx === D.worldObjects[i].x_coord) && (wy === D.worldObjects[i].y_coord)) {
                return i16(i);
            }
        }
        D.worldObjects[slot].x_coord = wx;
        D.worldObjects[slot].y_coord = wy;
        D.worldObjects[slot].objectIdx = at(NearestTerrain, nearest).objectType + 0x100;
        return i16(slot);
    }
    return i16(-1);
}

export function placeTerrainItem(slot: number = 0, type: number = 0): number {
    slot = i16(slot);
    type = i8(type);
    let nearest: any = 0;
    let i: number = 0;
    let x: number = 0;
    let y: number = 0;
    if ((nearest = findTerrainOfType(type)) !== 0) {
        x = i16(at(NearestTerrain, nearest).worldX >> 5);
        y = i16(-((at(NearestTerrain, nearest).worldY >> 5) - 0x8000));
        for (i = i16(3); i < D.readItemSize; i = i16(i + 1)) {
            if ((x === D.worldObjects[i].x_coord) && (y === D.worldObjects[i].y_coord)) {
                return i16(i);
            }
        }
        D.worldObjects[slot].x_coord = x;
        D.worldObjects[slot].y_coord = y;
        D.worldObjects[slot].objectIdx = at(NearestTerrain, nearest).objectType + 0x100;
        return i16(slot);
    }
    return i16(-1);
}

export function pickWeapon(kind: number = 0): number {
    kind = i16(kind);
    let count: number = 0;
    let i: number = 0;
    let listd = new Uint8Array(16);
    let bestb: number = 0;
    count = i16(0);
    bestb = u8(0);
    if (comm.gameData.field42) {
        i = u16(2);
    } else {
        i = u16(0);
    }
    for (; i < 16; i = u16(i + 1)) {
        if (D.weaponUnavail[i] === 0) {
            if (D.weaponScores[(i) * 16 + kind] > bestb) {
                bestb = u8(D.weaponScores[(i) * 16 + kind]);
                listd[0] = i;
                count = i16(1);
            } else if (D.weaponScores[(i) * 16 + kind] === bestb) {
                listd[((__t) => (count = i16(__t + 1), __t))(count)] = i;
            }
        }
    }
    if (count === 1) {
        return i16(listd[0]);
    }
    return i16(listd[randomInt(count)]);
}

export function itemDistance(idx1: number = 0, idx2: number = 0): number {
    idx1 = i16(idx1);
    idx2 = i16(idx2);
    return i16(approxDistance(D.worldObjects[idx1].x_coord - D.worldObjects[idx2].x_coord, D.worldObjects[idx1].y_coord - D.worldObjects[idx2].y_coord));
}

export function positionUnit(unit: number = 0, loc: number = 0): void {
    unit = i16(unit);
    loc = i16(loc);
    let planeType: number = 0;
    planeType = i16(D.flightUnits[unit].planeType);
    D.flightUnits[unit].x = D.worldObjects[loc].x_coord + 9;
    D.flightUnits[unit].y = D.worldObjects[loc].y_coord - 12;
    D.flightUnits[unit].xPrecise = (D.flightUnits[unit].x) << 5;
    D.flightUnits[unit].yPrecise = (D.flightUnits[unit].y) << 5;
    D.flightUnits[unit].altitude = (D.worldObjects[loc].targetFlags & 0x200 ? 140 : 12);
    D.flightUnits[unit].maxSpeed = D.planes[planeType].maxSpeed;
    D.flightUnits[unit].heading = 0xfc00;
    D.flightUnits[unit].pitch = 0;
    D.flightUnits[unit].roll = 0;
    D.flightUnits[unit].flags = D.flightUnits[unit].flags | 0x403;
    D.flightUnits[unit].waypointIdx = loc;
    D.flightUnits[unit].fuel = idiv((D.planes[planeType].range) << 0xd, D.flightUnits[unit].maxSpeed);
}

export function approxDistance(dx: number = 0, dy: number = 0): number {
    dx = i16(dx);
    dy = i16(dy);
    let dist: number = 0;
    dx = i16(abs(dx));
    dy = i16(abs(dy));
    dist = i32((dx > dy ? (dy >> 1) + (dx) : (dx >> 1) + (dy)));
    if (dist > 0x7fff) {
        dist = i32(0x7fff);
    }
    return i16(dist);
}

export function loadTheater(name_: any = 0): void {
    let path = new Int8Array(16);
    strcpy(path, name_);
    strcpy(ptrAdd(path, 2), D.strExtWld);
    parseWorld(path);
    strcpy(ptrAdd(path, 2), D.strExt3dG);
    parseGrid(path);
    strcpy(ptrAdd(path, 2), D.strExt3dT);
    parseTerrain(path);
}

export function parseWorld(filename: any = 0): void {
    let nameIdx: number = 0;
    let scanPos: number = 0;
    if ((D.fileHandle = fopen(filename, D.strRbWorld)) === 0) {
        return;
    }
    fread(D.wldReadBuf1, 2, 1, D.fileHandle);
    fread(ADDR.readItemSize, 2, 1, D.fileHandle);
    fread(ADDR.groundUnitCount, 2, 1, D.fileHandle);
    fread(ADDR.worldObjectCount, 2, 1, D.fileHandle);
    fread(D.worldObjects, 16, D.readItemSize, D.fileHandle);
    fread(ADDR.flightUnitCount, 2, 1, D.fileHandle);
    fread(D.flightUnits, 36, D.flightUnitCount, D.fileHandle);
    fread(D.wldReadBuf7, 0x80, 1, D.fileHandle);
    fread(D.wldReadBuf8, 0x80, 1, D.fileHandle);
    fread(D.objectTypeTable, 0x80, 1, D.fileHandle);
    fread(D.terrainGrid, 1, 0x100, D.fileHandle);
    fread(D.wldReadBuf11, 1, 750, D.fileHandle);
    fclose(D.fileHandle);
    D.wldOffsets[0] = ptrAdd(D.wldReadBuf11, 0);
    nameIdx = i16(1);
    for (scanPos = i16(0); scanPos < 750; scanPos = i16(scanPos + 1)) {
        if ((D.wldReadBuf11[scanPos] === 0) && (nameIdx < 0x80)) {
            D.wldOffsets[((__t) => (nameIdx = i16(__t + 1), __t))(nameIdx)] = ptrAdd(ptrAdd(D.wldReadBuf11, scanPos), 1);
        }
    }
}

export function exportWorldToComm(): void {
    D.moveDst = farPtr(comm.commData.worldBuf); // (char far *)commData->worldBuf
    memAppend(D.wldReadBuf1, 2, 1);
    memAppend(ADDR.readItemSize, 2, 1);
    memAppend(ADDR.groundUnitCount, 2, 1);
    memAppend(ADDR.worldObjectCount, 2, 1);
    memAppend(D.worldObjects, 16, D.readItemSize);
    memAppend(ADDR.flightUnitCount, 2, 1);
    memAppend(D.flightUnits, 36, D.flightUnitCount);
    memAppend(D.wldReadBuf7, 0x80, 1);
    memAppend(D.wldReadBuf8, 0x80, 1);
    memAppend(D.wldReadBuf11, 1, 750);
    memAppend(D.terrainGrid, 1, 0x100);
    memAppend(ADDR.missionDistAccum, 2, 1);
    memAppend(ADDR.escortMissionFlag, 2, 1);
    memAppend(ADDR.missionMidX, 4, 4);
    memAppend(D.targets, 18, 2);
}

export function doNothing(): void {
}

export function calcBearing(dx: number = 0, dy: number = 0): number {
    dx = i16(dx);
    dy = i16(dy);
    let k: number = 0;
    let swap: number = 0;
    let res: number = 0;
    let num: number = 0;
    let divisor: number = 0;
    let deg: number = 0;
    if (dx === 0) {
        return i16((dy > 0 ? 0 : 0x8000));
    }
    if (dy === 0) {
        return i16((dx > 0 ? 0x4000 : 0xc000));
    }
    if (abs(dy) < abs(dx)) {
        num = i32((abs(dy)) << 0xe);
        divisor = i16(abs(dx));
        swap = i16(1);
    } else {
        num = i32((abs(dx)) << 0xe);
        divisor = i16(abs(dy));
        swap = i16(0);
    }
    k = i16(idiv(num, divisor));
    deg = i16(((0x2800 - (((abs(0x1333 - k)) * (0xb00)) >> 0xe)) * (k)) >> 0xe);
    if (dx > 0) {
        if (dy > 0) {
            res = i16((swap !== 0 ? 0x4000 - deg : deg));
        } else {
            res = i16((swap !== 0 ? deg + 0x4000 : 0x8000 - deg));
        }
    } else {
        if (dy > 0) {
            res = i16((swap !== 0 ? deg + 0xc000 : -deg));
        } else {
            res = i16((swap !== 0 ? 0xc000 - deg : deg + 0x8000));
        }
    }
    return i16(res);
}

export function memExtract(ptr: any = 0, itemsz: number = 0, count: number = 0): void {
    itemsz = i16(itemsz);
    count = i16(count);
    let farptr: any = 0;
    farptr = ptr;
    movedata(FP_SEG(D.moveDst), FP_OFF(D.moveDst), FP_SEG(farptr), FP_OFF(farptr), itemsz * count);
    D.moveDst = ptrAdd(D.moveDst, (itemsz * count));
}

export function memAppend(ptr: any = 0, itemsz: number = 0, count: number = 0): void {
    itemsz = i16(itemsz);
    count = i16(count);
    let farptr: any = 0;
    farptr = ptr;
    movedata(FP_SEG(farptr), FP_OFF(farptr), FP_SEG(D.moveDst), FP_OFF(D.moveDst), itemsz * count);
    D.moveDst = ptrAdd(D.moveDst, (itemsz * count));
}

export function getItemCoordStr(idx: number = 0): any {
    idx = i16(idx);
    return formatGridRef(D.worldObjects[idx].x_coord, D.worldObjects[idx].y_coord, comm.gameData.theater);
}

export function formatGridRef(wx: number = 0, wy: number = 0, theater: number = 0): any {
    wx = i16(wx);
    wy = i16(wy);
    theater = i16(theater);
    let gridOffX: number = 0;
    let gridOffY: number = 0;
    theater;
    switch (comm.gameData.theater) {
    case 0:
        strcpy(D.bufCoordStr, D.strGridTD);
        gridOffX = i16(6);
        gridOffY = i16(4);
        break;
    case 1:
        strcpy(D.bufCoordStr, D.strGridJZ);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 2:
        strcpy(D.bufCoordStr, D.strGridWX);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 3:
        strcpy(D.bufCoordStr, D.strGridCC);
        gridOffX = i16(3);
        gridOffY = i16(5);
        break;
    case 4:
        strcpy(D.bufCoordStr, D.strGridXV);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 5:
        strcpy(D.bufCoordStr, D.strGridES);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 6:
        strcpy(D.bufCoordStr, D.strGridKU);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 7:
        strcpy(D.bufCoordStr, D.strGridCU);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 8:
        strcpy(D.bufCoordStr, D.strGridKO);
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    }
    wx = i16((((wx >> 5) * 20) >> 0xa) + gridOffX);
    while (wx > 9) {
        wx = i16(wx - 10);
        ++D.bufCoordStr[0];
    }
    D.bufCoordStr[2] = D.bufCoordStr[2] + (i8(wx));
    wy = i16((((wy >> 5) * 20) >> 0xa) + gridOffY);
    while (wy > 9) {
        wy = i16(wy - 10);
        --D.bufCoordStr[1];
    }
    D.bufCoordStr[3] = D.bufCoordStr[3] + (9 - (i8(wy)));
    return D.bufCoordStr;
}

export function formatTime(buf: any = 0, minutes: number = 0): void {
    minutes = i16(minutes);
    let m: number = 0;
    let u: number = 0;
    strcpy(buf, D.timeTemplate);
    poke_i8(buf, 0, peek_i8(buf, 0) + comm.commData.nightMission);
    poke_i8(buf, 1, peek_i8(buf, 1) + ((idiv(minutes, 1800)) % 10));
    poke_i8(buf, 1, peek_i8(buf, 1) + ((comm.commData.nightMission ? 8 : 6)));
    if (peek_i8(buf, 1) > 57) {
        poke_i8(buf, 1, peek_i8(buf, 1) - 10);
        poke_i8(buf, 0, peek_i8(buf, 0) + 1);
    }
    m = i16((idiv((idiv(minutes, 30)) % 60, 5)) * 5);
    poke_i8(buf, 3, peek_i8(buf, 3) + (idiv(m, 10)));
    poke_i8(buf, 4, peek_i8(buf, 4) + (m % 10));
}
