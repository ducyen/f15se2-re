/* Translated from stgen.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, NearestTerrain } from './stdata.generated';
import { comm, COMM_WORLDBUF_OFFSET } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32, ptrBytes } from '../c/cstd';
import { parseGridTerrain } from './stparse';
import { randMul } from './strand';
import { findNearestTerrain } from './stterr';
import { abs, fclose, fopen, fread, mystrcat, mystrcpy, mystrlen, rand, strcmp } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function missionGenerate(): void {
    D.difficultySaved = comm.gameData.difficulty;
    D.theaterSaved = comm.gameData.theater & 3;
    D.flag4Saved = comm.gameData.isCampaignMission;
    0;
    parseWorld(D.worldFiles[comm.gameData.theater]);
    mystrcpy(D.regnPlhPtr, D.plhFiles[comm.gameData.theater]);
    parseGridTerrain();
    runGenerator();
}

export function runGenerator(): void {
    let attempt: number = 0;
    let totalDist: number = 0;
    let bearing: number = 0;
    let missionBits: number = 0;
    let i: number = 0;
    let waypointIdx: number = 0;
    let baseBearing: number = 0;
    let randChoice: number = 0;
    let swapTmp: number = 0;
    let maxRange: number = 0;
    let minDist: number = 0;
    let unitType: number = 0;
    let randIdx: number = 0;
    let baseDist = new Int16Array(4);
    let randY: number = 0;
    let idx: number = 0;
    let matchCount: number = 0;
    let slot: number = 0;
    let retryCount: number = 0;
    attempt = i16(D.missionDistAccum = 0);
    minDist = i16(250);
    restart_40a8: for (;;) {
    do {
        0;
        attempt = i16(attempt + 1);
        if (999 < attempt) {
            break restart_40a8;
        }
        do {
            if (D.missionPick !== (-1)) {
                randIdx = i16(randMul(D.targetCoordsCount[D.missionPick]));
                D.targets[0].targetIdx = findOrPlaceItem(peek_i16(D.targetCoordsXPtrs[D.missionPick], (randIdx) * 2), peek_i16(D.targetCoordsYPtrs[D.missionPick], (randIdx) * 2), 1);
            } else {
                do {
                    do {
                        randIdx = i16((randMul(224) * 0x80) + 0x840);
                        randY = i16((randMul(224) * 0x80) + 0x840);
                    } while ((D.terrainGrid[(randIdx >> 0xb) + ((randY >> 0xb) * 16)] & 3) !== 0);
                } while ((u16(D.targets[0].targetIdx = findOrPlaceItem(randIdx, randY, 1))) === 0xffff);
            }
            if (D.missionPick === 7) {
                D.targets[1].targetIdx = findOrPlaceItem(peek_i16(D.targetCoordsXPtrs[D.missionPick], (randIdx) * 2), peek_i16(D.targetCoordsYPtrs[D.missionPick], (randIdx) * 2) + 40, 2);
            } else if (D.missionPick === 2) {
                randIdx = i16((randIdx * 2) + randMul(2));
                D.targets[1].targetIdx = findOrPlaceItem(D.targetCoordsX2Alt[randIdx], D.targetCoordsY2Alt[randIdx], 2);
            } else if (D.missionPick === 6) {
                randIdx = i16(((randMul(6) + randIdx) + 1) & 7);
                D.targets[1].targetIdx = findOrPlaceItem(D.targetCoordsX6[randIdx], D.targetCoordsY6[randIdx], 2);
            } else {
                do {
                    do {
                        randIdx = i16((randMul(224) * 0x80) + 0x840);
                        randY = i16((randMul(224) * 0x80) + 0x840);
                    } while ((D.terrainGrid[(randIdx >> 0xb) + ((randY >> 0xb) * 16)] & 3) !== 0);
                    D.targets[1].targetIdx = findOrPlaceItem(randIdx, randY, 2);
                } while ((D.targets[1].targetIdx === (-1)) || ((D.missionPick === 0) && (D.worldObjects[D.targets[1].targetIdx].unitType === 0)));
            }
        } while ((D.targets[0].targetIdx === D.targets[1].targetIdx) || ((itemDistance(D.targets[0].targetIdx, D.targets[1].targetIdx) >> 6) > 200));
    } while ((comm.gameData.theater !== 6) && (D.worldObjects[D.targets[0].targetIdx].objectIdx === D.worldObjects[D.targets[1].targetIdx].objectIdx));
    for (slot = i16(0); slot < 2; slot = i16(slot + 1)) {
        baseDist[slot] = 0x7fff;
        for (idx = i16(D.worldObjectCount); idx < D.readItemSize; idx = i16(idx + 1)) {
            if ((((D.worldObjects[idx].targetFlags & 0x500) !== 0) && ((D.worldObjects[idx].targetFlags & 0x201) !== 0)) && ((D.worldObjects[idx].targetFlags & 0x800) === 0)) {
                baseDist[2] = clampValue(itemDistance(D.targets[slot].targetIdx, idx) + (((D.worldObjects[idx].targetFlags & 0x100) !== 0 ? (randMul(100) * 0x40) + 0xc80 : 0)), 0, 0x7fff);
                if ((baseDist[2] < 0x7000) && ((randMul(0x500) + baseDist[2]) < baseDist[slot])) {
                    D.targets[slot].baseIdx = idx;
                    baseDist[slot] = baseDist[2];
                }
            }
        }
    }
    if (comm.gameData.theater !== 6) {
        totalDist = i16(((itemDistance(D.targets[0].targetIdx, D.targets[1].targetIdx) >> 6) + (baseDist[0] >> 6)) + (baseDist[1] >> 6));
        if ((((attempt + 740) < totalDist) || (totalDist < minDist)) && ((D.worldObjects[D.targets[0].baseIdx].targetFlags & 0x200) === 0)) {
            minDist = i16(minDist - (5 - D.difficultySaved));
            continue restart_40a8;
        }
    } else {
        if (baseDist[0] === 0x7fff) {
            if (baseDist[1] === 0x7fff) {
                continue restart_40a8;
            }
            baseDist[0] = baseDist[1];
            D.targets[0].baseIdx = D.targets[1].baseIdx;
        }
    }
    for (idx = i16(0); idx < 2; idx = i16(idx + 1)) {
        D.targets[idx].missionType = 0;
        for (retryCount = i16(0); retryCount < 2; retryCount = i16(retryCount + 1)) {
            matchCount = i16(0);
            for (slot = i16(0); slot < 56; slot = i16(slot + 1)) {
                if ((D.objectTypeTable[D.worldObjects[D.targets[idx].targetIdx].objectIdx & 0x7f] === D.missionTable[slot].tensionMask) && (strcmp(D.wldOffsets[D.targets[idx].targetIdx], "POW Camp") !== 0)) {
                    if ((retryCount !== 0) && (matchCount === randChoice)) {
                        D.targets[idx].missionType = D.missionTable[slot].theaterMask;
                        D.targets[idx].missionNum = slot;
                        D.targets[idx].missionCode = D.missionTable[slot].missionType;
                        if (D.missionTable[slot].objectFlag > 0) {
                            D.targets[idx].missionCode = D.targets[idx].missionCode + (D.missionTable[slot].objectFlag << 8);
                        }
                    }
                    matchCount = i16(matchCount + 1);
                }
            }
            randChoice = i16(randMul(matchCount));
        }
    }
    if ((D.targets[0].missionType === 0) || (D.targets[1].missionType === 0)) {
        continue restart_40a8;
    }
    if ((baseDist[0] < baseDist[1]) && (D.missionPick === (-1))) {
        swapTmp = i16(D.targets[0].targetIdx);
        D.targets[0].targetIdx = D.targets[1].targetIdx;
        D.targets[1].targetIdx = swapTmp;
        swapTmp = i16(D.targets[0].missionType);
        D.targets[0].missionType = D.targets[1].missionType;
        D.targets[1].missionType = swapTmp;
        swapTmp = i16(D.targets[0].baseIdx);
        D.targets[0].baseIdx = D.targets[1].baseIdx;
        D.targets[1].baseIdx = swapTmp;
        swapTmp = i16(D.targets[0].missionNum);
        D.targets[0].missionNum = D.targets[1].missionNum;
        D.targets[1].missionNum = swapTmp;
        swapTmp = i16(D.targets[0].missionCode);
        D.targets[0].missionCode = D.targets[1].missionCode;
        D.targets[1].missionCode = swapTmp;
        swapTmp = i16(baseDist[0]);
        baseDist[0] = baseDist[1];
        baseDist[1] = swapTmp;
    }
    if (D.targets[0].missionType === 4) {
        continue restart_40a8;
    }
    D.escortMissionFlag = 0xffff;
    if (D.missionTable[D.targets[0].missionNum].objectFlag < 0) {
        D.flightUnits[0].planeType = -D.missionTable[D.targets[0].missionNum].objectFlag;
    }
    if (D.escortMissionFlag === 0) {
        D.flightUnits[0].fuel = 19999;
    }
    for (idx = i16(0); idx < 2; idx = i16(idx + 1)) {
        mystrcpy(D.targets[idx].coord, getItemCoordStr(D.targets[idx].targetIdx));
        if (D.targets[idx].targetIdx < 3) {
            swapTmp = i16(0x7fff);
            for (slot = i16(3); slot < D.readItemSize; slot = i16(slot + 1)) {
                if ((((D.worldObjects[slot].targetFlags & 0x500) === 0) && (itemDistance(slot, D.targets[idx].targetIdx) < swapTmp)) && (D.worldObjects[slot].unitRef !== 0)) {
                    swapTmp = i16(itemDistance(slot, D.targets[idx].targetIdx));
                    D.worldObjects[D.targets[idx].targetIdx].unitRef = D.worldObjects[slot].unitRef;
                }
            }
        }
    }
    D.targets[0].distance = D.missionDistAccum >> 4;
    break restart_40a8;
    }
    D.baseXPrecise = (D.worldObjects[D.targets[0].baseIdx].x_coord) << 5;
    D.baseYPrecise = ((0x8000 - (D.worldObjects[D.targets[0].baseIdx].y_coord)) << 5) - ((D.worldObjects[D.targets[0].baseIdx].targetFlags & 0x200 ? 0 : 0x708));
    D.missionTargetX = D.worldObjects[D.targets[0].targetIdx].x_coord;
    D.missionTargetY = D.worldObjects[D.targets[0].targetIdx].y_coord;
    D.missionMidX = (idiv(D.worldObjects[D.targets[0].baseIdx].x_coord, 2)) + (idiv(D.missionTargetX, 2));
    D.missionMidY = (idiv(D.worldObjects[D.targets[0].baseIdx].y_coord, 2)) + (idiv(D.missionTargetY, 2));
    D.missionBase2X = D.worldObjects[D.targets[1].baseIdx].x_coord;
    D.missionBase2Y = D.worldObjects[D.targets[1].baseIdx].y_coord;
    D.missionTarget2X = D.worldObjects[D.targets[1].targetIdx].x_coord;
    D.missionTarget2Y = D.worldObjects[D.targets[1].targetIdx].y_coord;
    if (D.missionPick === 2) {
        D.missionTarget2X = D.missionTarget2X + ((rand() & 0x1000) - 0x800);
        D.missionTarget2Y = D.missionTarget2Y + ((rand() & 0x1000) - 0x800);
    }
    if (D.targets[0].missionCode & 0x10) {
        D.missionTargetX = ((D.missionTargetX >> 0xa) << 0xa) + 0x200;
        D.missionTargetY = ((D.missionTargetY >> 0xa) << 0xa) + 0x200;
    }
    for (idx = i16(0); idx < (D.flightUnitCount - 4); idx = i16(idx + 1)) {
        if ((D.flightUnits[idx].flags & 0x80) !== 0) {
            maxRange = i16((idiv(baseDist[0], 4)) * (4 - D.difficultySaved));
            if ((D.flightUnits[idx].flags & 0x40) !== 0) {
                maxRange = i16(baseDist[0] << 1);
            }
            do {
                baseDist[2] = randMul(D.worldObjectCount - 3) + 3;
            } while ((D.worldObjects[baseDist[2]].targetFlags & 0x100) || (approxDistance(D.missionMidX - D.worldObjects[baseDist[2]].x_coord, D.missionMidY - D.worldObjects[baseDist[2]].y_coord) > (maxRange = i16(maxRange + 0x10))));
            positionUnit(idx, baseDist[2]);
            maxRange = i16(0x3000);
            baseBearing = i16(calcBearing(D.worldObjects[D.targets[0].baseIdx].x_coord - D.flightUnits[idx].x, D.flightUnits[idx].y - D.worldObjects[D.targets[0].baseIdx].y_coord));
            for (slot = i16(0); slot < 8; slot = i16(slot + 1)) {
                waypointIdx = i16(randMul(D.worldObjectCount) + 1);
                if ((D.worldObjects[waypointIdx].targetFlags & 0x400) === 0) {
                    bearing = i16(calcBearing(D.worldObjects[waypointIdx].x_coord - D.flightUnits[idx].x, D.flightUnits[idx].y - D.worldObjects[waypointIdx].y_coord));
                    if (abs(baseBearing - bearing) < maxRange) {
                        maxRange = i16(abs(baseBearing - bearing));
                        D.flightUnits[idx].waypointIdx = waypointIdx;
                        break;
                    }
                }
            }
        }
        if (((D.flightUnits[idx].flags & 0x100) !== 0) && (D.escortMissionFlag !== (-1))) {
            positionUnit(idx, D.playerStartLoc);
            D.flightUnits[idx].fuel = 19999;
        }
        if (idx !== 0) {
            baseDist[2] = 0;
            do {
                waypointIdx = i16(randMul(D.worldObjectCount - 3) + 3);
            } while ((((D.worldObjects[waypointIdx].targetFlags & 0x801) !== 1) || (D.worldObjects[waypointIdx].patrolCount !== 0)) && ((baseDist[2]++) < 20));
            D.worldObjects[waypointIdx].occupantType = D.flightUnits[idx].planeType;
            D.worldObjects[waypointIdx].patrolCount = randMul(D.theaterSaved + 1) + 1;
        }
    }
    for (idx = i16(0); idx < D.groundUnitCount; idx = i16(idx + 1)) {
        unitType = i16(D.worldObjects[idx].unitType);
        if ((unitType !== 0) && (unitType !== 21)) {
            switch (((((comm.gameData.isCampaignMission !== 0) ? 1 : 0)) + randMul(5)) + D.difficultySaved) {
            case 0:
            case 1:
            case 3:
                unitType = i16(D.unitTypeRemapTable[unitType].downgrade);
            case 2:
            case 4:
            case 6:
                break;
            case 5:
            case 7:
            case 8:
                unitType = i16(D.unitTypeRemapTable[unitType].upgrade);
                break;
            }
            D.worldObjects[idx].unitType = unitType;
            if (((D.worldObjects[idx].targetFlags & 8) !== 0) && (((comm.gameData.isCampaignMission + D.difficultySaved) + 2) < randMul(10))) {
                D.worldObjects[idx].unitType = 0;
            }
        }
    }
    for (randIdx = i16(0); randIdx < 16; randIdx = i16(randIdx + 1)) {
        for (randY = i16(0); randY < 16; randY = i16(randY + 1)) {
            if (((D.terrainGrid[randY + (randIdx * 16)] & 0x10) !== 0) && (randMul(5) >= D.difficultySaved)) {
                D.terrainGrid[randY + (randIdx * 16)] = D.terrainGrid[randY + (randIdx * 16)] & 0xef;
            }
        }
    }
    comm.commData.weaponType[1] = 1;
    comm.commData.weaponType[2] = 5;
    comm.commData.weaponType[0] = 0;
    if (comm.gameData.theater === 6) {
        comm.commData.weaponType[1] = 3;
        if (D.missionPick !== (-1)) {
            comm.commData.weaponType[2] = D.missionPickType[D.missionPick];
        }
    }
    i = i16(0);
    for (idx = i16(0); idx < 3; idx = i16(idx + 1)) {
        comm.commData.weaponCount[idx] = D.weaponLoadouts[comm.commData.weaponType[idx]].qty;
    }
    missionBits = i16(D.targets[0].missionNum + D.targets[1].missionNum);
    D.nightMissionFlag = ((((u8(missionBits)) & 3) === 0) ? 1 : 0);
    missionBits = i16((missionBits & 0xf) << 8);
    if ((D.targets[0].missionType === 1) || (D.targets[1].missionType === 1)) {
        D.nightMissionFlag = 0;
    }
    if ((D.targets[0].missionType === 4) || (D.targets[1].missionType === 4)) {
        D.nightMissionFlag = 1;
    }
    D.missionDistAccum = D.missionDistAccum - ((missionBits + D.missionDistAccum) % 150);
}

export function findOrPlaceItem(wx: number = 0, wy: number = 0, slot: number = 0): number {
    wx = i16(wx);
    wy = i16(wy);
    slot = i16(slot);
    let objIdx: number = 0;
    if ((D.nearestTerrainResult = findNearestTerrain((wx) << 5, (0x8000 - (wy)) << 5)) !== 0) {
        wx = i16(at(NearestTerrain, D.nearestTerrainResult).worldX >> 5);
        wy = i16(-((at(NearestTerrain, D.nearestTerrainResult).worldY >> 5) - 0x8000));
        for (objIdx = i16(3); objIdx < D.readItemSize; objIdx = i16(objIdx + 1)) {
            if ((wx === D.worldObjects[objIdx].x_coord) && (wy === D.worldObjects[objIdx].y_coord)) {
                return i16(objIdx);
            }
        }
        D.worldObjects[slot].x_coord = wx;
        D.worldObjects[slot].y_coord = wy;
        D.worldObjects[slot].objectIdx = at(NearestTerrain, D.nearestTerrainResult).objectType + 0x100;
        return i16(slot);
    }
    return i16(-1);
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

export function parseWorld(filename: any = 0): void {
    let nameIdx: number = 0;
    let scanPos: number = 0;
    if ((D.fileHandle = fopen(filename, "rb")) === 0) {
        return;
    }
    fread(D.wldReadBuf1, 2, 1, D.fileHandle);
    fread(ADDR.readItemSize, 2, 1, D.fileHandle);
    fread(ADDR.groundUnitCount, 2, 1, D.fileHandle);
    fread(ADDR.worldObjectCount, 2, 1, D.fileHandle);
    fread(D.worldObjects, 16, D.readItemSize, D.fileHandle);
    fread(ADDR.flightUnitCount, 2, 1, D.fileHandle);
    fread(D.flightUnits, 36, D.flightUnitCount, D.fileHandle);
    fread(D.wldReadBuf7, 100, 1, D.fileHandle);
    fread(D.wldReadBuf8, 100, 1, D.fileHandle);
    fread(D.objectTypeTable, 100, 1, D.fileHandle);
    fread(D.terrainGrid, 1, 0x100, D.fileHandle);
    fread(D.wldReadBuf11, 1, 750, D.fileHandle);
    fclose(D.fileHandle);
    D.wldOffsets[0] = ptrAdd(D.wldReadBuf11, 0);
    nameIdx = i16(1);
    for (scanPos = i16(0); scanPos < 750; scanPos = i16(scanPos + 1)) {
        if ((D.wldReadBuf11[scanPos] === 0) && (nameIdx < 100)) {
            D.wldOffsets[((__t) => (nameIdx = i16(__t + 1), __t))(nameIdx)] = ptrAdd(ptrAdd(D.wldReadBuf11, scanPos), 1);
        }
    }
}

export function exportWorldToComm(filename: any = 0): void {
    let unused: number = 0;
    if ((D.fileHandle = setMoveDstComm7A(filename, "wb")) === 0) {
        return;
    }
    memAppend(D.wldReadBuf1, 2, 1, D.fileHandle);
    memAppend(ADDR.readItemSize, 2, 1, D.fileHandle);
    memAppend(ADDR.groundUnitCount, 2, 1, D.fileHandle);
    memAppend(ADDR.worldObjectCount, 2, 1, D.fileHandle);
    memAppend(D.worldObjects, 16, D.readItemSize, D.fileHandle);
    memAppend(ADDR.flightUnitCount, 2, 1, D.fileHandle);
    memAppend(D.flightUnits, 36, D.flightUnitCount, D.fileHandle);
    memAppend(D.wldReadBuf7, 100, 1, D.fileHandle);
    memAppend(D.wldReadBuf8, 100, 1, D.fileHandle);
    memAppend(D.wldReadBuf11, 1, 750, D.fileHandle);
    memAppend(D.terrainGrid, 1, 0x100, D.fileHandle);
    memAppend(ADDR.missionDistAccum, 2, 1, D.fileHandle);
    memAppend(ADDR.escortMissionFlag, 2, 1, D.fileHandle);
    memAppend(ADDR.missionMidX, 4, 4, D.fileHandle);
    memAppend(D.targets, 18, 2, D.fileHandle);
    doNothing(D.fileHandle);
}

export function calcBearing(dx: number = 0, dy: number = 0): number {
    dx = i16(dx);
    dy = i16(dy);
    let angle: number = 0;
    let result: number = 0;
    let ratio: number = 0;
    let divisor: number = 0;
    let swapped: number = 0;
    let quotient: number = 0;
    if (dx === 0) {
        return i16((dy > 0 ? 0 : 0x8000));
    }
    if (dy === 0) {
        return i16((dx > 0 ? 0x4000 : 0xc000));
    }
    if (abs(dx) > abs(dy)) {
        ratio = i32((abs(dy)) << 0xe);
        divisor = i16(abs(dx));
        swapped = i16(1);
    } else {
        ratio = i32((abs(dx)) << 0xe);
        divisor = i16(abs(dy));
        swapped = i16(0);
    }
    quotient = i16(idiv(ratio, divisor));
    angle = i16(((0x2800 - (((abs(0x1333 - quotient)) * (0xb00)) >> 0xe)) * (quotient)) >> 0xe);
    if (dx > 0) {
        if (dy > 0) {
            result = i16((swapped !== 0 ? 0x4000 - angle : angle));
        } else {
            result = i16((swapped !== 0 ? angle + 0x4000 : 0x8000 - angle));
        }
    } else {
        if (dy > 0) {
            result = i16((swapped !== 0 ? angle + 0xc000 : -angle));
        } else {
            result = i16((swapped !== 0 ? 0xc000 - angle : angle + 0x8000));
        }
    }
    return i16(result);
}

/** setMoveDstComm7A: exportWorldToComm writes into commData->worldBuf instead of a file. */
let moveCursor = new Uint8Array(comm.mem.buf, COMM_WORLDBUF_OFFSET);
export function setMoveDstComm7A(_filename: any = 0, _mode: any = 0): number {
    moveCursor = new Uint8Array(comm.mem.buf, COMM_WORLDBUF_OFFSET);
    return i16(1);
}

export function memAppend(ptr: any = 0, itemsz: number = 0, count: number = 0, _unused: any = 0): void {
    const n = i16(itemsz) * i16(count);
    const [b, o] = ptrBytes(ptr);
    moveCursor.set(b.subarray(o, o + n));
    moveCursor = moveCursor.subarray(n);
}

export function doNothing(handle: any = 0): void {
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
        mystrcpy(D.bufCoordStr, "TD00");
        gridOffX = i16(6);
        gridOffY = i16(4);
        break;
    case 1:
        mystrcpy(D.bufCoordStr, "JZ00");
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 2:
        mystrcpy(D.bufCoordStr, "XV00");
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 3:
        mystrcpy(D.bufCoordStr, "ES00");
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 4:
        mystrcpy(D.bufCoordStr, "WX00");
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    case 5:
        mystrcpy(D.bufCoordStr, "CC00");
        gridOffX = i16(3);
        gridOffY = i16(5);
        break;
    case 6:
        mystrcpy(D.bufCoordStr, "HZ00");
        gridOffX = i16(0);
        gridOffY = i16(0);
        break;
    default:
        D.bufCoordStr[0] = 0;
        return D.bufCoordStr;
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

export function clampValue(val: number = 0, lo: number = 0, hi: number = 0): number {
    val = i16(val);
    lo = i16(lo);
    hi = i16(hi);
    if (val > hi) {
        return i16(hi);
    }
    if (val >= lo) {
        return i16(val);
    }
    if (val > (-16384)) {
        return i16(lo);
    }
    return i16(hi);
}

export function buildTargetLabel(idx: number = 0): void {
    idx = i16(idx);
    mystrcpy(D.todayMissStrBuf, D.wldOffsets[D.worldObjects[idx].objectIdx & 0x7f]);
    if (mystrlen(D.wldOffsets[D.worldObjects[idx].unitRef]) !== 0) {
        if (mystrlen(D.wldOffsets[D.worldObjects[idx].objectIdx & 0x7f]) !== 0) {
            mystrcat(D.todayMissStrBuf, " at ");
        }
        mystrcat(D.todayMissStrBuf, D.wldOffsets[D.worldObjects[idx].unitRef]);
    }
    if (mystrlen(D.todayMissStrBuf) > 30) {
        D.missionStrTrunc = 46;
        D.missionStrTruncEnd[0] = 0;
    }
}
