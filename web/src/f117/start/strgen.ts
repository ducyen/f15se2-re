/* Translated from strgen.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Target, WorldObject } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { approxDistance, calcBearing, findOrPlaceItem, formatTime, getItemCoordStr, itemDistance, pickWeapon, placeTerrainItem, positionUnit } from './stgen';
import { clampValue } from './stinit';
import { randomInt } from './stmisc';
import { abs, strcpy } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function runGenerator(): void {
    let idxg: number = 0;
    let missionBitsd: number = 0;
    let slotk: number = 0;
    let matchCountg: number = 0;
    let randChoicei: number = 0;
    let randYn: number = 0;
    let bearing: number = 0;
    let weaponb: number = 0;
    let ok: number = 0;
    let attempta: number = 0;
    let tmpTargeta: any = localStruct(Target, 18);
    let maxRangeg: number = 0;
    let baseBearingf: number = 0;
    let swapTmpn: number = 0;
    let retryCount: number = 0;
    let baseDistm = new Int16Array(3);
    let totalDist: number = 0;
    let obj: any = 0;
    let maxDist: number = 0;
    let lista = new Int8Array(128);
    let waypointIdxi: number = 0;
    let i: number = 0;
    let randIdxb: number = 0;
    let ok3: number = 0;
    let obj2: any = 0;
    let unitTypej: number = 0;
    let minDistd: number = 0;
    let typej: number = 0;
    let unused1g: number = 0;
    let ok2: number = 0;
    D.missionDistAccum = 0;
    minDistd = i16(450);
    maxDist = i16(attempta = i16(900));
    restart: for (;;) {
    if ((attempta = i16(attempta + 1)) > 50) {
        for (idxg = i16(attempta = i16(slotk = i16(0))); idxg < 0x80; idxg = i16(idxg + 1)) {
            if (D.objectTypeTable[idxg] !== 0) {
                lista[((__t) => (slotk = i16(__t + 1), __t))(slotk)] = idxg;
            }
        }
        do {
            typej = i8(lista[randomInt(slotk)]);
        } while (D.objectTypeTable[typej] === 0x15);
    }
    pickTarget: for (;;) {
    if ((comm.gameData.field3c & 1) === 0) {
        do {
            randIdxb = i16(randomInt(D.worldObjectCount - 3) + 3);
        } while ((D.worldObjects[randIdxb].targetFlags & 0xd01) !== 1);
        D.targets[0].targetIdx = randIdxb;
    } else {
        ok = i8(0);
        do {
            if ((D.targets[0].targetIdx = placeTerrainItem(1, typej)) === (-1)) {
                attempta = i16(900);
                continue restart;
            }
            if ((D.worldObjects[D.targets[0].targetIdx].targetFlags & 0x801) === 1) {
                ok = i8(0);
            } else if ((D.worldObjects[D.targets[0].targetIdx].objectIdx & 0x7f) !== typej) {
                ok = i8(0);
            } else {
                ok = i8(1);
            }
        } while (!ok);
    }
    obj = D.worldObjects[D.targets[0].targetIdx];
    idxg = i16(0);
    do {
        do {
            randIdxb = i16((randomInt(0x3200) + at(WorldObject, obj).x_coord) - 0x1900);
            randYn = i16((randomInt(0x3200) + at(WorldObject, obj).y_coord) - 0x1900);
            if (randIdxb < 0x840) {
                randIdxb = i16(0x840);
            } else if (randIdxb > 0x77bf) {
                randIdxb = i16(0x77bf);
            }
            if (randYn < 0x840) {
                randYn = i16(0x840);
            } else if (randYn > 0x77bf) {
                randYn = i16(0x77bf);
            }
        } while (D.terrainGrid[(randYn >> 11) * 16 + (randIdxb >> 11)] & 3);
        obj2 = D.worldObjects[D.targets[1].targetIdx = findOrPlaceItem(randIdxb, randYn, 2)];
        if (D.targets[1].targetIdx === (-1)) {
            ok = i8(0);
        } else if ((comm.gameData.field3c & 1) && ((D.worldObjects[D.targets[1].targetIdx].targetFlags & 0x801) === 1)) {
            ok = i8(0);
        } else {
            ok = i8(1);
        }
        if ((idxg = i16(idxg + 1)) > 100) {
            continue restart;
        }
    } while (!ok);
    if ((at(WorldObject, obj2).x_coord === at(WorldObject, obj).x_coord) && (at(WorldObject, obj2).y_coord === at(WorldObject, obj).y_coord)) {
        ok2 = i8(0);
    } else if ((itemDistance(D.targets[0].targetIdx, D.targets[1].targetIdx) & (~0x3f)) > 0x6400) {
        ok2 = i8(0);
    } else {
        ok2 = i8(1);
    }
    if (!ok2) {
        continue pickTarget;
    }
    break;
    }
    for (slotk = i16(0); slotk < 2; slotk = i16(slotk + 1)) {
        baseDistm[slotk] = 0x7fff;
        for (obj = D.worldObjects[D.worldObjectCount], idxg = i16(D.worldObjectCount); D.readItemSize > idxg; idxg = i16(idxg + 1), obj = ptrAdd(obj, +16)) {
            ok3 = i8((((at(WorldObject, obj).targetFlags & 0x500) && (at(WorldObject, obj).targetFlags & 0x201)) ? 1 : 0));
            if ((comm.gameData.theater === 7) && (at(WorldObject, obj).unitRef === 0x11)) {
                ok3 = i8(0);
            }
            if (comm.gameData.field42 && (at(WorldObject, obj).targetFlags & 0x200)) {
                ok3 = i8(0);
            }
            if (ok3) {
                if (slotk === 0) {
                    baseDistm[2] = itemDistance(D.targets[slotk].targetIdx, idxg) + ((randomInt(150) - 75) << 6);
                } else {
                    baseDistm[2] = itemDistance(D.targets[slotk].targetIdx, idxg);
                }
                if (at(WorldObject, obj).targetFlags & 0x100) {
                    baseDistm[2] = baseDistm[2] + ((randomInt(100) + 50) << 6);
                }
                baseDistm[2] = clampValue(baseDistm[2], 0, 0x7fff);
                if ((baseDistm[2] < 0x7fff) && ((randomInt(0x500) + baseDistm[2]) < (((at(WorldObject, obj).targetFlags & 0x200 ? 0xc80 : 0)) + baseDistm[slotk]))) {
                    D.targets[slotk].baseIdx = idxg;
                    baseDistm[slotk] = baseDistm[2];
                }
            }
        }
    }
    if ((comm.gameData.field3c & 2) && (D.savedTheater === 0)) {
        if (comm.gameData.field3c & 1) {
            D.targets[0].targetIdx = 3;
            D.targets[1].targetIdx = 0xf;
            D.targets[0].baseIdx = 0x22;
            D.targets[1].baseIdx = 0x21;
        } else {
            D.targets[0].targetIdx = 0x16;
            D.targets[1].targetIdx = 8;
            D.targets[0].baseIdx = 0x22;
            D.targets[1].baseIdx = 0x23;
        }
        baseDistm[0] = itemDistance(D.targets[0].targetIdx, D.targets[0].baseIdx);
        baseDistm[1] = itemDistance(D.targets[1].targetIdx, D.targets[1].baseIdx);
    }
    totalDist = i16(((itemDistance(D.targets[0].targetIdx, D.targets[1].targetIdx) >> 6) + (baseDistm[1] >> 6)) + (baseDistm[0] >> 6));
    if ((totalDist > (maxDist + attempta)) || (totalDist < minDistd)) {
        minDistd = i16(minDistd + (D.savedField3e - 5));
        continue restart;
    }
    for (idxg = i16(0); idxg < 2; idxg = i16(idxg + 1)) {
        D.targets[idxg].missionType = 0;
        for (retryCount = i16(0); retryCount < 2; retryCount = i16(retryCount + 1)) {
            matchCountg = i16(0);
            for (slotk = i16(0); slotk < 0x52; slotk = i16(slotk + 1)) {
                if ((((D.missionTable[slotk].theaterMask & (1 << comm.gameData.theater)) && (D.missionTable[slotk].tensionMask & (1 << comm.gameData.field3a))) && ((i8(D.objectTypeTable[D.worldObjects[D.targets[idxg].targetIdx].objectIdx & 0x7f])) === D.missionTable[slotk].objectFlag)) && ((idxg === 0) || (D.targets[0].missionNum !== slotk))) {
                    if ((retryCount !== 0) && (randChoicei === matchCountg)) {
                        D.targets[idxg].missionType = D.missionTable[slotk].missionType;
                        D.targets[idxg].missionNum = slotk;
                        D.targets[idxg].missionCode = D.missionTable[slotk].missionCode;
                        if (D.missionTable[slotk].extra > 0) {
                            D.targets[idxg].missionCode = D.targets[idxg].missionCode + (D.missionTable[slotk].extra << 8);
                        }
                    }
                    matchCountg = i16(matchCountg + 1);
                }
            }
            if (matchCountg) {
                randChoicei = i16(randomInt(matchCountg));
            } else {
                randChoicei = i16(0);
            }
        }
    }
    if ((comm.gameData.field3c & 2) && (D.savedTheater === 0)) {
        slotk = i16((comm.gameData.field3c & 1 ? 5 : 0x37));
        D.targets[0].missionType = D.missionTable[slotk].missionType;
        D.targets[0].missionNum = slotk;
        D.targets[0].missionCode = D.missionTable[slotk].missionCode;
    }
    if ((((comm.gameData.field3c & 1) && ((D.targets[0].missionType >= 5) || (D.targets[1].missionType >= 5))) || (D.targets[0].missionType === 0)) || (D.targets[1].missionType === 0)) {
        attempta = i16(900); // reset
        continue restart;
    }
    if (D.targets[0].missionNum === D.targets[1].missionNum) {
        continue restart;
    }
    if ((baseDistm[1] > baseDistm[0]) && ((comm.gameData.field3c & 2) === 0)) {
        copyStruct(tmpTargeta, D.targets[0], 18);
        copyStruct(D.targets[0], D.targets[1], 18);
        copyStruct(D.targets[1], tmpTargeta, 18);
        swapTmpn = i16(baseDistm[0]);
        baseDistm[0] = baseDistm[1];
        baseDistm[1] = swapTmpn;
    }
    if ((D.targets[1].missionCode & 2) && (D.targets[1].missionCode & 2)) {
        continue restart;
    }
    switch (D.targets[1].missionType) {
    case 5:
    case 6:
    case 7:
    case 8:
        continue restart;
    }
    if ((D.targets[0].missionType === 4) && (D.savedField3e === 0)) {
        continue restart;
    }
    if ((D.targets[0].missionCode & 8) && (D.targets[1].missionCode & 8)) {
        continue restart;
    }
    if (D.targets[0].missionCode & 2) {
        D.missionDistAccum = (itemDistance(D.targets[0].baseIdx, D.targets[0].targetIdx) >> 4) + 450;
    }
    if (D.targets[1].missionCode & 2) {
        D.missionDistAccum = (itemDistance(D.targets[0].baseIdx, D.targets[1].targetIdx) >> 4) + 450;
    }
    D.escortMissionFlag = -1;
    if (D.missionTable[D.targets[0].missionNum].extra < 0) {
        D.flightUnits[0].planeType = -D.missionTable[D.targets[0].missionNum].extra;
    }
    if (D.targets[0].missionType === 5) {
        swapTmpn = i16(0x7fff);
        D.playerStartLoc = -1;
        for (idxg = i16(0); D.worldObjectCount > idxg; idxg = i16(idxg + 1)) {
            if ((((baseDistm[2] = abs(itemDistance(D.targets[0].targetIdx, idxg) - baseDistm[0])) < swapTmpn) && (D.worldObjects[idxg].targetFlags & 1)) && ((D.worldObjects[idxg].targetFlags & 0x100) === 0)) {
                D.playerStartLoc = idxg;
                swapTmpn = i16(baseDistm[2]);
            }
        }
        if (D.playerStartLoc === (-1)) {
            continue restart;
        }
        positionUnit(0, D.playerStartLoc);
        D.flightUnits[0].waypointIdx = D.targets[0].targetIdx;
        D.flightUnits[0].flags = D.flightUnits[0].flags | 4;
        D.escortMissionFlag = 0;
        strcpy(D.startLocStr, getItemCoordStr(D.playerStartLoc));
        D.missionDistAccum = idiv(itemDistance(D.playerStartLoc, D.targets[0].targetIdx), (D.flightUnits[D.escortMissionFlag].maxSpeed >> 6) * 3);
    }
    break;
    }
    if ((D.targets[0].missionType === 7) || (D.targets[0].missionType === 6)) {
        swapTmpn = i16(0x7fff);
        for (idxg = i16(3); D.readItemSize > idxg; idxg = i16(idxg + 1)) {
            if ((((D.worldObjects[idxg].targetFlags & 0x500) && ((D.worldObjects[idxg].targetFlags & 0xa00) === 0)) && ((baseDistm[2] = abs(itemDistance(D.targets[0].targetIdx, idxg) - baseDistm[0])) < swapTmpn)) && (D.targets[0].baseIdx !== idxg)) {
                D.playerStartLoc = idxg;
                swapTmpn = i16(baseDistm[2]);
            }
        }
        strcpy(D.startLocStr, getItemCoordStr(D.playerStartLoc));
        if (D.targets[0].missionType === 7) {
            positionUnit(0, D.targets[0].targetIdx);
            D.flightUnits[0].waypointIdx = D.playerStartLoc;
            D.flightUnits[0].flags = D.flightUnits[0].flags | 4;
            D.escortMissionFlag = 0;
            D.playerStartLoc = D.targets[0].targetIdx;
        } else {
            positionUnit(0, D.playerStartLoc);
            D.flightUnits[0].waypointIdx = D.targets[0].targetIdx;
            D.flightUnits[0].flags = D.flightUnits[0].flags | 4;
            D.escortMissionFlag = 0;
            D.missionDistAccum = idiv(itemDistance(D.playerStartLoc, D.targets[0].targetIdx), (D.flightUnits[D.escortMissionFlag].maxSpeed >> 6) * 2);
        }
    }
    if (D.targets[0].missionType === 8) {
        positionUnit(0, D.targets[0].targetIdx);
        if ((D.flightUnits[0].planeType === 2) && (D.savedTheater === 1)) {
            D.flightUnits[0].planeType = 0xc;
        }
        D.flightUnits[0].flags = D.flightUnits[0].flags | 0x40;
        D.escortMissionFlag = 0;
        D.playerStartLoc = D.flightUnits[0].waypointIdx = D.targets[0].targetIdx;
    }
    if (D.escortMissionFlag === 0) {
        D.flightUnits[0].fuel = 19999;
    }
    for (idxg = i16(0); idxg < 2; idxg = i16(idxg + 1)) {
        strcpy(D.targets[idxg].coord, getItemCoordStr(D.targets[idxg].targetIdx));
        if (D.targets[idxg].targetIdx < 3) {
            swapTmpn = i16(0x7fff);
            for (slotk = i16(3); D.readItemSize > slotk; slotk = i16(slotk + 1)) {
                if ((((D.worldObjects[slotk].targetFlags & 0x500) === 0) && (itemDistance(slotk, D.targets[idxg].targetIdx) < swapTmpn)) && (D.worldObjects[slotk].unitRef !== 0)) {
                    swapTmpn = i16(itemDistance(slotk, D.targets[idxg].targetIdx));
                    D.worldObjects[D.targets[idxg].targetIdx].unitRef = D.worldObjects[slotk].unitRef;
                }
            }
        }
    }
    D.targets[0].distance = D.missionDistAccum >> 4;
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
    if (D.targets[0].missionCode & 0x10) {
        D.missionTargetX = ((D.missionTargetX >> 10) << 10) + 0x200;
        D.missionTargetY = ((D.missionTargetY >> 10) << 10) + 0x200;
    }
    for (idxg = i16(0); idxg < (D.flightUnitCount - 4); idxg = i16(idxg + 1)) {
        if (D.flightUnits[idxg].flags & 0x80) {
            maxRangeg = i16((idiv(baseDistm[0], 4)) * (4 - D.savedField3e));
            if (D.flightUnits[idxg].flags & 0x40) {
                maxRangeg = i16(baseDistm[0] << 1);
            }
            do {
                baseDistm[2] = randomInt(D.worldObjectCount - 3) + 3;
            } while ((D.worldObjects[baseDistm[2]].targetFlags & 0x100) || (approxDistance(D.missionMidX - D.worldObjects[baseDistm[2]].x_coord, D.missionMidY - D.worldObjects[baseDistm[2]].y_coord) > (maxRangeg = i16(maxRangeg + 0x10))));
            positionUnit(idxg, baseDistm[2]);
            maxRangeg = i16(0x3000);
            baseBearingf = i16(calcBearing(D.worldObjects[D.targets[0].baseIdx].x_coord - D.flightUnits[idxg].x, D.flightUnits[idxg].y - D.worldObjects[D.targets[0].baseIdx].y_coord));
            for (slotk = i16(0); slotk < 8; slotk = i16(slotk + 1)) {
                waypointIdxi = i16(randomInt(D.worldObjectCount) + 1);
                if ((D.worldObjects[waypointIdxi].targetFlags & 0x400) === 0) {
                    bearing = i16(calcBearing(D.worldObjects[waypointIdxi].x_coord - D.flightUnits[idxg].x, D.flightUnits[idxg].y - D.worldObjects[waypointIdxi].y_coord));
                    if (abs(baseBearingf - bearing) < maxRangeg) {
                        maxRangeg = i16(abs(baseBearingf - bearing));
                        D.flightUnits[idxg].waypointIdx = waypointIdxi;
                        break;
                    }
                }
            }
        }
        if ((D.flightUnits[idxg].flags & 0x100) && (D.escortMissionFlag !== (-1))) {
            positionUnit(idxg, D.playerStartLoc);
            D.flightUnits[idxg].fuel = 19999;
        }
        if (idxg !== 0) {
            baseDistm[2] = 0;
            do {
                waypointIdxi = i16(randomInt(D.worldObjectCount - 3) + 3);
            } while ((((D.worldObjects[waypointIdxi].targetFlags & 0x801) !== 1) || (D.worldObjects[waypointIdxi].patrolCount !== 0)) && ((baseDistm[2]++) < 20));
            D.worldObjects[waypointIdxi].occupantType = D.flightUnits[idxg].planeType;
            D.worldObjects[waypointIdxi].patrolCount = randomInt(D.savedTheater + 1) + 1;
        }
    }
    for (idxg = i16(0); D.groundUnitCount > idxg; idxg = i16(idxg + 1)) {
        unitTypej = i16(D.worldObjects[idxg].unitType);
        if ((unitTypej !== 0) && (unitTypej !== 0x15)) {
            switch (((((comm.gameData.field3a !== 0) ? 1 : 0)) + randomInt(5)) + D.savedField3e) {
            case 0:
            case 1:
            case 3:
                unitTypej = i16(D.unitTypeRemapTable[unitTypej].downgrade);
                break;
            case 5:
            case 7:
            case 8:
                unitTypej = i16(D.unitTypeRemapTable[unitTypej].upgrade);
                break;
            }
            D.worldObjects[idxg].unitType = unitTypej;
            if ((D.worldObjects[idxg].targetFlags & 8) && (((comm.gameData.field3a + D.savedField3e) + 2) < randomInt(10))) {
                D.worldObjects[idxg].unitType = 0;
            }
        }
    }
    for (randIdxb = i16(0); randIdxb < 16; randIdxb = i16(randIdxb + 1)) {
        for (randYn = i16(0); randYn < 16; randYn = i16(randYn + 1)) {
            if ((D.terrainGrid[(randYn) * 16 + randIdxb] & 0x10) && (randomInt(5) >= D.savedField3e)) {
                D.terrainGrid[(randYn) * 16 + randIdxb] = D.terrainGrid[(randYn) * 16 + randIdxb] & 0xef;
            }
        }
    }
    comm.commData.weaponType[0] = 1;
    comm.commData.weaponType[2] = (randomInt(2) ? 9 : 5);
    comm.commData.weaponType[3] = 0;
    comm.commData.weaponType[1] = 2;
    comm.commData.flightTime = totalDist * 12;
    if ((totalDist * 12) > 10000) {
        comm.commData.weaponType[2] = 0x11;
    }
    i = i16(0);
    for (idxg = i16(0); idxg < 2; idxg = i16(idxg + 1)) {
        weaponb = i16(-1);
        if ((D.targets[idxg].missionType === 1) && (i === 0)) {
            weaponb = i16(0x10);
            i = i16(1);
        }
        if ((D.targets[idxg].missionType === 4) || (D.targets[idxg].missionType === 3)) {
            weaponb = i16(0x12);
        }
        if (D.targets[idxg].missionType === 2) {
            weaponb = i16(pickWeapon(D.wldReadBuf7[D.worldObjects[D.targets[idxg].targetIdx].objectIdx & 0x7f] & 0xf));
        }
        if (weaponb !== (-1)) {
            comm.commData.weaponType[idxg] = weaponb;
        }
    }
    if ((comm.gameData.field3c & 2) && (D.savedTheater === 0)) {
        if (comm.gameData.field3c & 1) {
            comm.commData.weaponType[0] = 5;
            comm.commData.weaponType[2] = 1;
        } else {
            comm.commData.weaponType[0] = 1;
            comm.commData.weaponType[2] = 5;
        }
        comm.commData.weaponType[3] = 0;
        if ((totalDist * 12) > 10000) {
            comm.commData.weaponType[3] = 0x11;
        }
    }
    idxg = i16(0);
    do {
        comm.commData.weaponCount[idxg] = D.weaponLoadouts[comm.commData.weaponType[idxg]];
    } while ((idxg = i16(idxg + 1)) < 4);
    missionBitsd = i16(((D.targets[0].missionNum + D.targets[1].missionNum) & 0xf) << 8);
    if ((D.targets[0].missionType === 4) || (D.targets[1].missionType === 4)) {
        comm.commData.nightMission = 1;
    } else {
        comm.commData.nightMission = (comm.gameData.field42 ? ((randomInt(10) !== 0) ? 1 : 0) : ((randomInt(10) > 2) ? 1 : 0));
    }
    formatTime(D.timeStr1, missionBitsd);
    formatTime(D.timeStr2, D.missionDistAccum + missionBitsd);
    formatTime(D.timeStr3, (D.missionDistAccum + missionBitsd) + 450);
    D.missionDistAccum = D.missionDistAccum - ((D.missionDistAccum + missionBitsd) % 150);
}
