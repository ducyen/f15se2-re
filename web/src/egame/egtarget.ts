/* Translated from egtarget.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileObject } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { loadColorPalette } from './eg3dview';
import { bombTarget, destroyAircraft, destroyGroundTarget } from './egcombat';
import { isqrt } from './egflight';
import { clampRange, cosMul, drawTargetView, drawWorldObject, randomRange, rangeApprox, readAxisInput, signOf, sinMul } from './egmath';
import { drawFullscreenLine, drawHudViewLine, drawStringActivePage, drawViewportLine, fillPanelBox, hudMessage, missileTargetCompat, setDrawColor } from './egtacmap';
import { computeLoftAngle, computeMapTargetRange, computeSimObjectRange, computeTargetBearing, findWaypointEntry, getTargetSymbol, projectWorldToHud } from './egtgt2';
import { blitSprite } from './egui';
import { abs, itoa, strcat, strcpy, strlen } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function updateTargetLock(): void {
    let p: number = 0;
    let a: number = 0;
    let b: number = 0;
    let range: number = 0;
    let d: number = 0;
    let e: number = 0;
    let marker: number = 0;
    let idx: number = 0;
    let depthShift: number = 0;
    let i: number = 0;
    let j: number = 0;
    let k: number = 0;
    let best: number = 0;
    let m: number = 0;
    let n: number = 0;
    let p0: number = 0;
    let a0: number = 0;
    let b0: number = 0;
    let c0: number = 0;
    let d0: number = 0;
    let e0: number = 0;
    let deadInit: number = 0;
    let lockedRange: number = 0;
    let h0: number = 0;
    let dk: number = 0;
    deadInit = i16(0);
    if (D.g_viewMode === 0x8b) {
        drawWorldObject(6, D.g_ViewX, 0x1000000 - D.g_ViewY, D.g_viewZ + 0x10, D.g_ourHead, D.g_ourPitch, D.g_ourRoll, 2);
    }
    if (D.g_aamLockCooldown !== 0) {
        --D.g_aamLockCooldown;
    }
    skip_aam: {
    if (!(D.g_groundTargetLock & 0x80)) {
        if (D.frameTick & 0xf) {
            break skip_aam;
        }
        if (D.g_aamLockActive !== 0) {
            break skip_aam;
        }
    }
    if (D.g_activePanelMode !== 0x13) {
        break skip_aam;
    }
    if (D.g_aamLockCooldown !== 0) {
        break skip_aam;
    }
    if (D.g_currentWeaponType === 1) {
        break skip_aam;
    }
    if (D.g_viewMode & 0x80) {
        break skip_aam;
    }
    if (!(D.g_groundTargetLock & 0x80)) {
        D.g_groundTargetLock = best = i16(-1);
    }
    range = i16(100 << (6 - (u8(D.g_nightMode))));
    if (D.g_groundTargetLock !== (-1)) {
        idx = i16(D.g_groundTargetLock - 0x80);
        lockedRange = i16(computeMapTargetRange(idx) - 1);
        if (D.g_planeTable.planes[idx].active !== 0) {
            lockedRange = i16(lockedRange - 0x280);
        }
        if (idx < 3) {
            lockedRange = i16(lockedRange - 0xa00);
        }
        after_lock: {
        if (abs((D.g_ourHead + D.g_viewHeadingOffset) - D.g_targetBearing) > 0x2000) {
            lockedRange = i16(-32000);
            break after_lock;
        }
        D.g_aamLockActive = 1;
        }
    } else {
        D.g_aamLockActive = 0;
        lockedRange = i16(-32000);
    }
    best = i16(-1);
    for (idx = i16(1); idx < D.g_planeCount; idx = i16(idx + 1)) {
        computeMapTargetRange(idx);
        if (((abs((D.g_ourHead + D.g_viewHeadingOffset) - D.g_targetBearing) < 0x1800) && ((idx + 0x80) !== D.g_groundTargetLock)) && (!(D.g_planeTable.planes[idx].flags & 0x80))) {
            if (D.g_planeTable.planes[idx].active !== 0) {
                D.g_targetRange = D.g_targetRange - 0x280;
            }
            if ((idx === D.g_targetSlots[0].planeIndex) || (idx === D.g_targetSlots[1].planeIndex)) {
                D.g_targetRange = D.g_targetRange - 0xa00;
            }
            if ((range > D.g_targetRange) && (lockedRange < D.g_targetRange)) {
                best = i16(idx);
                range = i16(D.g_targetRange);
            }
        }
    }
    if (best & 0x80) {
        if (D.g_groundTargetLock === (-1)) {
            D.g_aamLockCooldown = 4;
        } else {
            D.g_groundTargetLock = -1;
        }
    } else {
        D.g_groundTargetLock = best;
        D.g_lockedTargetKilled = 0;
    }
    }
    for (idx = i16(0); idx < 8; idx = i16(idx + 1)) {
        if (D.g_particles[idx].posX !== 0) {
            projectWorldToHud(D.g_particles[idx].posX, D.g_particles[idx].posY, D.g_particles[idx].alt);
            if ((D.g_projDepth < 0) && (D.g_projDepth > (-0x100))) {
                drawWorldObject(((u8(((u8(D.g_smokeParticleSlot)) - (u8(idx))) & 7)) < 4 ? 3 : 17), (u16(D.g_particles[idx].posX)) << 5, (u16(D.g_particles[idx].posY)) << 5, D.g_particles[idx].alt, 0, D.g_particles[idx].spin, 0, 0);
            }
        }
    }
    range = i16(0x4b << (6 - (u8(D.g_nightMode))));
    depthShift = i16(((D.g_hudVisible !== 0) && ((u16(D.g_nearestThreatRange + D.g_viewZ)) > 1500) ? 1 : 0));
    if ((D.g_hudVisible !== 0) && ((u16(D.g_nearestThreatRange + D.g_viewZ)) > 4000)) {
        depthShift = i16(2);
    }
    if ((D.g_airTargetLock & 0x80) && (D.g_airTargetLock !== (-1))) {
        idx = i16(D.g_airTargetLock - 0x80);
        lockedRange = i16(computeTargetBearing(D.g_simObjects[idx].posX, D.g_simObjects[idx].posY, 1));
        if (abs((D.g_ourHead + D.g_viewHeadingOffset) - D.g_targetBearing) > 0x2000) {
            lockedRange = i16(0);
        }
    } else {
        lockedRange = i16(0);
    }
    best = i16(-1);
    for (idx = i16(0); idx < D.g_groundUnitCount; idx = i16(idx + 1)) {
        next2: {
        if (!(D.g_simObjects[idx].flags.b[0] & 2)) {
            break next2;
        }
        if ((computeSimObjectRange(idx) >= 4800) && (D.g_directorMode === 0)) {
            break next2;
        }
        if (((((range > D.g_targetRange) && (lockedRange < D.g_targetRange)) && (!(D.g_viewMode & 0x80))) && (!(D.g_simObjects[idx].flags.b[0] & 0x20))) && (D.g_simObjects[idx].speed !== 0)) {
            computeTargetBearing(D.g_simObjects[idx].posX, D.g_simObjects[idx].posY, 1);
            if (abs((D.g_ourHead + D.g_viewHeadingOffset) - D.g_targetBearing) < 0x2000) {
                range = i16(D.g_targetRange);
                best = i16(idx);
            }
        }
        projectWorldToHud(D.g_simObjects[idx].posX, D.g_simObjects[idx].posY, D.g_simObjects[idx].alt);
        if (D.g_projDepth >= 0) {
            break next2;
        }
        D.g_projDepth = D.g_projDepth >> depthShift;
        if (D.g_projDepth > (-0x20)) {
            if ((D.g_simObjects[idx].alt < 999) && (D.g_nightMode === 0)) {
                marker = i16(0);
                if (((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200) && (abs(D.g_simObjects[idx].posX - D.g_planeTable.planes[D.g_closestThreatIndex].mapX) < (D.g_attackRangeX >> 5))) && (abs(D.g_simObjects[idx].posY - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) < (D.g_attackRangeY >> 5))) {
                    marker = i16(0x80);
                }
                if ((D.g_viewZ !== 0x80) || (marker === 0x80)) {
                    drawWorldObject(5, D.g_simObjects[idx].worldX, D.g_simObjects[idx].worldY, marker, D.g_simObjects[idx].heading.w, 0, 0, -(signOf(depthShift) - 2));
                }
            }
            drawWorldObject(peek_i16(addrOf(D.aircraftTypes[D.g_simObjects[idx].spec], 'viewModelId'), ((D.g_projDepth > (-0x10) ? 0 : 1)) * 2), D.g_simObjects[idx].worldX, D.g_simObjects[idx].worldY, D.g_simObjects[idx].alt, D.g_simObjects[idx].heading.w, D.g_simObjects[idx].pitch, D.g_simObjects[idx].bank.w, 2 - depthShift);
        } else {
            setDrawColor(0xf);
            drawViewportLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
        }
        }
    }
    if (best !== (-1)) {
        D.g_airTargetLock = best;
        D.g_lockedTargetKilled = 0;
    }
    if (D.g_airTargetLock & 0x80) {
        D.g_airTargetLock = -1;
    }
    for (idx = i16(0); idx < 12; idx = i16(idx + 1)) {
        next3: {
        if (D.g_projectiles[idx].ttl !== 0) {
            projectWorldToHud(D.g_projectiles[idx].mapX, D.g_projectiles[idx].mapY, D.g_projectiles[idx].alt);
            if (D.vtxScratch.vproj.x.lo === (-1)) {
                break next3;
            }
            if (D.g_projDepth > (-0x20)) {
                drawWorldObject(D.sams[D.g_projectiles[idx].specIdx].modelId, (D.g_projectiles[idx].mapX) << 5, (D.g_projectiles[idx].mapY) << 5, D.g_projectiles[idx].alt, D.g_projectiles[idx].worldX, D.g_projectiles[idx].worldY, D.g_projectiles[idx].worldZ + 0x2000, ((D.g_viewMode & 0x80) && (D.g_viewMode !== 0x8b) ? 3 : 1));
            } else {
                setDrawColor((idx < 8 ? 0xc : 0xd));
                drawViewportLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
            }
        }
        }
    }
    if (D.g_wreckAlt > 0) {
        projectWorldToHud(D.g_wreckX, D.g_wreckY, D.g_wreckAlt);
        if ((D.g_projDepth < 0) && (D.g_projDepth > (-0x100))) {
            drawWorldObject(14, (u16(D.g_wreckX)) << 5, (u16(D.g_wreckY)) << 5, D.g_wreckAlt, 0, 0, 0, (D.g_wreckFallVel > 0 ? 4 : 3));
        }
    }
    done: {
    if (!(D.g_viewMode & 0x80)) {
        break done;
    }
    if (D.g_viewMode === 0x8b) {
        break done;
    }
    if ((D.g_viewZ === 0) && (D.g_ejectState !== 0)) {
        break done;
    }
    drawWorldObject(((((D.g_playerPlaneFlags & 1) === 0) ? 1 : 0)) + 6, D.g_ViewX, 0x1000000 - D.g_ViewY, D.g_viewZ + 0x10, D.g_ourHead, D.g_ourPitch, D.g_ourRoll, 2 - depthShift);
    if (((u16(D.g_viewZ)) < 1000) && (D.g_nightMode === 0)) {
        drawWorldObject(21, D.g_ViewX, 0x1000000 - D.g_ViewY, D.g_groundAltitude, D.g_ourHead, 0, 0, 2);
    }
    }
}

export function drawHudWorldOverlay(): void {
    let p: number = 0;
    let lockFlag: number = 0;
    let prevDepth: number = 0;
    let r: number = 0;
    let wpEntry: number = 0;
    let hitFlag: number = 0;
    let tmp: number = 0;
    let t: number = 0;
    let missileSpecD: number = 0;
    let loftDist: number = 0;
    let e: number = 0;
    let missileSpec: number = 0;
    let marker: number = 0;
    let idx: number = 0;
    let g: number = 0;
    let radius: number = 0;
    let objIdx: number = 0;
    let pointY: number = 0;
    let pointX: number = 0;
    let dist: number = 0;
    let wpIdx: number = 0;
    let prevX: number = 0;
    let gunRadius: number = 0;
    let compat: number = 0;
    let prevY: number = 0;
    D.g_prevKillMarker = D.g_targetInHudFlag;
    D.g_targetInHudFlag = 0;
    for (idx = i16(0); idx < 12; idx = i16(idx + 1)) {
        if (D.g_projectiles[idx].ttl !== 0) {
            projectWorldToHud(D.g_projectiles[idx].mapX, D.g_projectiles[idx].mapY, D.g_projectiles[idx].alt);
            if (D.vtxScratch.vproj.x.lo !== (-1)) {
                setDrawColor((idx < 8 ? 0xe : 0xa));
                drawTargetBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 6, 0);
            }
        }
    }
    gunRadius = i16(idiv(0x200, isqrt((D.g_frameRateScaling * 4) + 8)));
    for (idx = i16(0); idx < (D.g_bulletTrackCount + 4); idx = i16(idx + 1)) {
        if (D.bulletTracks[idx].posX !== 0) {
            projectWorldToHud(D.bulletTracks[idx].posX, D.bulletTracks[idx].posY, D.bulletTracks[idx].alt);
            prevX = i16(D.vtxScratch.vproj.x.lo);
            prevY = i16(D.vtxScratch.vproj.y.lo);
            prevDepth = i16(D.g_projDepth);
            projectWorldToHud((D.bulletTracks[idx].velX >> 1) + D.bulletTracks[idx].posX, (D.bulletTracks[idx].velY >> 1) + D.bulletTracks[idx].posY, (D.bulletTracks[idx].velZ >> 1) + D.bulletTracks[idx].alt);
            if (D.vtxScratch.vproj.x.lo !== (-1)) {
                if (prevX !== (-1)) {
                    dist = i16(((D.frameTick >> 1) - idx) & 7);
                    setDrawColor((idx < D.g_bulletTrackCount ? 0xd : 0xc));
                    drawViewportLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, prevX, prevY);
                    hitFlag = i16(0);
                    if (idx < D.g_bulletTrackCount) {
                        for (objIdx = i16(0); objIdx < D.g_groundUnitCount; objIdx = i16(objIdx + 1)) {
                            if ((D.g_simObjects[objIdx].flags.b[0] & 0x22) === 2) {
                                dist = i16(((abs(D.bulletTracks[idx].alt - D.g_simObjects[objIdx].alt) >> 5) + abs(D.bulletTracks[idx].posX - D.g_simObjects[objIdx].posX)) + abs(D.bulletTracks[idx].posY - D.g_simObjects[objIdx].posY));
                                dist = i16(abs(dist));
                                if (dist < (idiv(gunRadius, D.g_missionStatus + 1))) {
                                    hitFlag = i16(1);
                                    D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] | 0x10;
                                    D.g_hitEffectTimer = 1;
                                    if ((dist * 2) < (idiv(gunRadius, D.g_missionStatus + 1))) {
                                        destroyAircraft(objIdx);
                                        strcat(D.strBuf, " destroyed by gunfire");
                                        hudMessage(D.strBuf);
                                        D.g_hitEffectTimer = 8;
                                        D.bulletTracks[idx].posX = 0;
                                    }
                                }
                            }
                        }
                    } else {
                        dist = i16(((abs(D.bulletTracks[idx].alt - D.g_viewZ) >> 5) + abs(D.bulletTracks[idx].posX - D.g_viewX_)) + abs(D.bulletTracks[idx].posY - D.g_viewY_));
                        dist = i16(abs(dist));
                        if (dist < 0x20) {
                            hitFlag = i16(1);
                            hudMessage("Hit by gunfire");
                            if ((idiv(0x20, 4 - D.g_missionStatus)) > dist) {
                                bombTarget();
                            }
                        }
                    }
                    if (hitFlag) {
                        D.g_hitMapX = D.bulletTracks[idx].posX;
                        D.g_hitMapY = D.bulletTracks[idx].posY;
                        D.g_hitAlt = D.bulletTracks[idx].alt;
                        D.g_hitEffectTimer = -1;
                    }
                    if (D.bulletTracks[idx].alt < 0) {
                        if (D.g_hitEffectTimer <= 0) {
                            D.g_hitMapX = D.bulletTracks[idx].posX;
                            D.g_hitMapY = D.bulletTracks[idx].posY;
                            D.g_hitAlt = D.bulletTracks[idx].alt;
                            D.g_hitEffectTimer = -1;
                        }
                        D.bulletTracks[idx].posX = 0;
                        wpEntry = i16(findWaypointEntry(D.g_hitMapX, D.g_hitMapY));
                        if ((wpEntry !== (-1)) && (!(D.g_planeTable.planes[wpEntry].flags & 0x80))) {
                            pointX = i16(i16(at(TileObject, D.g_nearestTileObj).x >> 5));
                            pointY = i16(0x8000 - (i16(at(TileObject, D.g_nearestTileObj).y >> 5)));
                            if ((rangeApprox(D.g_hitMapX - pointX, D.g_hitMapY - pointY) < (idiv(24, D.g_missionStatus + 2))) && ((D.g_planeTable.planes[wpEntry].nameIndex & 0x7f) !== (peek_u8(D.g_landTargetId, 0)))) {
                                destroyGroundTarget(wpEntry);
                                strcat(D.strBuf, " destroyed by gunfire");
                                hudMessage(D.strBuf);
                                D.g_hitEffectTimer = 8;
                                D.g_hitAlt = 0;
                            }
                        }
                    }
                }
            }
        }
    }
    if (D.g_hitEffectTimer !== 0) {
        projectWorldToHud(D.g_hitMapX, D.g_hitMapY, D.g_hitAlt);
        if (D.vtxScratch.vproj.x.lo !== (-1)) {
            radius = i16(abs(idiv(0x100, D.g_projDepth)));
            for (idx = i16(0); idx < 8; idx = i16(idx + 1)) {
                setDrawColor(randomRange(4) + 0xc);
                if (D.g_hitAlt > 0) {
                    drawViewportLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, (randomRange(radius << 1) - radius) + D.vtxScratch.vproj.x.lo, (randomRange(radius << 1) - radius) + D.vtxScratch.vproj.y.lo);
                } else {
                    tmp = i16(randomRange(0x6000) - 0x3000);
                    if (D.g_hudVisible !== 0) {
                        tmp = i16(tmp - D.g_ourRoll);
                    }
                    prevDepth = i16(randomRange(radius));
                    prevX = i16(sinMul(tmp, prevDepth) + D.vtxScratch.vproj.x.lo);
                    prevY = i16(D.vtxScratch.vproj.y.lo - cosMul(tmp, prevDepth));
                    drawViewportLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, prevX, prevY);
                }
            }
        }
        D.g_hitEffectTimer = D.g_hitEffectTimer - signOf(D.g_hitEffectTimer);
    } else {
        D.g_lockedTargetKilled = 0;
    }
    if (D.g_hudVisible === 0) {
        return;
    }
    if (D.g_unusedHudFlag !== 0) {
        D.g_unusedHudFlag = 0;
    }
    loadColorPalette((D.g_nightMode !== 0 ? 2 : D.g_nightMode));
    setDrawColor(0xf);
    drawFullscreenLine(319, 199, 319, 199);
    D.g_lockToneFlag = 0;
    if (D.g_currentWeaponType === 2) {
        if (D.g_viewMode === 0) {
            if (D.g_groundTargetLock >= 0) {
                projectWorldToHud(D.g_planeTable.planes[D.g_groundTargetLock].mapX, D.g_planeTable.planes[D.g_groundTargetLock].mapY, 0);
                missileSpec = i16(D.missiles[D.missleSpec[D.missileSpecIndex].weaponIdx].specIndex);
                if (((missileSpec === 28) && (computeMapTargetRange(D.g_groundTargetLock) < ((D.g_viewZ >> 5) * 5))) && (D.g_projDepth < 0)) {
                    D.g_lockToneFlag = 1;
                }
                if (D.vtxScratch.vproj.x.lo !== (-1)) {
                    setDrawColor((D.g_nightMode !== 0 ? 8 : 0));
                    lockFlag = i16(0);
                    compat = i16((missileTargetCompat(D.missleSpec[D.missileSpecIndex].weaponIdx, D.g_groundTargetLock) !== 0 ? 4 : 0));
                    if ((compat !== 0) && ((missileSpec !== 4) || (D.g_planeTable.planes[D.g_groundTargetLock].active !== 0))) {
                        if (D.missleSpec[D.missileSpecIndex].ammo !== 0) {
                            setDrawColor(0xf);
                            if ((((rangeApprox(D.vtxScratch.vproj.x.lo - 160, D.vtxScratch.vproj.y.lo - 56) < 48) || (D.g_lockToneFlag !== 0)) && ((idiv(-D.g_projDepth, 7)) < D.sams[missileSpec].lockRange)) && (D.sams[missileSpec].weaponClass !== 7)) {
                                if ((D.sams[missileSpec].weaponClass !== 28) || (D.g_lockToneFlag !== 0)) {
                                    D.g_lockToneFlag = 1;
                                    lockFlag = i16(1);
                                    if (D.sams[missileSpec].lockRange > (((-D.g_projDepth) >> 1) >> 1)) {
                                        setDrawColor(((i8(D.gfxModeUnset)) !== 0 ? 0 : 0xc));
                                    }
                                }
                            } else {
                                D.g_lockToneFlag = 0;
                            }
                        }
                    } else {
                        if (missileSpec !== (-1)) {
                            setDrawColor((D.g_nightMode !== 0 ? 8 : 0));
                        }
                        D.g_lockToneFlag = 0;
                    }
                    drawTargetBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, (compat !== 0 ? compat + 5 : 9), lockFlag);
                }
            }
        }
    }
    if ((D.g_scopeSweepTimer > 0) && (D.g_threatLabelTarget >= 0)) {
        projectWorldToHud(D.g_planeTable.planes[D.g_threatLabelTarget].mapX, D.g_planeTable.planes[D.g_threatLabelTarget].mapY, 0);
        drawTargetLabel(D.g_targetNameTable[peek_i16(D.g_planeTable, (D.g_threatLabelTarget * 8) * 2)], D.g_scopeArcColor, D.g_frameRateScaling - D.g_scopeSweepTimer);
    }
    D.g_playerPlaneFlags = D.g_playerPlaneFlags & (~0x200);
    poke_i16(D.g_pageFront, (1) * 2, 4);
    poke_i16(D.g_pageBack, (1) * 2, 4);
    if (D.g_activePanelMode === 0x13) {
        if ((D.g_currentWeaponType === 2) || (D.g_currentWeaponType === 0)) {
            if (D.g_groundTargetLock !== (-1)) {
                wpIdx = i16(D.g_groundTargetLock & 0x7f);
                drawTargetView(getTargetSymbol(wpIdx), D.g_planeTable.planes[wpIdx].mapX, D.g_planeTable.planes[wpIdx].mapY, 0, 0, 0, 0, 1, -1);
                drawMissileLock();
                buildRangeString(computeMapTargetRange(wpIdx));
                drawStringActivePage(D.strBuf, 244, 170, 0xf);
                strcpy(D.strBuf, D.g_targetNameTable[D.g_planeTable.planes[wpIdx].nameIndex & 0x7f]);
                drawStringActivePage(D.strBuf, -(((strlen(D.strBuf)) * 2) - 268), 130, 0xf);
                if ((strlen(D.g_targetNameTable[peek_i16(D.g_planeTable, (wpIdx * 8) * 2)])) !== 0) {
                    strcpy(D.strBuf, (strlen(D.g_targetNameTable[D.g_planeTable.planes[wpIdx].nameIndex & 0x7f]) !== 0 ? " at " : ""));
                    strcat(D.strBuf, D.g_targetNameTable[peek_i16(D.g_planeTable, (wpIdx * 8) * 2)]);
                    drawStringActivePage(D.strBuf, -(((strlen(D.strBuf)) * 2) - 268), 136, 0xf);
                }
                if (D.g_currentWeaponType === 0) {
                    projectWorldToHud(D.g_planeTable.planes[D.g_groundTargetLock].mapX, D.g_planeTable.planes[D.g_groundTargetLock].mapY, 0);
                    setDrawColor(0xf);
                    drawTargetBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 8, 0);
                } else if (D.g_targetSlots[0].planeIndex === D.g_groundTargetLock) {
                    drawStringActivePage("Primary Target", 236, 142, 0xf);
                } else if (D.g_targetSlots[1].planeIndex === D.g_groundTargetLock) {
                    drawStringActivePage("Secondary Target", 236, 142, 0xf);
                } else if ((!(D.frameTick & 1)) && ((((D.g_difficultyTier < 2) && ((D.g_shapeTargetCategory[D.g_planeTable.planes[wpIdx].nameIndex & 0x7f] & 0xc0) !== 0)) || ((D.g_planeTable.planes[wpIdx].flags & 0x500) !== 0)) || ((D.g_mapCellFlags[((D.g_planeTable.planes[wpIdx].mapX) >> 11) + (((D.g_planeTable.planes[wpIdx].mapY) >> 11) * 16)] & 1) !== 0))) {
                    drawStringActivePage("No Target", 252, 142, 0xf);
                }
                if (abs((D.g_ourHead + D.g_viewHeadingOffset) - D.g_targetBearing) > 0x2000) {
                    D.g_groundTargetLock = -1;
                }
            }
        }
    }
    D.g_axisInput1 = readAxisInput(1);
    if (D.g_currentWeaponType === 1) {
        if (D.g_viewMode === 0) {
            if (!(D.g_airTargetLock & 0x80)) {
                projectWorldToHud(D.g_simObjects[D.g_airTargetLock].posX, D.g_simObjects[D.g_airTargetLock].posY, D.g_simObjects[D.g_airTargetLock].alt);
                if (D.vtxScratch.vproj.x.lo !== (-1)) {
                    setDrawColor((D.g_nightMode !== 0 ? 8 : 0));
                    lockFlag = i16(0);
                    missileSpec = i16(D.missiles[D.missleSpec[D.missileSpecIndex].weaponIdx].specIndex);
                    if ((D.missleSpec[D.missileSpecIndex].ammo !== 0) && (D.sams[missileSpec].weaponClass === 7)) {
                        setDrawColor(0xf);
                        if (rangeApprox(D.vtxScratch.vproj.x.lo - 160, D.vtxScratch.vproj.y.lo - 56) < 48) {
                            if (((-D.g_projDepth) >> 3) < D.sams[missileSpec].lockRange) {
                                D.g_lockToneFlag = 1;
                                lockFlag = i16(1);
                                if ((((-D.g_projDepth) >> 1) >> 1) < D.sams[missileSpec].lockRange) {
                                    setDrawColor(((i8(D.gfxModeUnset)) !== 0 ? 0 : 0xc));
                                }
                            }
                        }
                    }
                    drawTargetBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 9, lockFlag);
                }
            }
        }
    }
    if (((D.g_activePanelMode === 0x13) && (D.g_currentWeaponType === 1)) && (D.g_airTargetLock !== (-1))) {
        wpIdx = i16(D.g_airTargetLock & 0x7f);
        drawTargetView(D.aircraftTypes[D.g_simObjects[wpIdx].spec].viewModelId, D.g_simObjects[wpIdx].posX, D.g_simObjects[wpIdx].posY, D.g_simObjects[wpIdx].alt, D.g_simObjects[wpIdx].heading.w, D.g_simObjects[wpIdx].pitch, D.g_simObjects[wpIdx].bank.w, 1, 1);
        drawMissileLock();
        buildRangeString(rangeApprox(D.g_viewX_ - D.g_simObjects[wpIdx].posX, D.g_viewY_ - D.g_simObjects[wpIdx].posY));
        drawStringActivePage(D.strBuf, 244, 170, 0xf);
        idx = i16(D.g_simObjects[wpIdx].spec);
        strcpy(D.strBuf, D.aircraftTypes[idx].name);
        strcat(D.strBuf, D.aircraftTypes[idx].altName);
        drawStringActivePage(D.strBuf, 248, 134, 0xf);
        if ((D.aircraftTypes[idx].modelId === (-1)) && (!(D.frameTick & 1))) {
            drawStringActivePage("No Target", 252, 140, 0xf);
        }
        if ((D.g_detailLevel !== 0) && (D.frameTick & 1)) {
            D.g_aamLeadDist = i16(((u16(0x8000 - D.g_simObjects[wpIdx].pitch)) * (D.g_simObjects[wpIdx].speed)) >>> 15);
            D.g_aamLeadDist = D.g_aamLeadDist - (abs(sinMul(D.g_simObjects[wpIdx].bank.w, D.g_aamLeadDist)) >> 1);
        }
    }
    poke_i16(D.g_pageFront, (1) * 2, 2);
    poke_i16(D.g_pageBack, (1) * 2, 2);
    if ((D.g_scopeSweepTimer > 0) && (D.g_threatLabelTarget < 0)) {
        idx = i16((-1) - D.g_threatLabelTarget);
        projectWorldToHud(D.g_simObjects[idx].posX, D.g_simObjects[idx].posY, D.g_simObjects[idx].alt);
        drawTargetLabel(D.aircraftTypes[D.g_simObjects[idx].spec].name, D.g_scopeArcColor, D.g_frameRateScaling - D.g_scopeSweepTimer);
    }
    if ((D.g_currentWeaponType === 2) && (D.g_viewMode === 0)) {
        missileSpecD = i16(D.missiles[D.missleSpec[D.missileSpecIndex].weaponIdx].specIndex);
        if ((missileSpecD === 30) && (abs(D.g_ourRoll) < 0x2000)) {
            tmp = i16(computeLoftAngle());
            loftDist = i16(idiv(cosMul(tmp, D.g_altitude), sinMul(-tmp, 0x20) + 1));
            pointX = i16(sinMul(D.g_ourHead, loftDist) + D.g_viewX_);
            pointY = i16(D.g_viewY_ - cosMul(D.g_ourHead, loftDist));
            projectWorldToHud(pointX, pointY, 0);
            if (D.vtxScratch.vproj.x.lo === (-1)) {
                D.vtxScratch.vproj.x.lo = (idiv(sinMul(D.g_ourRoll, 96 - D.g_flightPathMarkerY) << 2, 3)) + 160;
                D.vtxScratch.vproj.y.lo = 96;
            } else {
                setDrawColor(0xc);
                drawTargetBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 5, 1);
            }
            setDrawColor(0xf);
            drawHudViewLine(160, D.g_flightPathMarkerY, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
        }
        if (((missileSpecD === 30) || (missileSpecD === 29)) && (D.g_groundTargetLock >= 0)) {
            projectWorldToHud(D.g_planeTable.planes[D.g_groundTargetLock].mapX + sinMul(D.g_ourHead, 0x80), D.g_planeTable.planes[D.g_groundTargetLock].mapY - cosMul(D.g_ourHead, 0x80), D.g_viewZ);
            if (D.vtxScratch.vproj.x.lo !== (-1)) {
                if (missileSpecD === 30) {
                    D.g_projDepth = clampRange(rangeApprox(pointX - D.g_planeTable.planes[D.g_groundTargetLock].mapX, pointY - D.g_planeTable.planes[D.g_groundTargetLock].mapY) >> 3, 0x0, 0x40);
                } else {
                    D.g_projDepth = clampRange(computeMapTargetRange(D.g_groundTargetLock) >> 3, 0x0, 0x40);
                }
                setDrawColor(0xc);
                drawViewportLine(159 - D.g_projDepth, 33, 159 - D.g_projDepth, 30);
                drawViewportLine(D.g_projDepth + 160, 33, D.g_projDepth + 160, 30);
                drawViewportLine(159 - D.g_projDepth, 30, D.g_projDepth + 160, 30);
                setDrawColor(0xf);
                drawHudViewLine(D.vtxScratch.vproj.x.lo - 4, D.vtxScratch.vproj.y.lo, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo - 4);
                drawHudViewLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo - 4, D.vtxScratch.vproj.x.lo + 4, D.vtxScratch.vproj.y.lo);
                drawHudViewLine(D.vtxScratch.vproj.x.lo + 4, D.vtxScratch.vproj.y.lo, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo + 4);
                drawHudViewLine(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo + 4, D.vtxScratch.vproj.x.lo - 4, D.vtxScratch.vproj.y.lo);
            }
        }
    }
    if ((((D.g_hitEffectTimer !== 0) && (D.g_activePanelMode === 0x13)) && (D.g_lockedTargetKilled !== 0)) && (D.g_targetInHudFlag !== 0)) {
        blitSprite(252, 140, (abs(D.g_hitEffectTimer) - 8) * (-32), 0x3f, 32, 32, 0);
    }
    if (((D.g_activePanelMode === 0x13) && (D.g_prevKillMarker !== 0)) && (D.g_targetInHudFlag === 0)) {
        fillPanelBox(3, 3);
    }
}

export function drawTargetBox(centerX: number = 0, centerY: number = 0, size: number = 0, mode: number = 0): void {
    centerX = i16(centerX);
    centerY = i16(centerY);
    size = i16(size);
    mode = i16(mode);
    let halfHeight: number = 0;
    let left: number = 0;
    let top_: number = 0;
    let right: number = 0;
    let bottom: number = 0;
    if (D.g_hudVisible === 0) {
        return;
    }
    if (D.g_halfScaleRender !== 0) {
        size = i16(size >> 1);
    }
    halfHeight = i16(size - (size >> 2));
    right = i16(centerX + size);
    left = i16(centerX - size);
    bottom = i16(centerY + halfHeight);
    top_ = i16(centerY - halfHeight);
    if (mode === 0) {
        drawHudViewLine(left, top_, left, bottom);
        drawHudViewLine(left, bottom, right, bottom);
        drawHudViewLine(right, bottom, right, top_);
        drawHudViewLine(right, top_, left, top_);
    } else {
        drawHudViewLine(centerX, top_, right, centerY - (halfHeight >> 1));
        drawHudViewLine(right, centerY - (halfHeight >> 1), right, centerY + (halfHeight >> 1));
        drawHudViewLine(right, (halfHeight >> 1) + centerY, centerX, bottom);
        drawHudViewLine(centerX, bottom, left, (halfHeight >> 1) + centerY);
        drawHudViewLine(left, centerY + (halfHeight >> 1), left, centerY - (halfHeight >> 1));
        drawHudViewLine(left, centerY - (halfHeight >> 1), centerX, top_);
    }
}

export function drawMissileLock(): void {
    let markX: number = 0;
    let markY: number = 0;
    if ((D.g_lockToneFlag !== 0) && (D.g_hudVisible !== 0)) {
        if (D.g_drawPage !== 0) {
            drawStringActivePage("Missile Lock", 244, 150, 14);
        }
        setDrawColor(14);
        markX = i16(268);
        markY = i16(156);
        drawFullscreenLine(258, 156, 278, 156);
        drawFullscreenLine(markX, markY - 8, markX, markY + 8);
    }
}

export function drawTargetLabel(text: any = 0, color: number = 0, size: number = 0): void {
    color = i16(color);
    size = i16(size);
    if (D.vtxScratch.vproj.x.lo === (-1)) {
        return;
    }
    setDrawColor(color);
    if ((((size < D.vtxScratch.vproj.x.lo) && ((319 - size) > D.vtxScratch.vproj.x.lo)) && (size < D.vtxScratch.vproj.y.lo)) && ((88 - size) > D.vtxScratch.vproj.y.lo)) {
        drawTargetBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, size, 1);
    }
    if ((((D.vtxScratch.vproj.x.lo > 20) && (D.vtxScratch.vproj.x.lo < 280)) && (D.vtxScratch.vproj.y.lo > 0)) && (D.vtxScratch.vproj.y.lo < 82)) {
        drawStringActivePage(text, D.vtxScratch.vproj.x.lo - ((strlen(text)) * 2), D.vtxScratch.vproj.y.lo + 5, D.g_scopeArcColor);
    }
}

export function buildRangeString(rangeRaw: number = 0): void {
    rangeRaw = i16(rangeRaw);
    let p: number = 0;
    let a: number = 0;
    let b: number = 0;
    let c: number = 0;
    let d: number = 0;
    strcpy(D.strBuf, "Range ");
    strcat(D.strBuf, itoa(rangeRaw >> 6, D.g_itoaScratch, 10));
    strcat(D.strBuf, ".");
    strcat(D.strBuf, itoa(idiv((rangeRaw & 0x3f) * 2, 13), D.g_itoaScratch, 10));
    strcat(D.strBuf, " km");
}
