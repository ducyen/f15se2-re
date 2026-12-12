/* Translated from egcombat.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Projectile, TileObject } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { addTileEntry, drawNearestTileObject, findNearestTileObject } from './eg3dmap';
import { appendMapEvent, placeString, scheduleEventCheck, scheduleTimedEvent } from './egframe';
import { makeSound } from './egkeys';
import { clampRange, computeBearing, cosMul, randomRange, rangeApprox, shapeDataOffset, signOf, sinMul } from './egmath';
import { drawNumber, fillRectBoth, hudMessage, missileTargetCompat, plotMapObject, readMapPixelColor, redrawTacMap, refreshActivePanel, setDrawColor, setTimedMessage, switchIndicatorColor } from './egtacmap';
import { computeLoftAngle, findWaypointEntry, getTargetSymbol, isTargetOverWater } from './egtgt2';
import { computeThreatRangeBearing, updateThreatAlert } from './egthreat';
import { abs, itoa, strcat, strcpy } from './egext';
import { host } from './host';
void D; void ADDR; void mem; void comm; void at;

export function fireAirThreat(objIdx: number = 0): void {
    objIdx = i16(objIdx);
    let p: number = 0;
    let a: number = 0;
    let b: number = 0;
    let c: number = 0;
    const bearing__ = new Int16Array(1);
    let e: number = 0;
    let f: number = 0;
    const acqRange__ = new Uint16Array(1);
    let h: number = 0;
    let idx: number = 0;
    let slot: number = 0;
    let k: number = 0;
    let l: number = 0;
    let range: number = 0;
    let n: number = 0;
    idx = i16(D.aircraftTypes[D.g_threatSpec].modelId);
    range = i16(computeThreatRangeBearing(D.g_simObjects[objIdx].posX, D.g_simObjects[objIdx].posY, D.g_simObjects[objIdx].alt, idx, bearing__, acqRange__));
    D.g_threatToneLevel = 4;
    if ((u16(range)) > acqRange__[0]) {
        D.g_simObjects[objIdx].damage = D.g_simObjects[objIdx].damage + ((((D.g_difficultyTier + D.g_missionStatus) * 16) + 0x20) >> ((((D.g_playerPlaneFlags & 0x10) !== 0) ? 1 : 0)));
        if (D.g_simObjects[objIdx].damage > 0xc0) {
            ++D.g_enemyAlertFlag;
            D.g_simObjects[objIdx].flags.b[1] = D.g_simObjects[objIdx].flags.b[1] | 0x40;
            updateThreatAlert();
            slot = i16(objIdx % (D.g_missionStatus + 1));
            if (((((D.g_missionStatus * 2) >= D.g_enemyThreatCount) && (D.g_projectiles[slot].ttl === 0)) && (acqRange__[0] > 8)) && (abs(bearing__[0] - D.g_simObjects[objIdx].heading.w) < 0x1800)) {
                idx = i16(D.g_simObjects[objIdx].weaponType);
                if (u16(D.sams[idx].lockRange) > (acqRange__[0] >> 1)) {
                    if ((u16(-((D.g_missionStatus * 3) - 0x10))) < acqRange__[0]) {
                        if (acqRange__[0] < 0x1000) {
                            if (idx !== 0) {
                                idx = i16(idx);
                                D.g_projectiles[slot].mapX = D.g_simObjects[objIdx].posX;
                                D.g_projectiles[slot].mapY = D.g_simObjects[objIdx].posY;
                                slot = i16(slot);
                                objIdx = i16(objIdx);
                                D.g_projectiles[slot].alt = D.g_simObjects[objIdx].alt - 25;
                                D.g_projectiles[slot].speed = D.sams[idx].maxSpeed >> 6;
                                D.g_projectiles[slot].worldX = D.g_simObjects[objIdx].heading.w;
                                D.g_projectiles[slot].worldY = D.g_simObjects[objIdx].pitch - 0x400;
                                D.g_projectiles[slot].worldZ = D.g_simObjects[objIdx].bank.w;
                                D.g_projectiles[slot].ttl = i16(idiv(((D.sams[idx].lockRange) << 3) * (D.g_frameRateScaling), D.g_projectiles[slot].speed));
                                D.g_projectiles[slot].specIdx = idx;
                                slot = i16(slot);
                                D.g_projectiles[slot].targetRef = -objIdx;
                                idx = i16(idx);
                                strcpy(D.strBuf, D.sams[idx].name);
                                strcat(D.strBuf, " fired by ");
                                strcat(D.strBuf, D.aircraftTypes[D.g_threatSpec].name);
                                hudMessage(D.strBuf);
                                makeSound(6, 2);
                                ++comm.commData.restartFlag;
                                scheduleEventCheck(objIdx + 0x20, 2);
                                if (randomRange(4) === 0) {
                                    D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] | 4;
                                }
                            }
                        }
                    }
                }
            }
        }
        D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] | 8;
    } else {
        D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] & 0xf7;
        D.g_simObjects[objIdx].damage = D.g_simObjects[objIdx].damage - 0x20;
    }
    D.g_simObjects[objIdx].damage = clampRange(D.g_simObjects[objIdx].damage, 0, 0xff);
}

export function spawnEnemyAircraft(slot: number = 0, objType: number = 0): void {
    slot = i16(slot);
    objType = i16(objType);
    let spec: number = 0;
    spec = i16(D.g_simObjects[slot].spec);
    D.g_simObjects[slot].heading.w = (D.g_northSouthSign === 1 ? 0 : 0x8000);
    if (D.g_planeTable.planes[objType].flags & 0x200) {
        D.g_simObjects[slot].posX = (D.g_northSouthSign * 3) + D.g_planeTable.planes[objType].mapX;
        D.g_simObjects[slot].posY = D.g_planeTable.planes[objType].mapY - (D.g_northSouthSign * 12);
        D.g_simObjects[slot].alt = 140;
        D.g_simObjects[slot].speed = 100;
        D.g_simObjects[slot].heading.b[1] = D.g_simObjects[slot].heading.b[1] + 0xfc;
    } else {
        D.g_simObjects[slot].posX = D.g_planeTable.planes[objType].mapX;
        D.g_simObjects[slot].posY = (30 * D.g_northSouthSign) + D.g_planeTable.planes[objType].mapY;
        D.g_simObjects[slot].alt = 12;
        D.g_simObjects[slot].speed = 10;
    }
    D.g_simObjects[slot].worldX = (D.g_simObjects[slot].posX) << 5;
    D.g_simObjects[slot].worldY = (D.g_simObjects[slot].posY) << 5;
    D.g_simObjects[slot].pitch = 0;
    D.g_simObjects[slot].bank.w = 0;
    D.g_simObjects[slot].flags.w = D.g_simObjects[slot].flags.w | 0x403;
    D.g_simObjects[slot].objType = objType;
    D.g_simObjects[slot].timer = i16(idiv(((D.aircraftTypes[spec].range) << 11) * (D.g_frameRateScaling), D.aircraftTypes[spec].maxSpeed));
    D.g_simObjects[slot].terrainColor = readMapPixelColor(D.g_planeTable.planes[objType].mapX, D.g_planeTable.planes[objType].mapY);
    if (D.g_padlockAircraft === (-1)) {
        D.g_simObjects[slot].flags.b[1] = D.g_simObjects[slot].flags.b[1] & 0xfe;
    }
    placeString(objType);
    strcat(D.strBuf, " - ");
    strcat(D.strBuf, D.aircraftTypes[D.g_simObjects[slot].spec].name);
    strcat(D.strBuf, " taking off");
    if (slot < (D.g_groundUnitCount - 4)) {
        hudMessage(D.strBuf);
    }
}

export function updateThreatTargeting(): void {
    let slot: number = 0;
    let scan: number = 0;
    let mode: number = 0;
    let spec: number = 0;
    let locked: number = 0;
    let aimY: number = 0;
    let bestIdx: number = 0;
    let step: number = 0;
    let delta: number = 0;
    let viewX: number = 0;
    let viewY: number = 0;
    let alt0: number = 0;
    let bear: number = 0;
    let wpX: number = 0;
    let wpY: number = 0;
    let ring: number = 0;
    let acq: number = 0;
    let wp: number = 0;
    let best: number = 0;
    let dist: number = 0;
    switchIndicatorColor(0, 8);
    switchIndicatorColor(1, 8);
    if (D.mapEvents[0].ttl !== 0) {
        viewX = i16(D.mapEvents[0].mapX);
        viewY = i16(D.mapEvents[0].mapY);
    } else {
        viewX = i16(D.g_viewX_);
        viewY = i16(D.g_viewY_);
    }
    for (slot = i16(0); slot < 12; slot = i16(slot + 1)) {
        if (D.g_projectiles[slot].ttl !== 0) {
            spec = i16(D.g_projectiles[slot].specIdx);
            locked = i16(0);
            aimY = i16(0);
            mode = i16(D.sams[spec].weaponClass);
            if (slot < 8) {
                slot = i16(slot);
                plotMapObject(D.g_projectiles[slot].mapX, D.g_projectiles[slot].mapY, D.g_projectiles[slot].targetLock);
                alt0 = i16(D.g_viewZ);
                locked = i16(samCanAcquireTarget(slot, viewX, viewY, D.g_viewZ, mode));
                best = u16(D.g_acqRange);
                aimY = i16(D.g_acqAimY);
                scan = i16(1);
                do {
                    if (((D.mapEvents[scan].type === 1) && (mode <= 0)) || ((D.mapEvents[scan].type === 2) && (((mode === 1) || (mode === 2)) || ((mode === 3) && ((-((D.g_missionStatus * 12) - 0x40)) > abs(abs(i16(aimY - D.g_ourHead) >> 8) - 0x40)))))) {
                        acq = i16(samCanAcquireTarget(slot, D.mapEvents[scan].mapX, D.mapEvents[scan].mapY, D.g_viewZ, mode));
                        if (acq !== 0) {
                            aimY = i16(acq);
                            locked = i16(0);
                        }
                    }
                    scan = i16(scan + 1);
                } while (scan < 4);
                if (best > 0x200) {
                    if ((D.g_projectiles[slot].targetRef > 2) && (!(D.g_planeTable.planes[D.g_projectiles[slot].targetRef].flags & 0x10))) {
                        locked = i16(0);
                    }
                    if ((D.g_projectiles[slot].targetRef <= 0) && (!(D.g_simObjects[-D.g_projectiles[slot].targetRef].flags.b[0] & 8))) {
                        locked = i16(0);
                    }
                }
                if ((D.g_projectiles[slot].speed < (D.sams[spec].maxSpeed >> 6)) && (D.frameTick & 1)) {
                    ++D.g_projectiles[slot].speed;
                }
            } else {
                best = u16(0x7fff);
                if (mode === 7) {
                    for (scan = i16(0); scan < D.g_groundUnitCount; scan = i16(scan + 1)) {
                        if ((D.g_simObjects[scan].flags.b[0] & 2) && (D.g_simObjects[scan].speed !== 0)) {
                            acq = i16(samCanAcquireTarget(slot, D.g_simObjects[scan].posX, D.g_simObjects[scan].posY, D.g_simObjects[scan].alt, mode));
                            if ((u16(D.g_acqRange) < best) && (acq !== 0)) {
                                aimY = i16(D.g_acqAimY);
                                best = u16(D.g_acqRange);
                                bestIdx = i16(scan);
                                alt0 = i16(D.g_simObjects[scan].alt);
                                locked = i16(1);
                                if (best < 0x180) {
                                    D.g_simObjects[scan].flags.b[0] = D.g_simObjects[scan].flags.b[0] | 0x10;
                                    scheduleEventCheck(scan + 0x20, 1);
                                }
                            }
                        }
                    }
                }
                if ((D.g_projectiles[slot].speed < (D.sams[spec].maxSpeed >> 6)) && (D.frameTick & 1)) {
                    ++D.g_projectiles[slot].speed;
                    aimY = i16(D.g_projectiles[slot].worldX);
                }
                if ((((mode === 4) || (mode === 6)) || (mode === 5)) || (mode === 28)) {
                    if (D.g_projectiles[slot].targetLock === (-1)) {
                        for (scan = i16(0); scan < D.g_planeCount; scan = i16(scan + 1)) {
                            if ((((mode !== 4) || (D.g_planeTable.planes[scan].active !== 0)) && ((((mode === 5) || (mode === 6)) && (D.g_planeTable.planes[scan].flags & 8)) || ((mode !== 5) && (!(D.g_planeTable.planes[scan].flags & 8))))) && ((acq = i16(samCanAcquireTarget(slot, D.g_planeTable.planes[scan].mapX, D.g_planeTable.planes[scan].mapY, 0, mode)), (((u16(D.g_acqRange) < best) && (acq !== 0)) ? 1 : 0)))) {
                                aimY = i16(D.g_acqAimY);
                                best = u16(D.g_acqRange);
                                bestIdx = i16(scan);
                                alt0 = i16(0);
                                locked = i16(1);
                            }
                        }
                    } else {
                        scan = i16(D.g_projectiles[slot].targetLock);
                        acq = i16(samCanAcquireTarget(slot, D.g_planeTable.planes[scan].mapX, D.g_planeTable.planes[scan].mapY, 0, mode));
                        if (acq !== 0) {
                            aimY = i16(D.g_acqAimY);
                            best = u16(D.g_acqRange);
                            bestIdx = i16(scan);
                            alt0 = i16(0);
                            locked = i16(1);
                            if (best < 0xc0) {
                                scheduleEventCheck(scan + 0x40, 1);
                            }
                        }
                    }
                }
            }
            if ((((locked !== 0) && (slot < 8)) && (abs(D.g_acqAimY - D.g_projectiles[slot].worldX) < 0x1000)) && (D.mapEvents[0].ttl === 0)) {
                if ((mode <= 0) && (D.frameTick & 2)) {
                    switchIndicatorColor(1, 0xc);
                }
                if ((mode !== 0) && (!(D.frameTick & 2))) {
                    switchIndicatorColor(0, 0xe);
                }
                if (((D.frameTick & 3) === 0) && (best < (u16(D.g_projectiles[slot].speed << 5)))) {
                    makeSound(10, 1);
                    scheduleEventCheck(slot, 2);
                }
            }
            if ((aimY !== 0) && (locked !== 0)) {
                delta = i16(aimY - D.g_projectiles[slot].worldX);
                if (slot < 8) {
                    delta = i16(clampRange(delta, (-(D.g_missionStatus + 1)) << 8, (D.g_missionStatus + 1) << 8));
                }
                delta = i16(clampRange(delta, -(D.sams[spec].turnRate * 0x80), D.sams[spec].turnRate * 0x80));
                D.g_projectiles[slot].worldX = D.g_projectiles[slot].worldX + (idiv(delta << 2, D.g_frameRateScaling));
                D.g_projectiles[slot].worldZ = delta << 1;
                if ((slot < 8) && (best < 0x400)) {
                    aimY = i16(computeBearing((alt0 - D.g_projectiles[slot].alt) >> 4, abs(i16(best))));
                } else {
                    aimY = i16(computeBearing(((alt0 - D.g_projectiles[slot].alt) >> 5) + ((abs(i16(best)) > 0x140 ? abs(i16(best)) >> 3 : 0)), abs(i16(best))));
                }
                bear = i16(aimY - D.g_projectiles[slot].worldY);
                bear = i16(clampRange(bear, -(D.sams[spec].turnRate << 0xb), D.sams[spec].turnRate << 9));
                D.g_projectiles[slot].worldY = D.g_projectiles[slot].worldY + (idiv(bear << 2, D.g_frameRateScaling));
            } else {
                if ((D.g_projectiles[slot].worldY > 0) && (mode !== 30)) {
                    D.g_projectiles[slot].worldY = D.g_projectiles[slot].worldY - (idiv(signOf(D.g_projectiles[slot].worldY) << 0xc, D.g_frameRateScaling));
                }
            }
            if ((mode === 28) && (D.g_projectiles[slot].worldY > (-0x800))) {
                D.g_projectiles[slot].worldY = -0x800;
            }
            if ((mode === 30) || (D.g_projectiles[slot].alt === 1)) {
                if ((D.g_projectiles[slot].worldY = D.g_projectiles[slot].worldY - (idiv(0x800, D.g_frameRateScaling))) < D.g_projectiles[slot].targetRef) {
                    D.g_projectiles[slot].worldY = D.g_projectiles[slot].targetRef;
                }
            }
            step = i16(idiv(cosMul(D.g_projectiles[slot].worldY, D.g_projectiles[slot].speed) << 3, D.g_frameRateScaling));
            if (mode === 30) {
                step = i16(idiv(step, 2));
                D.g_projectiles[slot].alt = D.g_projectiles[slot].alt + sinMul(D.g_projectiles[slot].worldY, idiv(D.g_projectiles[slot].speed << 7, D.g_frameRateScaling));
            } else {
                D.g_projectiles[slot].alt = D.g_projectiles[slot].alt + sinMul(D.g_projectiles[slot].worldY, idiv((u8(D.g_projectiles[slot].speed)) << 8, D.g_frameRateScaling));
            }
            D.g_projectiles[slot].mapX = D.g_projectiles[slot].mapX + sinMul(D.g_projectiles[slot].worldX, step);
            D.g_projectiles[slot].mapY = D.g_projectiles[slot].mapY - cosMul(D.g_projectiles[slot].worldX, step);
            --at(Projectile, ptrAdd(D.g_projectiles, (slot) * 24)).ttl;
            if (slot < 8) {
                if (locked === 0) {
                    D.g_projectiles[slot].alt = (D.g_projectiles[slot].alt & ~0xff) | ((u8(D.g_projectiles[slot].alt) & 0xfe) & 0xff);
                } else {
                    D.g_projectiles[slot].alt = (D.g_projectiles[slot].alt & ~0xff) | ((u8(D.g_projectiles[slot].alt) | 1) & 0xff);
                }
            }
            D.g_posVisibleFlag = (D.g_posVisibleFlag & ~0xff) | ((0) & 0xff);
            if ((slot & 3) === (D.frameTick & 3)) {
                testWorldPosVisible(D.g_projectiles[slot].mapX, D.g_projectiles[slot].mapY, D.g_projectiles[slot].alt);
            }
            if ((D.g_projectiles[slot].alt < 0) || ((i8(D.g_posVisibleFlag)) !== 0)) {
                D.g_hitMapX = D.g_projectiles[slot].mapX;
                D.g_hitMapY = D.g_projectiles[slot].mapY;
                D.g_hitAlt = D.g_projectiles[slot].alt;
                D.g_hitEffectTimer = 0xfffd;
                D.g_savedSamTtl = D.g_projectiles[slot].ttl;
                at(Projectile, ptrAdd(D.g_projectiles, (slot) * 24)).ttl = 0;
                strcpy(D.strBuf, D.missiles[D.g_projectiles[slot].weaponIdx].longName);
                if (((mode === 30) || (mode === 29)) || (mode === 28)) {
                    scheduleTimedEvent(0, 1);
                    makeSound(2, 2);
                    strcat(D.strBuf, " misses ");
                    dist = u16(rangeApprox(D.g_hitMapX - D.g_planeTable.planes[D.g_loftTargetIdx].mapX, D.g_hitMapY - D.g_planeTable.planes[D.g_loftTargetIdx].mapY));
                    msg_done: {
                    if (dist < (u16(idiv(0x100, D.g_missionStatus + 1)))) {
                        destroyGroundTarget(D.g_loftTargetIdx);
                        strcat(D.strBuf, " destroyed by ");
                        strcat(D.strBuf, D.missiles[D.g_projectiles[slot].weaponIdx].longName);
                        D.g_hitEffectTimer = 8;
                        D.g_hitAlt = 0;
                    } else {
                        wp = i16(findWaypointEntry(D.g_hitMapX, D.g_hitMapY));
                        if ((wp === (-1)) || (D.g_planeTable.planes[wp].flags & 0x80)) {
                            break msg_done;
                        }
                        wpX = i16(i16(at(TileObject, D.g_nearestTileObj).x >> 5));
                        wpY = i16(-((i16(at(TileObject, D.g_nearestTileObj).y >> 5)) - 0x8000));
                        dist = u16(rangeApprox(D.g_hitMapX - wpX, D.g_hitMapY - wpY));
                        if (dist >= (u16(idiv(0x180, D.g_missionStatus + 2)))) {
                            break msg_done;
                        }
                        destroyGroundTarget(wp);
                        strcat(D.strBuf, " destroyed by ");
                        strcat(D.strBuf, D.missiles[D.g_projectiles[slot].weaponIdx].longName);
                        D.g_hitEffectTimer = 8;
                        D.g_hitAlt = 0;
                    }
                    }
                    hudMessage(D.strBuf);
                } else if ((slot >= 8) && (D.g_projectiles[slot].ttl > (D.g_frameRateScaling * 2))) {
                    strcat(D.strBuf, " ground impact");
                    hudMessage(D.strBuf);
                }
            }
            if ((((abs(alt0 - D.g_projectiles[slot].alt) >> 5) + best) < (u16(idiv(D.g_projectiles[slot].speed << 4, D.g_frameRateScaling)))) && (locked !== 0)) {
                D.g_hitMapX = D.g_projectiles[slot].mapX;
                slot = i16(slot);
                D.g_hitMapY = D.g_projectiles[slot].mapY;
                D.g_hitAlt = D.g_projectiles[slot].alt;
                D.g_hitEffectTimer = 8;
                if (D.g_projectiles[slot].ttl !== 0) {
                    D.g_savedSamTtl = D.g_projectiles[slot].ttl;
                }
                D.g_projectiles[slot].ttl = 0;
                if (slot < 8) {
                    if (D.mapEvents[0].ttl === 0) {
                        strcpy(D.strBuf, "Hit by ");
                        strcat(D.strBuf, D.sams[spec].name);
                        hudMessage(D.strBuf);
                        bombTarget();
                        ring = i16((D.frameTick >> 1) & 7);
                        D.g_particles[ring].posX = D.g_hitMapX;
                        D.g_particles[ring].posY = D.g_hitMapY;
                        D.g_particles[ring].alt = D.g_hitAlt;
                        if (!(D.g_playerPlaneFlags & 0x1000)) {
                            appendMapEvent(5, spec);
                        }
                    }
                } else {
                    if (mode === 7) {
                        destroyAircraft(bestIdx);
                        ring = i16((D.frameTick >> 1) & 7);
                        D.g_particles[ring].posX = D.g_hitMapX = D.g_simObjects[bestIdx].posX;
                        D.g_particles[ring].posY = D.g_hitMapY = D.g_simObjects[bestIdx].posY;
                        bestIdx = i16(bestIdx);
                        ring = i16(ring);
                        D.g_particles[ring].alt = D.g_hitAlt = D.g_simObjects[bestIdx].alt;
                    } else {
                        if ((missileTargetCompat(D.g_projectiles[slot].weaponIdx, bestIdx) > randomRange(4)) || ((u16(D.g_frameRateScaling * 10)) <= u16(D.g_savedSamTtl))) {
                            destroyGroundTarget(bestIdx);
                        } else {
                            strcpy(D.strBuf, "Ineffective");
                        }
                        D.g_projectiles[slot].ttl = 0;
                        D.g_threatActiveTimer = D.g_threatTimerInit;
                        D.g_threatRefX = D.g_hitMapX;
                        D.g_threatRefY = D.g_hitMapY;
                        D.g_threatRefZ = 3000;
                    }
                    strcat(D.strBuf, " hit by ");
                    strcat(D.strBuf, D.sams[spec].name);
                    hudMessage(D.strBuf);
                }
            }
            if ((slot < 8) && (D.g_projectiles[slot].ttl !== 0)) {
                D.g_projectiles[slot].targetLock = readMapPixelColor(D.g_projectiles[slot].mapX, D.g_projectiles[slot].mapY);
                if (D.frameTick & 1) {
                    plotMapObject(D.g_projectiles[slot].mapX, D.g_projectiles[slot].mapY, 0xe);
                }
            }
        }
    }
}

export function samCanAcquireTarget(slot: number = 0, targetX: number = 0, targetY: number = 0, targetAlt: number = 0, mode: number = 0): number {
    slot = i16(slot);
    targetX = i16(targetX);
    targetY = i16(targetY);
    targetAlt = i16(targetAlt);
    mode = i16(mode);
    let bearDiff: number = 0;
    let range: number = 0;
    let dx: number = 0;
    let dy: number = 0;
    dx = i16(targetX - D.g_projectiles[slot].mapX);
    dy = i16(targetY - D.g_projectiles[slot].mapY);
    range = i16(rangeApprox(dx, dy));
    D.g_acqAimY = computeBearing(dx, -dy);
    if ((idiv(D.g_projectiles[slot].speed * 24, D.g_frameRateScaling)) > range) {
        D.g_acqRange = range;
        return i16(1);
    }
    bearDiff = i16(abs(D.g_acqAimY - D.g_projectiles[slot].worldX));
    if ((bearDiff > 0x1000) && (mode !== 3)) {
        if ((bearDiff > 0x6000) && (slot < 8)) {
            if ((idiv(D.g_projectiles[slot].speed << 4, D.g_frameRateScaling)) < range) {
                D.g_projectiles[slot].ttl = clampRange(D.g_projectiles[slot].ttl, 0, D.g_frameRateScaling << 4);
            }
        }
        return i16(0);
    }
    if (mode === 0) {
        if (abs(i16(D.g_projectiles[slot].worldX - D.g_ourHead)) > 0x2000) {
            return i16(0);
        }
    }
    if (mode === 0) {
        D.g_acqRange = range;
        return i16(1);
    }
    bearDiff = i16(abs(i16(D.g_projectiles[slot].worldX - D.g_ourHead)));
    if (abs(bearDiff - 0x4000) >= (0x2000 - (D.g_missionStatus * 2048))) {
        D.g_acqRange = range;
        return i16(1);
    }
    return i16(0);
}

export function destroyAircraft(objIdx: number = 0): void {
    objIdx = i16(objIdx);
    let eventType: number = 0;
    if (!(D.g_simObjects[objIdx].flags.b[0] & 0x20)) {
        D.aircraftTypes[D.g_simObjects[objIdx].spec].killCount = D.aircraftTypes[D.g_simObjects[objIdx].spec].killCount + 1;
        if (D.g_simObjects[objIdx].flags.w & 0x800) {
            --D.g_enemyAirRemaining;
        }
        if (objIdx === D.g_padlockAircraft) {
            D.g_padlockAircraft = -1;
        }
        D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] | 0x20;
        D.g_smokeSourceIdx = -1;
        D.g_wreckX = D.g_simObjects[objIdx].posX;
        D.g_wreckY = D.g_simObjects[objIdx].posY;
        D.g_wreckAlt = D.g_simObjects[objIdx].alt;
        D.g_wreckFallVel = 0x80;
        eventType = i16(3);
        appendMapEvent(eventType, ((D.g_simObjects[objIdx].flags.w & 0x4000 ? 0x80 : 0)) + D.g_simObjects[objIdx].spec);
        done: {
        if (D.g_simObjects[objIdx].speed !== 0) {
            break done;
        }
        D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w & 0x1c1;
        }
    }
    strcpy(D.strBuf, D.aircraftTypes[D.g_simObjects[objIdx].spec].name);
    makeSound(2, 2);
    if ((D.g_currentWeaponType === 1) && (objIdx === D.g_airTargetLock)) {
        D.g_lockedTargetKilled = 1;
    }
}

export function destroyGroundTarget(planeIdx: number = 0): void {
    planeIdx = i16(planeIdx);
    let eventType: number = 0;
    let slot: number = 0;
    const symbol__ = new Int16Array(1);
    placeString(planeIdx);
    eventType = i16(1);
    if ((D.g_planeTable.planes[planeIdx].flags & 0x80) === 0) {
        if (D.g_planeTable.planes[planeIdx].flags & 0x1000) {
            --D.g_enemyGroundRemaining;
        }
        D.g_nearestTileObj = findNearestTileObject((D.g_planeTable.planes[planeIdx].mapX) << 5, (0x8000 - (D.g_planeTable.planes[planeIdx].mapY)) << 5);
        if (planeIdx !== 0) {
            if (D.g_planeTable.planes[planeIdx].active === 0) {
                eventType = i16(12);
            }
            D.g_planeTable.planes[planeIdx].flags = (D.g_planeTable.planes[planeIdx].flags & ~0xff) | ((u8(D.g_planeTable.planes[planeIdx].flags) | 0x80) & 0xff);
            D.g_planeTable.planes[planeIdx].active = 0;
            for (slot = i16(0); slot < 2; slot = i16(slot + 1)) {
                if (D.g_targetSlots[slot].planeIndex === planeIdx) {
                    markTargetReached(slot);
                    eventType = i16(eventType | ((slot !== 0 ? 0x40 : 0x80)));
                    D.g_destroyedCueDeadline = D.frameTick + D.g_frameRateScaling;
                    makeSound(0, 2);
                }
            }
            appendMapEvent(eventType, planeIdx);
            symbol__[0] = i16(getTargetSymbol(planeIdx));
        } else {
            if (isTargetOverWater(planeIdx) !== 0) {
                symbol__[0] = i16(i8(D.g_waterTargetId[0]));
            } else {
                symbol__[0] = i16(i8(D.g_landTargetId[0]));
            }
            if (symbol__[0] !== at(TileObject, D.g_nearestTileObj).id) {
                ++D.g_tileKillTally[at(TileObject, D.g_nearestTileObj).id];
                appendMapEvent(2, at(TileObject, D.g_nearestTileObj).id);
            }
            poke_u8(ptrAdd(symbol__, 1), 0, peek_u8(ptrAdd(symbol__, 1), 0) | 1);
            D.g_planeTable.planes[planeIdx].nameIndex = symbol__[0];
        }
        if (D.g_nearestTileObj !== 0) {
            addTileEntry(D.g_nearestTileObj, shapeDataOffset(symbol__[0]), symbol__[0]);
        }
    }
    D.g_smokeSourceIdx = planeIdx;
    makeSound(2, 2);
    if ((D.g_currentWeaponType === 2) && (planeIdx === D.g_groundTargetLock)) {
        D.g_lockedTargetKilled = 1;
    }
    if (D.g_mapMode === 0) {
        redrawTacMap(D.g_viewX_, D.g_viewY_);
    }
    if (D.g_missionStatus < 2) {
        updateThreatAlert();
    }
}

export function markTargetReached(targetIdx: number = 0): number {
    targetIdx = i16(targetIdx);
    if (D.g_playerPlaneFlags & (0x4000 >> targetIdx)) {
        return i16(0);
    }
    if ((D.g_targetSlots[targetIdx].state === 4) || (D.g_targetSlots[targetIdx].state === 3)) {
        appendMapEvent(((targetIdx !== 0 ? 0x40 : 0x80)) + 0xb, 0);
    }
    if (targetIdx !== 0) {
        strcpy(D.strBuf, "Second. target");
        D.waypointIndex = 1;
        D.g_playerPlaneFlags = D.g_playerPlaneFlags | 0x2000;
    } else {
        strcpy(D.strBuf, "Primary target");
        D.waypointIndex = 2;
        D.g_playerPlaneFlags = D.g_playerPlaneFlags | 0x4000;
    }
    if ((D.g_playerPlaneFlags & 0x6000) === 0x6000) {
        D.waypointIndex = 3;
    }
    return i16(1);
}

export function bombTarget(): void {
    let hit: number = 0;
    if ((!(D.g_playerPlaneFlags & 0x1000)) && (D.g_autopilotEngaged !== (-1))) {
        hit = i16(0);
        while (hit <= D.g_missionStatus) {
            D.g_bombDamageMask = D.g_bombDamageMask | (1 << randomRange(8));
            ++D.g_gunHits;
            hit = i16(hit + 1);
        }
        refreshActivePanel(0x16);
        D.g_damageTakenFlag = 1;
        makeSound(0, 2);
    }
}

export function fireMissile(): void {
    let spec: number = 0;
    let tmp: number = 0;
    let weaponIdx: number = 0;
    let slot: number = 0;
    if (abs(D.g_ourRoll) > 0x3000) {
        return;
    }
    if (D.g_inLandingCorridor !== 0) {
        return;
    }
    if (D.g_ejectState !== 0) {
        return;
    }
    weaponIdx = i16(D.missleSpec[D.missileSpecIndex].weaponIdx);
    spec = i16(D.missiles[weaponIdx].specIndex);
    end: {
    if (D.missleSpec[D.missileSpecIndex].ammo === 0) {
        strcpy(D.strBuf, D.missiles[weaponIdx].longName);
        strcat(D.strBuf, ":0");
        setTimedMessage(D.strBuf);
        break end;
    }
    if (spec === 0) {
        return;
    }
    if (spec === (-1)) {
        return;
    }
    --D.missleSpec[D.missileSpecIndex].ammo;
    if (D.g_hudVisible !== 0) {
        setDrawColor(0);
        tmp = i16(D.ammoNumX[D.missileSpecIndex]);
        fillRectBoth(tmp - 1, 190, tmp + 2, 194);
        drawNumber(D.missleSpec[D.missileSpecIndex].ammo, tmp, 190, 0xc);
        strcpy(D.strBuf, D.missiles[weaponIdx].longName);
        strcat(D.strBuf, ":");
        strcat(D.strBuf, itoa(D.missleSpec[D.missileSpecIndex].ammo, D.g_itoaScratch, 10));
        setTimedMessage(D.strBuf);
    }
    slot = i16(-1);
    tmp = i16(8);
    do {
        if (D.g_projectiles[tmp].ttl === 0) {
            slot = i16(tmp);
        }
        tmp = i16(tmp + 1);
    } while (tmp < 12);
    check_end: {
    if (slot === (-1)) {
        break check_end;
    }
    D.g_projectiles[slot].mapX = D.g_viewX_;
    D.g_projectiles[slot].mapY = D.g_viewY_;
    D.g_projectiles[slot].alt = D.g_viewZ - 20;
    D.g_projectiles[slot].speed = (u16(D.g_velocity)) >> 11;
    slot = i16(slot);
    D.g_projectiles[slot].worldX = D.g_ourHead;
    D.g_projectiles[slot].worldY = D.g_ourPitch;
    D.g_projectiles[slot].worldZ = D.g_ourRoll;
    D.g_projectiles[slot].ttl = (i16(idiv(((D.sams[spec].lockRange) << (6 - ((D.sams[spec].weaponClass === 6 ? 3 : 2)))) * (D.g_frameRateScaling), (D.sams[spec].maxSpeed >> 6) + 1))) + 6;
    slot = i16(slot);
    if (D.g_projectiles[slot].ttl <= 6) {
        D.g_projectiles[slot].ttl = 999;
    }
    D.g_projectiles[slot].specIdx = spec;
    D.g_projectiles[slot].weaponIdx = weaponIdx;
    D.g_projectiles[slot].targetLock = -1;
    if (spec !== 30) {
        D.g_projectiles[slot].worldY = D.g_projectiles[slot].worldY - 0x1000;
    } else {
        D.g_projectiles[slot].targetRef = computeLoftAngle() - 0x400;
        D.g_loftTargetIdx = D.g_groundTargetLock;
    }
    if ((D.g_groundTargetLock >= 0) && (D.sams[spec].weaponClass === 6)) {
        D.g_projectiles[slot].targetLock = D.g_groundTargetLock;
    }
    if (((D.g_groundTargetLock >= 0) && (D.sams[spec].weaponClass === 5)) && (D.g_planeTable.planes[D.g_groundTargetLock].flags & 8)) {
        D.g_projectiles[slot].targetLock = D.g_groundTargetLock;
    }
    if (spec === 29) {
        D.g_projectiles[slot].worldY = 0xc000;
        D.g_projectiles[slot].speed = 1;
    }
    D.g_lastMissileSlot = slot;
    strcpy(D.strBuf, D.missiles[weaponIdx].longName);
    strcat(D.strBuf, " fired");
    hudMessage(D.strBuf);
    makeSound((D.sams[spec].lockRange !== 0 ? 18 : 24), 2);
    scheduleEventCheck(slot, 1);
    }
    if (D.g_activePanelMode === 0x15) {
        refreshActivePanel(0x15);
    }
    }
}

export function testWorldPosVisible(worldX: number = 0, worldY: number = 0, worldZ: number = 0): void {
    worldX = i16(worldX);
    worldY = i16(worldY);
    worldZ = i16(worldZ);
    D.g_posVisibleFlag = (D.g_posVisibleFlag & ~0xff) | ((0) & 0xff);
    drawNearestTileObject((worldX) << 5, (-((worldY) - 0x8000)) << 5, worldZ);
    // not in the original: below the relief height field
    if (host.relief && worldZ < host.relief.height(((worldX) << 5) >>> 0, ((-((worldY) - 0x8000)) << 5) >>> 0)) {
        D.g_posVisibleFlag = (D.g_posVisibleFlag & ~0xff) | 1;
    }
}
