/* Translated from egthreat.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { fireAirThreat, spawnEnemyAircraft, testWorldPosVisible } from './egcombat';
import { placeString, scheduleEventCheck } from './egframe';
import { makeSound } from './egkeys';
import { clampRange, computeBearing, cosMul, randomRange, rangeApprox, sinMul } from './egmath';
import { drawMapRangeArc, hudMessage, readMapPixelColor } from './egtacmap';
import { captureScopePanel, restoreScopePanel } from './egui';
import { abs, strcat } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function updateThreatSites(): void {
    let p: number = 0;
    let arcRadius: number = 0;
    let b: number = 0;
    let c: number = 0;
    let siteIdx: number = 0;
    let e: number = 0;
    if (((D.g_scopeSweepTimer === 0) || (D.g_prevScopeRange !== D.g_threatScopeRange)) && (D.g_hudVisible !== 0)) {
        if ((D.g_scopeSweepTimer === 0) && (D.g_mapMode === 0)) {
            restoreScopePanel();
            D.g_scopeArcStart = 0;
            D.g_scopeArcEnd = 0x100;
        }
    }
    for (siteIdx = i16(0); siteIdx < D.g_targetEntityCount; siteIdx = i16(siteIdx + 1)) {
        if (((D.g_planeTable.planes[siteIdx].active !== 0) && (!(D.g_planeTable.planes[siteIdx].flags & 0x80))) && ((((((siteIdx * (D.frameTick >> 10)) * 7) & 7) <= 7) || (D.g_planeTable.planes[siteIdx].alertLevel !== 0)) || ((D.g_planeTable.planes[siteIdx].flags & 0x100) !== 0))) {
            D.g_planeTable.planes[siteIdx].threatTimer = D.g_planeTable.planes[siteIdx].threatTimer - 1;
            if (D.g_planeTable.planes[siteIdx].threatTimer <= 0) {
                D.g_planeTable.planes[siteIdx].threatTimer = (idiv((i8(D.g_frameRateScaling)) << 8, (D.g_planeTable.planes[siteIdx].alertLevel >> 3) + 0x20)) + (idiv(siteIdx, 2));
            }
            if ((D.g_planeTable.planes[siteIdx].threatTimer === 4) && (D.g_scopeSweepTimer < 0)) {
                fireGroundThreat(siteIdx);
                D.g_planeTable.planes[siteIdx].flags = D.g_planeTable.planes[siteIdx].flags | 0x2;
            }
        } else {
            D.g_planeTable.planes[siteIdx].flags = D.g_planeTable.planes[siteIdx].flags & (~0x2);
        }
    }
    if (comm.commData.gfxModeNum === 0) {
        D.g_scopeArcColor = 0;
    }
    if ((((D.g_mapMode === 0) && (D.g_scopeSweepTimer > 0)) && (D.g_hudVisible !== 0)) && (D.g_scopeArcRange > 1)) {
        if ((D.g_detailLevel !== 0) && (comm.commData.gfxModeNum !== 0)) {
            captureScopePanel();
            arcRadius = i16((i16(idiv((clampRange(D.g_frameRateScaling - D.g_scopeSweepTimer, 1, D.g_frameRateScaling)) * (D.g_scopeArcRange), D.g_frameRateScaling))) << 6);
        } else {
            arcRadius = i16(D.g_scopeArcRange << 6);
            D.g_scopeArcRange = 0;
        }
        if (D.g_threatLabelTarget >= 0) {
            drawMapRangeArc(D.g_planeTable.planes[D.g_threatLabelTarget].mapX, D.g_planeTable.planes[D.g_threatLabelTarget].mapY, arcRadius, D.g_scopeArcColor, D.g_threatRadarFlag, D.g_scopeArcStart, D.g_scopeArcEnd);
        }
    }
    --D.g_scopeSweepTimer;
}

export function fireGroundThreat(planeIdx: number = 0): void {
    planeIdx = i16(planeIdx);
    let bearing = new Int16Array(11);
    let range = new Uint16Array(4);
    let clampedRange: number = 0;
    let threatType: number = 0;
    let slot: number = 0;
    let m: number = 0;
    let n: number = 0;
    let score: number = 0;
    threatType = i16(D.g_planeTable.planes[planeIdx].active);
    score = i16(computeThreatRangeBearing(D.g_planeTable.planes[planeIdx].mapX, D.g_planeTable.planes[planeIdx].mapY, 0, threatType, bearing, range));
    D.g_threatToneLevel = 0;
    if (score > 0) {
        clampedRange = i16(score);
        if (clampedRange > 99) {
            clampedRange = i16(99);
        }
        D.g_threatToneLevel = 4;
        if ((score + D.g_threatScopeRange) > 50) {
            D.g_threatToneLevel = 12;
        }
        if ((score + D.g_threatScopeRange) > 100) {
            D.g_threatToneLevel = 14;
        }
        D.g_scopeArcRange = score;
        D.g_scopeSweepTimer = D.g_frameRateScaling;
        D.g_threatLabelTarget = planeIdx;
        D.g_threatRadarFlag = D.aNone[threatType].flags & 1;
        if (D.g_planeTable.planes[planeIdx].alertLevel !== 0) {
            D.g_scopeArcStart = (bearing[0] >> 8) - 0x20;
            D.g_scopeArcEnd = (bearing[0] >> 8) + 0x20;
        }
        D.g_scopeArcColor = D.g_threatToneLevel;
        if (!((u8(D.g_planeTable.planes[planeIdx].flags)) & 4)) {
            D.g_planeTable.planes[planeIdx].flags = (D.g_planeTable.planes[planeIdx].flags & ~0xff) | ((u8(D.g_planeTable.planes[planeIdx].flags) | 4) & 0xff);
        }
    }
    if (u16(score) > range[0]) {
        D.g_planeTable.planes[planeIdx].alertLevel = D.g_planeTable.planes[planeIdx].alertLevel + (((D.g_difficultyTier + D.g_missionStatus) * 32) + 32);
        if (D.g_planeTable.planes[planeIdx].alertLevel > 255) {
            D.g_planeTable.planes[planeIdx].alertLevel = 255;
        }
        if (((!(D.g_planeTable.planes[planeIdx].flags & 0x100)) && (D.mapEvents[0].ttl === 0)) && (D.g_planeTable.planes[planeIdx].alertLevel > 0x7f)) {
            updateThreatAlert();
        }
        if (D.g_enemyThreatCount <= D.g_missionStatus) {
            if (D.g_planeTable.planes[planeIdx].alertLevel > 0xc0) {
                if (threatType !== 21) {
                    if (D.g_nearestThreatRange > 0x500) {
                        if ((u16(-((D.g_missionStatus * 3) - 20))) < range[0]) {
                            ++D.g_enemyAlertFlag;
                            if (D.g_planeTable.planes[planeIdx].alertLevel >= 250) {
                                slot = i16((D.g_missionStatus !== 0 ? planeIdx % D.g_missionStatus : 0));
                                if (D.g_projectiles[slot].ttl === 0) {
                                    if (u16(D.sams[threatType].lockRange) > (range[0])) {
                                        threatType = i16(threatType);
                                        D.g_projectiles[slot].mapX = D.g_planeTable.planes[planeIdx].mapX + 8;
                                        slot = i16(slot);
                                        planeIdx = i16(planeIdx);
                                        D.g_projectiles[slot].mapY = D.g_planeTable.planes[planeIdx].mapY;
                                        D.g_projectiles[slot].alt = 0;
                                        D.g_projectiles[slot].speed = 1;
                                        D.g_projectiles[slot].worldX = bearing[0];
                                        D.g_projectiles[slot].worldY = 0x4000;
                                        D.g_projectiles[slot].ttl = i16(idiv(((D.sams[threatType].lockRange) << 3) * (D.g_frameRateScaling), D.sams[threatType].maxSpeed >> 6));
                                        D.g_projectiles[slot].specIdx = threatType;
                                        D.g_projectiles[slot].targetRef = planeIdx;
                                        placeString(planeIdx);
                                        strcat(D.strBuf, " firing ");
                                        strcat(D.strBuf, D.sams[threatType]);
                                        hudMessage(D.strBuf);
                                        makeSound(6, 2);
                                        scheduleEventCheck(planeIdx + 0x40, 2);
                                        ++comm.commData.restartFlag;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        D.g_planeTable.planes[planeIdx].flags = (D.g_planeTable.planes[planeIdx].flags & ~0xff) | ((u8(D.g_planeTable.planes[planeIdx].flags) | 0x10) & 0xff);
    } else {
        D.g_planeTable.planes[planeIdx].flags = (D.g_planeTable.planes[planeIdx].flags & ~0xff) | ((u8(D.g_planeTable.planes[planeIdx].flags) & 0xef) & 0xff);
        D.g_planeTable.planes[planeIdx].alertLevel = D.g_planeTable.planes[planeIdx].alertLevel - 0x10;
        if (D.g_planeTable.planes[planeIdx].alertLevel < 0) {
            D.g_planeTable.planes[planeIdx].alertLevel = 0;
        }
    }
}

export function computeThreatRangeBearing(threatX: number = 0, threatY: number = 0, threatAlt: number = 0, threatType: number = 0, outBearing: any = 0, outRange: any = 0): number {
    threatX = i16(threatX);
    threatY = i16(threatY);
    threatAlt = i16(threatAlt);
    threatType = i16(threatType);
    let p: number = 0;
    let a: number = 0;
    let bearing: number = 0;
    let range: number = 0;
    let deltaX: number = 0;
    let deltaY: number = 0;
    let score: number = 0;
    if ((threatType === 0) || (threatType === (-1))) {
        return i16(0);
    }
    deltaX = i16(D.g_viewX_ - threatX);
    deltaY = i16(D.g_viewY_ - threatY);
    range = i16((u16(rangeApprox(deltaX, deltaY))) >> 6);
    bearing = i16(computeBearing(deltaX, -deltaY));
    score = u16(((score = u16(idiv(((D.aNone[threatType].dangerTier + (D.g_missionStatus * 2)) + 3) * D.aNone[threatType].lethality, 16))) * (((u16(D.g_viewZ)) >> 6) + 0x40)) >> 7);
    poke_i16(outBearing, 0, bearing);
    poke_i16(outRange, 0, range);
    return i16(score);
}

export function updateThreatAlert(): void {
    let planeIdx: number = 0;
    D.g_threatActiveTimer = D.g_threatTimerInit;
    if (D.mapEvents[0].ttl !== 0) {
        D.g_threatRefX = D.mapEvents[0].mapX;
        D.g_threatRefY = D.mapEvents[0].mapY;
    } else {
        D.g_threatRefX = D.g_viewX_;
        D.g_threatRefY = D.g_viewY_;
    }
    D.g_threatRefZ = D.g_viewZ;
    D.g_threatRefHead = D.g_ourHead;
    D.g_unusedEventHist0 = 0xff;
    for (planeIdx = i16(0); planeIdx < D.g_planeScanCount; planeIdx = i16(planeIdx + 1)) {
        if (D.g_planeTable.planes[planeIdx].active !== 0) {
            D.g_planeTable.planes[planeIdx].alertLevel = clampRange(D.g_planeTable.planes[planeIdx].alertLevel, ((D.g_missionStatus + D.g_difficultyTier) << 4) - 16, 0xff);
        }
    }
}

export function computeThreatScore(): number {
    let threatType: number = 0;
    let idx: number = 0;
    let score: number = 0;
    score = i16(0);
    for (idx = i16(0); idx < D.g_targetEntityCount; idx = i16(idx + 1)) {
        threatType = i16(D.g_planeTable.planes[idx].active);
        if (threatType !== 0) {
            score = i16(score + (idiv((D.aNone[threatType].lethality * D.aNone[threatType].dangerTier) * (D.g_missionStatus + 2), 64)));
        }
    }
    score = i16(idiv(score, 100));
    return i16(score);
}

export function updateObjects(): void {
    let candBearing: number = 0;
    let pitchCmd: number = 0;
    let viewBearing: number = 0;
    let aggrIdx: number = 0;
    let bearing: number = 0;
    let relBearing: number = 0;
    let tgtIdx: number = 0;
    let acRange: number = 0;
    let hdg: number = 0;
    let aspect: number = 0;
    let u0: number = 0;
    let e0: number = 0;
    let best: number = 0;
    let range: number = 0;
    let moveAmt: number = 0;
    let mode: number = 0;
    let fireOffset: number = 0;
    let objIdx: number = 0;
    let vel: number = 0;
    let scanIdx: number = 0;
    let pitchDelta: number = 0;
    let trackSlot: number = 0;
    let tgtX: number = 0;
    let deltaX: number = 0;
    let deltaY: number = 0;
    let rollCmd: number = 0;
    let horizMove: number = 0;
    let tgtY: number = 0;
    let smokeSlot: number = 0;
    let tgtZ: number = 0;
    if (((D.frameTick & 1) === 0) && (D.g_smokeSourceIdx === (-1))) {
        D.g_particles[(D.frameTick >> 1) & 7].posX = 0;
    }
    D.bulletTracks[((D.frameTick >> 2) & 3) + D.g_bulletTrackCount].posX = 0;
    D.g_enemyThreatCount = D.g_activeThreatCount;
    D.g_activeThreatCount = 0;
    for (objIdx = i16(0); objIdx < D.g_groundUnitCount; objIdx = i16(objIdx + 1)) {
        if (D.g_simObjects[objIdx].flags.b[0] & 1) {
            D.g_threatSpec = D.g_simObjects[objIdx].spec;
            if ((D.g_simObjects[objIdx].flags.b[0] & 2) && (D.g_simObjects[objIdx].speed !== 0)) {
                mode = i16(0);
                got_target: {
                if (!(D.g_simObjects[objIdx].flags.b[0] & 4)) {
                    padlock_target: {
                    if ((D.g_threatActiveTimer !== 0) && ((!(D.g_simObjects[objIdx].flags.w & 0x140)) || (D.g_threatActiveTimer > D.g_threatDisplayTtl))) {
                        tgtX = i16(D.g_threatRefX);
                        tgtY = i16(D.g_threatRefY);
                        tgtZ = i16(D.g_threatRefZ);
                        mode = i16(1);
                        if (D.mapEvents[0].ttl !== 0) {
                            break padlock_target;
                        }
                        break got_target;
                    }
                    mode = i16(3);
                    set_target_alt: {
                    if (D.g_simObjects[objIdx].flags.w & 0x100) {
                        if (D.g_padlockAircraft !== (-1)) {
                            tgtX = i16(sinMul((((objIdx & 7) * 0x800) + D.g_simObjects[D.g_padlockAircraft].heading.w) - 0x1800, D.g_simObjects[D.g_padlockAircraft].speed) + D.g_simObjects[D.g_padlockAircraft].posX);
                            tgtY = i16(D.g_simObjects[D.g_padlockAircraft].posY - cosMul((((objIdx & 7) * 0x800) + D.g_simObjects[D.g_padlockAircraft].heading.w) - 0x1800, D.g_simObjects[D.g_padlockAircraft].speed));
                            tgtZ = i16(D.g_simObjects[D.g_padlockAircraft].alt + ((objIdx & 7) * 0x40));
                            break set_target_alt;
                        }
                    }
                    after_retarget: {
                    if ((((u8(objIdx)) * 8) + (u8(D.g_missionTick))) & 0xbf) {
                        break after_retarget;
                    }
                    if (!(D.g_simObjects[objIdx].flags.b[0] & 0x40)) {
                        best = i16(0x7fff);
                        viewBearing = i16(computeBearing(D.g_viewX_ - D.g_simObjects[objIdx].posX, D.g_simObjects[objIdx].posY - D.g_viewY_));
                        for (scanIdx = i16(0); scanIdx < 8; scanIdx = i16(scanIdx + 1)) {
                            tgtIdx = i16(randomRange(D.g_planeCount) + 1);
                            if (!(D.g_planeTable.planes[tgtIdx].flags & 0x400)) {
                                candBearing = i16(computeBearing(D.g_planeTable.planes[tgtIdx].mapX - D.g_simObjects[objIdx].posX, D.g_simObjects[objIdx].posY - D.g_planeTable.planes[tgtIdx].mapY));
                                if (abs(viewBearing - candBearing) < best) {
                                    best = i16(abs(viewBearing - candBearing));
                                    D.g_simObjects[objIdx].objType = tgtIdx;
                                    if ((-((D.g_missionStatus * 0x1000) - 0x4000)) > best) {
                                        break;
                                    }
                                }
                            }
                        }
                        if ((((u16(rangeApprox(D.g_viewX_ - D.g_simObjects[objIdx].posX, D.g_viewY_ - D.g_simObjects[objIdx].posY))) >> 6) > 350) && (objIdx !== 0)) {
                            D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w & 0x1c1;
                            D.g_simObjects[objIdx].timer = 0;
                        }
                    }
                    }
                    tgtIdx = i16(D.g_simObjects[objIdx].objType);
                    tgtX = i16(D.g_planeTable.planes[tgtIdx].mapX);
                    tgtY = i16(D.g_planeTable.planes[tgtIdx].mapY);
                    tgtZ = i16(clampRange(D.g_viewZ + 1000, 5000, 20000));
                    }
                    tgtZ = i16(tgtZ);
                    break got_target;
                    }
                    tgtX = i16(D.mapEvents[0].mapX);
                    tgtY = i16(D.mapEvents[0].mapY);
                    tgtZ = i16(clampRange(D.g_viewZ, 1000, 30000));
                    break got_target;
                }
                tgtX = i16(D.g_planeTable.planes[D.g_simObjects[objIdx].objType].mapX);
                if (D.g_simObjects[objIdx].flags.w & 0x200) {
                    tgtZ = i16(D.g_simObjects[objIdx].posX - tgtX);
                    tgtY = i16(D.g_planeTable.planes[D.g_simObjects[objIdx].objType].mapY);
                    tgtX = i16(tgtX - (tgtZ * 2));
                    tgtZ = i16(((D.g_planeTable.planes[D.g_simObjects[objIdx].objType].flags + abs(tgtZ)) & 0x200 ? 140 : 12));
                } else {
                    tgtY = i16(D.g_planeTable.planes[D.g_simObjects[objIdx].objType].mapY + (D.g_northSouthSign * 0x500));
                    tgtZ = i16(rangeApprox(D.g_simObjects[objIdx].posX - tgtX, D.g_simObjects[objIdx].posY - tgtY) + 2000);
                }
                mode = i16(2);
                }
                if ((mode === 3) && (D.g_simObjects[objIdx].flags.b[0] & 8)) {
                    tgtX = i16(D.g_viewX_);
                    tgtY = i16(D.g_viewY_);
                    tgtZ = i16(D.g_simObjects[objIdx].alt);
                }
                deltaX = i16(tgtX - D.g_simObjects[objIdx].posX);
                deltaY = i16(tgtY - D.g_simObjects[objIdx].posY);
                bearing = i16(computeBearing(deltaX, -deltaY));
                range = i16(rangeApprox(deltaX, deltaY));
                pitchCmd = i16(computeBearing((tgtZ - D.g_simObjects[objIdx].alt) >> 5, range));
                pitchCmd = i16(clampRange(pitchCmd, -0x2000, 0x1000));
                after_accel: {
                if ((mode === 1) && ((u16(range)) < 0x600)) {
                    ++D.g_activeThreatCount;
                    after_missile_table: {
                    if ((u16(range)) >= 0x400) {
                        break after_missile_table;
                    }
                    if (D.frameTick & 3) {
                        break after_missile_table;
                    }
                    if (abs(D.g_simObjects[objIdx].heading.w - bearing) >= 0x800) {
                        break after_missile_table;
                    }
                    if (abs(D.g_simObjects[objIdx].pitch - pitchCmd) >= 0x800) {
                        break after_missile_table;
                    }
                    trackSlot = i16(((D.frameTick >> 2) & 3) + D.g_bulletTrackCount);
                    vel = i16(idiv(312, D.g_frameRateScaling));
                    D.bulletTracks[trackSlot].velZ = sinMul(-D.g_simObjects[objIdx].pitch, vel) << 5;
                    vel = i16(cosMul(D.g_simObjects[objIdx].pitch, vel));
                    D.bulletTracks[trackSlot].velX = sinMul(D.g_simObjects[objIdx].heading.w, vel);
                    D.bulletTracks[trackSlot].velY = -cosMul(D.g_simObjects[objIdx].heading.w, vel);
                    D.bulletTracks[trackSlot].posX = D.g_simObjects[objIdx].posX;
                    D.bulletTracks[trackSlot].posY = D.g_simObjects[objIdx].posY;
                    D.bulletTracks[trackSlot].alt = D.g_simObjects[objIdx].alt;
                    }
                    aggrIdx = i16(clampRange((objIdx & 3) + D.g_missionStatus, 0, 2));
                    if (objIdx === 0) {
                        aggrIdx = i16(1);
                    }
                    hdg = i16(D.g_simObjects[objIdx].heading.w);
                    if (abs(D.g_simObjects[objIdx].bank.w) < 0x4000) {
                        hdg = i16(hdg + (D.g_simObjects[objIdx].bank.w >> 2));
                    }
                    relBearing = i16(((bearing - hdg) >> 13) & 7);
                    hdg = i16(D.g_ourHead);
                    if (abs(D.g_ourRoll) < 0x4000) {
                        hdg = i16(hdg + ((D.g_ourRoll) >> 1));
                    }
                    aspect = i16((((D.g_simObjects[objIdx].heading.w - hdg) >> 13) + 4) & 7);
                    let maneuver: number = 0;
                    maneuver = i16(D.g_maneuverTable[((aggrIdx) * 8 + relBearing) * 8 + aspect]);
                    rollCmd = i16((maneuver & 0xf) << 12);
                    if (maneuver === 0x100) {
                        pitchCmd = i16(0x6000);
                        rollCmd = i16((((D.frameTick >> 8) & 8) * 0x1000) - 0x4000);
                    }
                    if (D.g_maneuverTable[((aggrIdx) * 8 + relBearing) * 8 + aspect] === 0x200) {
                        pitchCmd = i16(0xa000);
                        rollCmd = i16((((D.frameTick >> 8) & 8) - 4) * (-0x1000));
                    }
                    if (pitchCmd === (0xa000)) {
                        if ((-((D.g_simObjects[objIdx].pitch >> 3) - 3000)) > D.g_simObjects[objIdx].alt) {
                            pitchCmd = i16(D.g_simObjects[objIdx].pitch + 0x1000);
                        }
                    }
                    if (abs(D.g_simObjects[objIdx].bank.w) > 0x4000) {
                        pitchCmd = i16(rollCmd = i16(0));
                    }
                    break after_accel;
                }
                rollCmd = i16(clampRange(bearing - D.g_simObjects[objIdx].heading.w, -0x3000, 0x3000) << 1);
                if ((mode === 1) && ((D.g_missionStatus + 1) <= D.g_enemyThreatCount)) {
                    rollCmd = i16(0x3000);
                }
                }
                if (((mode === 1) && (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x400)) && (D.g_nearestThreatRange < 0x780)) {
                    rollCmd = i16(0x3000);
                }
                rollCmd = i16(clampRange(rollCmd, (-D.aircraftTypes[D.g_threatSpec].maneuverability) * 0x1000, D.aircraftTypes[D.g_threatSpec].maneuverability * 0x1000));
                rollCmd = i16(clampRange(rollCmd - D.g_simObjects[objIdx].bank.w, (-D.aircraftTypes[D.g_threatSpec].maneuverability) * 256, D.aircraftTypes[D.g_threatSpec].maneuverability * 256));
                if (D.g_simObjects[objIdx].flags.w & 0x400) {
                    if (D.g_simObjects[objIdx].speed < 150) {
                        D.g_simObjects[objIdx].pitch = 0;
                    } else {
                        D.g_simObjects[objIdx].pitch = D.g_simObjects[objIdx].pitch + 0x100;
                    }
                    rollCmd = i16(0);
                    if (D.g_simObjects[objIdx].speed < D.aircraftTypes[D.g_threatSpec].maxSpeed) {
                        D.g_simObjects[objIdx].speed = D.g_simObjects[objIdx].speed + (idiv(60, D.g_frameRateScaling));
                    } else if (D.g_simObjects[objIdx].alt > 300) {
                        D.g_simObjects[objIdx].flags.b[1] = D.g_simObjects[objIdx].flags.b[1] & 0xfb;
                    }
                }
                if (D.g_simObjects[objIdx].flags.b[0] & 0x30) {
                    rollCmd = i16(0x400);
                }
                if (((u8(objIdx)) & 3) === (D.frameTick & 3)) {
                    testWorldPosVisible(D.g_simObjects[objIdx].posX, D.g_simObjects[objIdx].posY, D.g_simObjects[objIdx].alt);
                    if ((i8(D.g_posVisibleFlag)) !== 0) {
                        D.g_simObjects[objIdx].flags.b[1] = D.g_simObjects[objIdx].flags.b[1] | 0x20;
                    } else {
                        D.g_simObjects[objIdx].flags.b[1] = D.g_simObjects[objIdx].flags.b[1] & 0xdf;
                    }
                }
                if (D.g_simObjects[objIdx].flags.w & 0x2000) {
                    pitchCmd = i16(0x3000);
                }
                if (D.g_missionTick < 10) {
                    rollCmd = i16(rollCmd >> 2);
                }
                let u: number = i16(objIdx * (36));
                D.g_simObjects[objIdx].bank.w = D.g_simObjects[objIdx].bank.w + (idiv(rollCmd * (D.g_missionStatus + 2), D.g_frameRateScaling));
                D.g_simObjects[objIdx].heading.w = D.g_simObjects[objIdx].heading.w + (idiv(D.g_simObjects[objIdx].bank.w >> 3, D.g_frameRateScaling));
                pitchDelta = i16(pitchCmd - D.g_simObjects[objIdx].pitch);
                no_smoke: {
                if (!(D.g_simObjects[objIdx].flags.b[0] & 0x20)) {
                    break no_smoke;
                }
                pitchDelta = i16(-0x200);
                if (D.frameTick & 3) {
                    break no_smoke;
                }
                smokeSlot = i16((D.frameTick >> 1) & 7);
                D.g_particles[smokeSlot].posX = peek_i16(ptrAdd(ptrAdd(D.g_simObjects, u), 2), 0);
                let t: number = i16(smokeSlot * (8));
                let v: number = i16(objIdx * (36));
                poke_i16(ptrAdd(ptrAdd(D.g_particles, t), 2), 0, peek_i16(ptrAdd(ptrAdd(D.g_simObjects, v), 4), 0));
                poke_i16(ptrAdd(ptrAdd(D.g_particles, t), 4), 0, peek_i16(ptrAdd(ptrAdd(D.g_simObjects, v), 6), 0));
                poke_i16(ptrAdd(ptrAdd(D.g_particles, t), 6), 0, randomRange(32) << 11);
                D.g_smokeParticleSlot = smokeSlot;
                }
                if (((D.g_simObjects[objIdx].pitch < 0) && ((-(sinMul(D.g_simObjects[objIdx].pitch, 2000) - 200)) > D.g_simObjects[objIdx].alt)) && ((D.g_simObjects[objIdx].flags.w & 0x220) === 0)) {
                    pitchDelta = i16(0x400);
                }
                pitchDelta = i16(clampRange(pitchDelta, -0x400, 0x400));
                D.g_simObjects[objIdx].pitch = D.g_simObjects[objIdx].pitch + (idiv(pitchDelta << 2, D.g_frameRateScaling));
                if (abs(D.g_simObjects[objIdx].pitch) > 0x4000) {
                    D.g_simObjects[objIdx].heading.b[1] = D.g_simObjects[objIdx].heading.b[1] + (i8(0x80));
                    D.g_simObjects[objIdx].bank.b[1] = D.g_simObjects[objIdx].bank.b[1] + (i8(0x80));
                    D.g_simObjects[objIdx].pitch = (0x8000) - D.g_simObjects[objIdx].pitch;
                }
                D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] & 0xef;
                moveAmt = i16(i16(((u16(-((idiv(D.g_simObjects[objIdx].pitch, 2)) + (0x8000)))) * (D.g_simObjects[objIdx].speed)) >>> 14));
                moveAmt = i16(moveAmt - (abs(sinMul(D.g_simObjects[objIdx].bank.w, moveAmt)) >> 1));
                moveAmt = i16(idiv(moveAmt * 4, D.g_frameRateScaling));
                moveAmt = i16(moveAmt >> 2);
                horizMove = i16(cosMul(D.g_simObjects[objIdx].pitch, moveAmt));
                D.g_simObjects[objIdx].worldX = D.g_simObjects[objIdx].worldX + (sinMul(D.g_simObjects[objIdx].heading.w, horizMove));
                D.g_simObjects[objIdx].worldY = D.g_simObjects[objIdx].worldY - (cosMul(D.g_simObjects[objIdx].heading.w, horizMove));
                D.g_simObjects[objIdx].alt = D.g_simObjects[objIdx].alt + sinMul(D.g_simObjects[objIdx].pitch, moveAmt);
                D.g_simObjects[objIdx].posX = i16(D.g_simObjects[objIdx].worldX >> 5);
                D.g_simObjects[objIdx].posY = i16(D.g_simObjects[objIdx].worldY >> 5);
                alt_ok: {
                if (D.g_simObjects[objIdx].alt <= 30000) {
                    break alt_ok;
                }
                D.g_simObjects[objIdx].pitch = 0;
                }
                if (D.g_simObjects[objIdx].alt < 0) {
                    D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w & ((objIdx !== 0 ? 0x1c1 : 0));
                    D.g_hitMapX = D.g_simObjects[objIdx].posX;
                    D.g_hitMapY = D.g_simObjects[objIdx].posY;
                    D.g_hitAlt = D.g_simObjects[objIdx].alt;
                    D.g_hitEffectTimer = -8;
                    if (objIdx === D.g_airTargetLock) {
                        D.g_airTargetLock = -1;
                    }
                }
                if (((u16(range)) < 0x10) && (mode === 2)) {
                    if (D.g_simObjects[objIdx].flags.w & 0x200) {
                        D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w | 0x1000;
                    } else {
                        D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w | 0x200;
                    }
                }
                if (D.g_simObjects[objIdx].flags.w & 0x1000) {
                    D.g_simObjects[objIdx].bank.w = D.g_simObjects[objIdx].pitch = 0;
                    D.g_simObjects[objIdx].heading.w = (D.g_northSouthSign === 1 ? 0 : 0x8000);
                    D.g_simObjects[objIdx].alt = (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200 ? 140 : 12);
                    if (D.g_simObjects[objIdx].speed > 0) {
                        D.g_simObjects[objIdx].speed = D.g_simObjects[objIdx].speed - (idiv(120, D.g_frameRateScaling));
                    } else {
                        D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w & 0x1c1;
                        if ((objIdx === 0) && (D.g_targetSlots[0].state >= 5)) {
                            D.g_simObjects[objIdx].flags.w = 0;
                        }
                    }
                    if ((objIdx >= (D.g_groundUnitCount - 4)) && (D.g_simObjects[objIdx].speed < 100)) {
                        D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w & 0x1c1;
                        D.g_simObjects[objIdx].flags.w = D.g_simObjects[objIdx].flags.w | 0x406;
                    }
                }
                if ((--D.g_simObjects[objIdx].timer) === 0) {
                    D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] | 4;
                    best = i16(0x7fff);
                    for (scanIdx = i16(3); scanIdx < D.g_planeScanCount; scanIdx = i16(scanIdx + 1)) {
                        if ((D.g_planeTable.planes[scanIdx].flags & 0x101) === 1) {
                            smokeSlot = i16(rangeApprox(D.g_simObjects[objIdx].posX - D.g_planeTable.planes[scanIdx].mapX, D.g_simObjects[objIdx].posY - D.g_planeTable.planes[scanIdx].mapY));
                            if (smokeSlot < best) {
                                D.g_simObjects[objIdx].objType = scanIdx;
                                best = i16(smokeSlot);
                            }
                        }
                    }
                }
                D.g_simObjects[objIdx].terrainColor = readMapPixelColor(D.g_simObjects[objIdx].posX, D.g_simObjects[objIdx].posY);
                let o: number = 0;
                o = i8(D.g_simObjects[objIdx].flags.b[0]);
                if (((o & 2) && ((fireOffset = i16((((u8(objIdx)) & 8) >> 3) + ((objIdx & 7) * 2)), (((D.frameTick % (D.g_frameRateScaling << 4)) === (fireOffset * D.g_frameRateScaling)) ? 1 : 0)))) && (!(o & 0x20))) {
                    fireAirThreat(objIdx);
                }
            } else {
                if (((u8(objIdx)) & 7) === ((u8(D.g_missionTick >> 4)) & 7)) {
                    if (objIdx < (D.g_groundUnitCount - 4)) {
                        if (objIdx !== 0) {
                            if ((idiv(224, D.g_missionStatus + 2)) < (D.g_missionTick - D.g_lastSpawnTick)) {
                                tgtIdx = i16(randomRange(D.g_planeScanCount));
                                if ((D.g_threatActiveTimer !== 0) || (D.g_simObjects[objIdx].flags.b[0] & 0x80)) {
                                    if ((D.g_planeTable.planes[tgtIdx].flags & 0x181) === 1) {
                                        if (D.g_simObjects[objIdx].spec === D.g_planeTable.planes[tgtIdx].alertLevel) {
                                            if ((D.g_missionStatus * 2) >= D.g_enemyThreatCount) {
                                                deltaX = i16(D.g_threatRefX - D.g_planeTable.planes[tgtIdx].mapX);
                                                deltaY = i16(D.g_threatRefY - D.g_planeTable.planes[tgtIdx].mapY);
                                                range = i16((u16(rangeApprox(deltaX, deltaY))) >> 6);
                                                acRange = i16(D.aircraftTypes[D.g_threatSpec].range);
                                                if ((u16(idiv(acRange, 2))) > (u16(range))) {
                                                    D.g_lastSpawnTick = D.g_missionTick;
                                                    spawnEnemyAircraft(objIdx, tgtIdx);
                                                    scheduleEventCheck(objIdx + 0x20, 2);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
