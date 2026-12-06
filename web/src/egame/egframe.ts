/* Translated from egframe.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileObject } from './egdata.generated';
import { comm, COMM_WORLDBUF_OFFSET } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 , ptrBytes } from '../c/cstd';
import { addTileEntry, findNearestTileObject } from './eg3dmap';
import { waitFrameSync } from './eg3dview';
import { spawnEnemyAircraft, updateThreatTargeting } from './egcombat';
import { UpdateThrottleState, drawFuelGauge } from './egflight';
import { keyDispatch, makeSound, playVoiceCue, recalcTimeScale, setupLodDistances, updateEngineSound } from './egkeys';
import { clampRange, cosMul, randomRange, rangeApprox, readAxisInput, seedRng, shapeDataOffset, sinMul } from './egmath';
import { setupDac } from './egsys';
import { clearStatusPanel, drawFullscreenLine, drawNumber, fillRectBoth, hudMessage, initTacMapView, objectToScreen, redrawTacMap, setActivePanel, setDrawColor, setTimedMessage, switchIndicatorColor } from './egtacmap';
import { computeThreatScore, updateObjects, updateThreatSites } from './egthreat';
import { blitSprite } from './egui';
import { FP_OFF, FP_SEG, abs, gfx_copyRect, gfx_flipPage, gfx_getDisplayPage, gfx_waitRetrace, itoa, movedata, strcat, strcpy, strlen } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function updateFrame(): void {
    let tmp: number = 0;
    let unused: number = 0;
    const val__ = new Uint16Array(1);
    const screenY__ = new Uint16Array(1);
    let i: number = 0;
    let objIdx: number = 0;
    D.g_viewX_ = i16((D.g_ViewX + 0x10) >> 5);
    D.g_viewY_ = -((i16((D.g_ViewY + 0x10) >> 5)) - 0x8000);
    if (D.g_initPhase === 1) {
        D.g_playerPlaneFlags = 0;
        if (comm.gameData.difficulty === 4) {
            comm.gameData.difficulty = 2;
            D.g_autopilotEngaged = 1;
            D.g_playerPlaneFlags = D.g_playerPlaneFlags | 0x1000;
            comm.commData.gfxModeChar = (comm.commData.gfxModeChar & ~0xff) | ((i8(comm.commData.gfxModeChar) | 1) & 0xff);
        }
        i = i16(u8(comm.commData.sndOvlName[0]));
        if ((i === 0x69) || (i === 0x49)) {
            D.g_axisInputAccum[2] = 1;
        }
        findWaypointFeatures();
        D.g_threatActiveTimer = 0;
        D.g_scopeSweepTimer = 1;
        D.g_airTargetLock = D.g_groundTargetLock = -1;
        D.g_fireCooldown = D.g_bombDamageMask = D.missileSpecIndex = D.g_autopilotAltitude = D.waypointIndex = D.g_unusedWaypointTail = 0;
        D.g_closestThreatIndex = D.g_unusedEventHist0 = D.g_unusedEventHist1 = D.g_unusedEventHist2 = i8(D.g_halfScaleRender = 0);
        D.g_threatRefX = D.g_threatRefY = D.g_threatRefZ = 0;
        D.g_prevThreatIndex = D.g_smokeSourceIdx = -1;
        D.g_fuelRemaining = 10000;
        D.g_gunHits = 0;
        D.waypointIndex = 1;
        D.g_currentWeaponType = 1;
        drawWeaponSelectMarker(0);
        D.g_frameTimingAccum = 12;
        D.g_frameRateScaling = 4;
        recalcTimeScale();
        D.g_mapZoomLevel = 1;
        D.g_radarScopeRange = 1;
        tmp = i16(D.g_northSouthSign = (comm.gameData.theater === 6 ? 1 : (comm.gameData.theater & 1 ? 1 : -1)));
        if ((D.g_planeTable.planes[D.g_targetSlots[0].viewIndex].flags & 0x200) !== 0) {
            D.g_ViewX = D.g_ViewX - (tmp * 0x80);
            D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((i8(D.g_playerPlaneFlags) | 8) & 0xff);
        } else {
            D.g_ViewY = D.g_ViewY - (1800 * D.g_northSouthSign);
        }
        initFrameRandom();
        appendMapEvent(8, 0);
        initTacMapView();
        switchIndicatorColor(3, 10);
        setActivePanel(19);
        D.g_groundTargetLock = D.g_airTargetLock = -1;
        D.g_difficultyTier = 2;
        D.g_missionStatus = comm.gameData.difficulty;
        comm.gameData.unk4 = 1;
        D.g_detailLevel = comm.commData.setupDetail;
        setupLodDistances();
        comm.commData.setupDone = 1;
        D.g_gunAmmo = 1000;
        if ((D.g_missionStatus === 0) || (D.g_autopilotEngaged !== 0)) {
            D.g_northSouthSign = ((D.g_viewY_ - D.waypoints[1].mapY) < 0x8000 ? 1 : -1);
            D.g_altitude = 2000;
            D.g_velocity = 8100;
            D.g_setThrust = 100;
            UpdateThrottleState();
            D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((i8(D.g_playerPlaneFlags) | 1) & 0xff);
            D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((i8(D.g_playerPlaneFlags) & (~8)) & 0xff);
            if ((comm.gameData.totalScore === 0) && (comm.gameData.theater !== 6)) {
                for (i = i16(0); i < (D.g_groundUnitCount - 4); i = i16(i + 1)) {
                    if ((i & 1) === 0) {
                        D.g_simObjects[i].flags.b[0] = D.g_simObjects[i].flags.b[0] | 2;
                        D.g_simObjects[i].alt = 2200;
                        D.g_simObjects[i].speed = 300;
                        D.g_simObjects[i].posX = ((i * 12) + D.g_viewX_) - 36;
                        D.g_simObjects[i].posY = D.g_viewY_ - (((i * 0x20) + 150) * D.g_northSouthSign);
                        D.g_simObjects[i].worldX = (D.g_simObjects[i].posX) * 32;
                        D.g_simObjects[i].worldY = (D.g_simObjects[i].posY) * 32;
                        D.g_simObjects[i].heading.w = D.g_ourHead + 0x8000;
                    }
                }
            }
        }
        if (comm.gameData.theater !== 6) {
            D.g_simObjects[1].flags.b[0] = D.g_simObjects[1].flags.b[0] | 2;
            D.g_simObjects[1].alt = 2100;
            D.g_simObjects[1].speed = 700;
            D.g_wingmanX = D.g_viewX_;
            D.g_wingmanY = (80 * D.g_northSouthSign) + D.g_viewY_;
            D.g_simObjects[1].worldX = (D.g_wingmanX) * 32;
            D.g_simObjects[1].worldY = (D.g_wingmanY) * 32;
            D.g_simObjects[1].heading.w = D.g_ourHead;
        }
        D.g_northSouthSign = tmp;
        initWeaponLoadout();
        D.g_initPhase = 2;
        gfx_flipPage();
        D.g_finalThreatScore = computeThreatScore();
    }
    val__[0] = u16(clampRange(D.g_viewX_, 0x100, 0x7e00));
    if (val__[0] !== D.g_viewX_) {
        D.g_viewX_ = val__[0];
        D.g_ViewX = (val__[0]) << 5;
    }
    val__[0] = u16(clampRange(D.g_viewY_, 0x200, 0x7d00));
    if (val__[0] !== D.g_viewY_) {
        D.g_viewY_ = val__[0];
        D.g_ViewY = (0x8000 - D.g_viewY_) << 5;
    }
    poke_i8(((u32(0)) << 16) | (u32(0x417)), 0, peek_i8(((u32(0)) << 16) | (u32(0x417)), 0) & 0xf);
    updateThreatSites();
    updateObjects();
    updateThreatTargeting();
    tickMessageTimers();
    updateBulletsAndFire();
    updateTracerParticles();
    applyGravityFall();
    if (objectToScreen(D.g_viewX_, D.g_viewY_, val__, screenY__) !== 0) {
        D.g_drawPage = -(gfx_getDisplayPage() - 1);
        gfx_copyRect(2, val__[0] - 3, screenY__[0] - 3, D.g_drawPage, val__[0] - 3, screenY__[0] - 3, 6, 6);
        blitSprite(val__[0] - 1, screenY__[0] - 1, ((((D.g_ourHead + 0x1000) >> 0xd) & 7) * 4) + 164, 4, 4, 4, 0);
        D.g_drawPage = 1 - D.g_drawPage;
        if ((((((i16(val__[0])) < 32) || ((i16(val__[0])) > 88)) || ((i16(screenY__[0])) < 118)) || ((i16(screenY__[0])) > 162)) && (D.g_mapZoomLevel > 2)) {
            --D.g_mapZoomLevel;
            redrawTacMap(D.g_viewX_, D.g_viewY_);
        }
    } else {
        redrawTacMap(D.g_viewX_, D.g_viewY_);
    }
    D.g_unusedViewXSnap = D.g_viewX_;
    D.g_unusedViewYSnap = D.g_viewY_;
    if (D.g_directorEventDeadline === D.frameTick) {
        if (D.g_autopilotEngaged === 0) {
            D.g_viewMode = 0;
        }
        D.g_directorEventDeadline = -1;
    }
    if (D.g_threatActiveTimer !== 0) {
        --D.g_threatActiveTimer;
    }
    if ((D.g_destroyedCueDeadline !== 0) && (D.frameTick === D.g_destroyedCueDeadline)) {
        D.g_destroyedCueDeadline = 0;
        playVoiceCue(2);
    }
    skip_target_section: {
    if ((D.frameTick & 7) !== 0) {
        break skip_target_section;
    }
    D.g_prevThreatIndex = D.g_closestThreatIndex;
    D.g_nearestThreatRange = 0x7fff;
    for (i = i16(0); i < D.g_planeCount; i = i16(i + 1)) {
        if ((((D.g_planeTable.planes[i].flags & 0x201) !== 0) && ((D.g_planeTable.planes[i].flags & 0x500) !== 0)) && ((D.g_planeTable.planes[i].flags & 0x800) === 0)) {
            tmp = i16(rangeApprox(D.g_viewX_ - D.g_planeTable.planes[i].mapX, D.g_viewY_ - D.g_planeTable.planes[i].mapY));
            if (tmp < D.g_nearestThreatRange) {
                D.g_nearestThreatRange = tmp;
                D.g_closestThreatIndex = i;
            }
        }
    }
    if (D.g_prevThreatIndex !== D.g_closestThreatIndex) {
        D.g_targetSlots[1].viewIndex = D.g_closestThreatIndex;
        D.waypoints[3].mapX = D.g_planeTable.planes[D.g_closestThreatIndex].mapX;
        D.waypoints[3].mapY = D.g_planeTable.planes[D.g_closestThreatIndex].mapY;
    }
    // (the copy-protection check of the COMM MCB magic written by F15.COM is not needed here)
    if ((D.g_prevThreatIndex !== D.g_closestThreatIndex) && ((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x800) === 0)) {
        for (i = i16(1); i <= 2; i = i16(i + 1)) {
            D.g_simObjects[D.g_groundUnitCount - i].flags.b[0] = D.g_simObjects[D.g_groundUnitCount - i].flags.b[0] & (~2);
            D.g_simObjects[D.g_groundUnitCount - i].spec = (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x400 ? 13 : 0);
            if (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x100) {
                D.g_simObjects[D.g_groundUnitCount - i].spec = 18;
            }
            D.g_simObjects[D.g_groundUnitCount - i].objType = D.g_closestThreatIndex;
        }
        for (i = i16(3); i <= 4; i = i16(i + 1)) {
            objIdx = i16(D.g_groundUnitCount - i);
            D.g_simObjects[objIdx].flags.b[0] = D.g_simObjects[objIdx].flags.b[0] | 2;
            D.g_simObjects[objIdx].posX = D.g_planeTable.planes[D.g_closestThreatIndex].mapX;
            D.g_simObjects[objIdx].posY = D.g_planeTable.planes[D.g_closestThreatIndex].mapY;
            if ((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200) !== 0) {
                D.g_simObjects[objIdx].posX = D.g_simObjects[objIdx].posX + (D.g_northSouthSign * 5);
                D.g_simObjects[objIdx].posY = D.g_simObjects[objIdx].posY + (((i & 1) * D.g_northSouthSign) * 0x10);
                D.g_simObjects[objIdx].alt = 132;
            } else {
                D.g_simObjects[objIdx].posX = D.g_simObjects[objIdx].posX + 10;
                D.g_simObjects[objIdx].posY = D.g_simObjects[objIdx].posY + (((i + D.g_closestThreatIndex) & 3) * 0x10);
                D.g_simObjects[objIdx].alt = 4;
            }
            D.g_simObjects[objIdx].worldX = (D.g_simObjects[objIdx].posX) << 5;
            D.g_simObjects[objIdx].worldY = (D.g_simObjects[objIdx].posY) << 5;
            D.g_simObjects[objIdx].heading.w = -randomRange(0x4000);
            D.g_simObjects[objIdx].spec = (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x400 ? 8 : 11);
            if (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x100) {
                D.g_simObjects[objIdx].spec = 9;
            }
        }
    }
    if ((D.frameTick & 0x7f) === 0) {
        if ((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x800) === 0) {
            objIdx = i16((D.frameTick & 0x80 ? D.g_groundUnitCount - 1 : D.g_groundUnitCount - 2));
            if ((D.g_simObjects[objIdx].flags.b[0] & 2) === 0) {
                spawnEnemyAircraft(objIdx, D.g_closestThreatIndex);
                D.g_simObjects[objIdx].flags.w = 0x207;
                D.g_simObjects[objIdx].alt = 1000;
                D.g_simObjects[objIdx].speed = 250;
                D.g_simObjects[objIdx].worldY = D.g_simObjects[objIdx].worldY + (D.g_northSouthSign * 0x3000);
            }
        }
        D.g_unusedEventHist2 = D.g_unusedEventHist1;
        D.g_unusedEventHist1 = D.g_unusedEventHist0;
        D.g_unusedEventHist0 = 0;
    }
    }
    if ((D.g_nearestThreatRange < 0x200) || (D.g_groundAltitude === D.g_viewZ)) {
        D.g_groundAltitude = 0;
        D.g_attackRangeX = 0xa0;
        D.g_attackRangeY = 0x800;
        if (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x800) {
            D.g_attackRangeY = 0x400;
        }
        if (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200) {
            D.g_groundAltitude = 0x80;
            D.g_attackRangeX = 0x100;
            D.g_attackRangeY = 0x3c0;
            if ((D.g_viewZ === 0x80) && (D.g_knots > 0x50)) {
                if ((((D.g_viewY_ - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) * D.g_northSouthSign) >= 0x10) && (((D.g_viewY_ - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) * D.g_northSouthSign) <= 0x14)) {
                    if (abs(D.g_ourHead - ((1 - D.g_northSouthSign) << 0xe)) < 0x2000) {
                        D.g_autoCrashDive = 1;
                        makeSound(22, 2);
                    }
                }
            }
        }
        if (comm.gameData.unk4 === 1) {
            D.g_attackRangeX = D.g_attackRangeX + 0x100;
            D.g_attackRangeY = D.g_attackRangeY + 0x200;
        }
        if ((abs(D.g_viewX_ - D.g_planeTable.planes[D.g_closestThreatIndex].mapX) > (D.g_attackRangeX >> 5)) || (abs(D.g_viewY_ - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) > (D.g_attackRangeY >> 5))) {
            D.g_groundAltitude = 0;
            D.g_inLandingCorridor = 0;
        } else {
            D.g_inLandingCorridor = 1;
            if (((((D.g_knots <= 1) && ((D.frameTick & 7) === 0)) && (D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x500)) && (D.g_landingTimer !== 0)) && (!(D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x800))) {
                D.g_gearDownArmed = 1;
                D.g_landingDoneFlag = 1;
                if ((D.g_landingTimer++) === 1) {
                    hudMessage("Safe Landing");
                    D.g_autopilotAltitude = 0;
                    D.g_autoLandingActive = 0;
                    playVoiceCue(4);
                }
                if ((D.g_playerPlaneFlags & 0x6000) === 0x6000) {
                    if (D.g_landingTimer > D.g_frameRateScaling) {
                        finalizeMission(0);
                    }
                } else {
                    if (D.g_landingTimer === 2) {
                        ++D.g_resupplyCount;
                        appendMapEvent(10, D.g_closestThreatIndex);
                    }
                    if (D.g_landingTimer > D.g_frameRateScaling) {
                        initWeaponLoadout();
                        if (D.frameTick & 8) {
                            hudMessage("Ready for takeoff");
                        } else {
                            hudMessage("Weapons replenished");
                        }
                    }
                }
            }
        }
        /* label end_landing_check */
        if (((D.g_landingDoneFlag === 0) && (D.g_missionStatus === 0)) && (D.g_playerPlaneFlags & 0x6000)) {
            if ((abs(D.g_viewX_ - D.g_planeTable.planes[D.g_closestThreatIndex].mapX) < 0x10) && (abs(D.g_viewY_ - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) < 0x10)) {
                D.g_setThrust = D.g_velocity = D.g_altitude = 0;
                D.g_ViewX = (D.g_planeTable.planes[D.g_closestThreatIndex].mapX) << 5;
                D.g_ViewY = (0x8000 - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) << 5;
            } else {
                hudMessage("Automatic Landing Engaged");
                D.g_autoLandingActive = 1;
                i = i16(D.g_frameRateScaling * 2);
                if (i > 14) {
                    i = i16(14);
                }
                D.g_velocity = 5400;
                D.g_altitude = D.g_altitude - (idiv(D.g_altitude - D.g_groundAltitude, i));
                if (D.g_altitude < u16(D.g_groundAltitude + 5)) {
                    D.g_altitude = D.g_groundAltitude + 5;
                }
                D.g_ViewX = D.g_ViewX - (idiv(D.g_ViewX - ((D.g_planeTable.planes[D.g_closestThreatIndex].mapX) << 5), i));
                D.g_ViewY = D.g_ViewY - (idiv(D.g_ViewY - ((0x8000 - D.g_planeTable.planes[D.g_closestThreatIndex].mapY) << 5), i));
            }
        }
    } else {
        D.g_landingDoneFlag = 0;
        D.g_inLandingCorridor = 0;
    }
    /* label skip_autopilot */
    if (D.g_inLandingCorridor === 0) {
        if (D.g_viewZ === 0) {
            if (((((comm.gameData.unk4 !== 0) || (D.g_gunHits > 4)) || (D.g_fuelRemaining === 0)) && (D.g_ejectState === 0)) && (D.g_knots > 50)) {
                0;
                makeSound(0, 2);
                setDrawColor(0);
                fillRectBoth(0, 0, 319, 199);
                waitFrameSync(120);
                finalizeMission(1);
            }
        } else {
            D.g_landingTimer = 1;
        }
    }
    if ((D.g_savedPosVisible !== 0) && ((D.g_viewMode & 0x80) === 0)) {
        0;
        if ((comm.gameData.unk4 !== 0) && (D.g_altitude !== 0)) {
            makeSound(0, 2);
            gfx_waitRetrace();
            waitFrameSync(120);
            finalizeMission(2);
        } else {
            D.g_altitude = D.g_altitude + 500;
            D.g_autopilotAltitude = 0;
        }
    }
    D.g_targetLeadAngle = ((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200) && (D.g_nearestThreatRange < 0x500) ? ((idiv(D.g_northSouthSign << 8, D.g_frameRateScaling)) + D.g_targetLeadAngle) & 0xfff : 0);
    ++D.frameTick;
    if ((D.frameTick % D.g_frameRateScaling) === 0) {
        ++D.g_missionTick;
        if ((D.g_missionTick & 0x1f) === 0) {
            appendMapEvent(9, 0);
        }
        if (D.g_missionTick === 1) {
            playVoiceCue(0);
            updateEngineSound();
        }
        if ((D.g_autopilotEngaged !== 0) && ((D.g_missionTick & 3) === 0)) {
            generateRandomRadioMessage();
        }
    }
    if ((++D.g_frameRateAccum) >= u16(D.g_frameRateScaling * 4)) {
        D.g_jiffiesPerFrame = idiv(D.g_frameTimingAccum, D.g_frameRateScaling);
        D.g_frameTimingAccum = D.g_frameTimingAccum - ((((D.g_frameSyncWait * 2) - 1) * D.g_frameRateScaling) * 2);
        if (D.g_frameTimingAccum < 4) {
            D.g_frameTimingAccum = 4;
        }
        val__[0] = u16(clampRange(idiv(D.g_frameRateScaling * 0x3c0, D.g_frameTimingAccum * D.g_timeAccelMode), 1, 0xff));
        D.g_frameRateAccum = D.g_frameTimingAccum = 0;
        if (abs((D.g_frameRateScaling * 4) - val__[0]) > 3) {
            D.g_frameRateScaling = (i16(val__[0] + 2)) >> 2;
            recalcTimeScale();
        }
        D.g_enemyAlertFlag = 0;
        for (i = i16(3); i < D.g_targetEntityCount; i = i16(i + 1)) {
            if ((D.g_planeTable.planes[i].alertLevel > 0xc0) && ((D.g_planeTable.planes[i].flags & 0x80) === 0)) {
                ++D.g_enemyAlertFlag;
                break;
            }
        }
        for (i = i16(0); i < D.g_groundUnitCount; i = i16(i + 1)) {
            if ((D.g_simObjects[i].damage > 0xc0) && ((D.g_simObjects[i].flags.b[0] & 2) !== 0)) {
                ++D.g_enemyAlertFlag;
                break;
            }
        }
    }
    dispatchKeyScancode();
}

export function dispatchKeyScancode(): void {
    let unused0: number = 0;
    let unused1: number = 0;
    let unused2: number = 0;
    let unused3: number = 0;
    let unused4: number = 0;
    let unused5: number = 0;
    let unused6: number = 0;
    let unused7: number = 0;
    keyDispatch(D.keyScancode);
}

export function countermeasures(eventType: number = 0): void {
    eventType = i16(eventType);
    let name_: any = 0;
    let i: number = 0;
    let slot: number = 0;
    slot = i16(-1);
    if ((D.g_eventTimers[eventType]--) <= 0) {
        D.g_eventTimers[eventType] = 0;
        hudMessage("Stores exhausted");
    } else {
        for (i = i16(1); i < 4; i = i16(i + 1)) {
            if (D.mapEvents[i].ttl === 0) {
                slot = i16(i);
            }
        }
        if (slot !== (-1)) {
            D.mapEvents[slot].mapX = D.g_viewX_;
            D.mapEvents[slot].mapY = D.g_viewY_;
            D.mapEvents[slot].type = eventType;
            D.mapEvents[slot].ttl = (-((D.g_missionStatus * 3) - 15)) * D.g_frameRateScaling;
            switch (eventType) {
            case 1:
                name_ = "Flare";
                break;
            case 2:
                name_ = "Chaff";
                break;
            }
            strcpy(D.strBuf, name_);
            strcat(D.strBuf, " released");
            hudMessage(D.strBuf);
            strcpy(D.strBuf, name_);
            strcat(D.strBuf, ":");
            strcat(D.strBuf, itoa(D.g_eventTimers[eventType], D.g_itoaScratch, 10));
            setTimedMessage(D.strBuf);
        }
        makeSound(22, 2);
    }
}

export function tickMessageTimers(): void {
    let i: number = 0;
    for (i = i16(0); i < 4; i = i16(i + 1)) {
        if (D.mapEvents[i].ttl !== 0) {
            --D.mapEvents[i].ttl;
            if (D.mapEvents[i].ttl === 0) {
                D.mapEvents[i].type = 0;
            }
        }
    }
}

export function updateBulletsAndFire(): void {
    let off: number = 0;
    let firing: number = 0;
    let unused: number = 0;
    let i: number = 0;
    let mag: number = 0;
    let slot: number = 0;
    for (i = i16(0); i < (D.g_bulletTrackCount + 4); i = i16(i + 1)) {
        off = i16(i * 12);
        if ((peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posX'), off), 0)) !== 0) {
            poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posX'), off), 0, peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posX'), off), 0) + (peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velX'), off), 0)));
            poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posY'), off), 0, peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posY'), off), 0) + (peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velY'), off), 0)));
            poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'alt'), off), 0, peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'alt'), off), 0) + (peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velZ'), off), 0)));
        }
    }
    if (!(D.frameTick & 1)) {
        return;
    }
    slot = i16((D.frameTick >> 1) % D.g_bulletTrackCount);
    firing = i16(readAxisInput(0));
    no_fire: {
    if (!firing) {
        break no_fire;
    }
    if (D.g_gunAmmo <= 0) {
        break no_fire;
    }
    if (D.g_ejectState !== 0) {
        break no_fire;
    }
    D.g_gunAmmo = clampRange(D.g_gunAmmo - (idiv(40, D.g_frameRateScaling)), 0, 1000);
    makeSound(4, 2);
    mag = i16(idiv(186, D.g_frameRateScaling));
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velZ'), slot * 12), 0, sinMul(D.g_ourPitch, mag) << 5);
    mag = i16(cosMul(D.g_ourPitch, mag));
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velX'), slot * 12), 0, sinMul(D.g_ourHead, mag));
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velY'), slot * 12), 0, -cosMul(D.g_ourHead, mag));
    off = i16(slot * 12);
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posX'), off), 0, (peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velX'), off), 0)) + D.g_viewX_);
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posY'), off), 0, (peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velY'), off), 0)) + D.g_viewY_);
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'alt'), off), 0, ((peek_i16(ptrAdd(addrOf(D.bulletTracks[0], 'velZ'), off), 0)) + D.g_viewZ) - 2);
    D.g_gunFiredFlag = 1;
    done_fire: {
    break done_fire;
    }
    poke_i16(ptrAdd(addrOf(D.bulletTracks[0], 'posX'), slot * 12), 0, 0);
    D.g_gunFiredFlag = 0;
    }
    if (firing) {
        strcpy(D.strBuf, "GUN:");
        strcat(D.strBuf, itoa(D.g_gunAmmo, D.g_itoaScratch, 10));
        setTimedMessage(D.strBuf);
    }
}

export function updateTracerParticles(): void {
    let i: number = 0;
    let slot: number = 0;
    if (D.g_smokeSourceIdx !== (-1)) {
        for (i = i16(0); i < 8; i = i16(i + 1)) {
            D.g_particles[i].alt = D.g_particles[i].alt + 10;
            D.g_particles[i].posY = D.g_particles[i].posY + (D.g_particles[i].alt >> 9);
            poke_i8(ptrAdd(addrOf(D.g_particles[i], 'spin'), 1), 0, peek_i8(ptrAdd(addrOf(D.g_particles[i], 'spin'), 1), 0) + 6);
        }
        if (!((i8(D.frameTick)) & 0xf)) {
            slot = i16((D.frameTick >> 4) & 7);
            D.g_particles[slot].posX = D.g_planeTable.planes[D.g_smokeSourceIdx].mapX;
            D.g_particles[slot].posY = D.g_planeTable.planes[D.g_smokeSourceIdx].mapY;
            D.g_particles[slot].alt = 0x80;
            D.g_particles[slot].spin = randomRange(0x100) << 8;
            D.g_smokeParticleSlot = slot;
        }
    }
}

export function applyGravityFall(): void {
    if (D.g_wreckAlt > 0) {
        if (D.g_wreckFallVel > (-16)) {
            D.g_wreckFallVel = D.g_wreckFallVel - 12;
        }
        D.g_wreckAlt = D.g_wreckAlt + D.g_wreckFallVel;
    }
}

export function initFrameRandom(): void {
    let seedSum: number = 0;
    let unused0: number = 0;
    let unused1: number = 0;
    let unused2: number = 0;
    seedRng();
    clearStatusPanel();
    D.frameTick = randomRange(0x1000) & 0x7ff8;
    seedSum = i16(D.g_targetSlots[0].seedNoise + D.g_targetSlots[1].seedNoise);
    D.g_nightMode = ((((comm.gameData.theater === 6 ? 5 : 9)) < randomRange(0x10)) ? 1 : 0);
    if (D.g_nightMode && D.g_dacSupported) {
        setupDac();
    }
    D.g_unusedFrameVal = (seedSum & 0xf) << 8;
    D.g_missionTick = 0;
}

export function resetSimObjectLocks(): void {
    let i: number = 0;
    for (i = i16(0); i < D.g_groundUnitCount; i = i16(i + 1)) {
        D.g_simObjects[i].terrainColor = -1;
    }
    D.g_trackedEnemyIdx = -1;
}

export function initWeaponLoadout(): void {
    let i: number = 0;
    i = i16(D.g_gunHits = D.g_bombDamageMask = 0);
    for (; i < 3; i = i16(i + 1)) {
        D.missleSpec[i].weaponIdx = comm.commData.weaponType[i];
        D.missleSpec[i].ammo = comm.commData.weaponCount[i];
    }
    D.g_gunAmmo = 1000;
    D.g_fuelRemaining = 10000;
    D.g_eventTimers[2] = 18;
    D.g_eventTimers[1] = 12;
    drawWeaponAmmo();
    drawFuelGauge();
    UpdateThrottleState();
}

export function drawWeaponAmmo(): void {
    let x: number = 0;
    let i: number = 0;
    if (D.g_hudVisible === 0) {
        return;
    }
    for (i = i16(0); i < 3; i = i16(i + 1)) {
        setDrawColor(0);
        x = i16(D.g_tacmapIndicators[i]);
        fillRectBoth(x - 1, 190, x + 2, 194);
        drawNumber(D.missleSpec[i].ammo, x, 190, 0xc);
    }
}

export function drawWeaponSelectMarker(weaponIdx: number = 0): void {
    weaponIdx = i16(weaponIdx);
    if (D.g_hudVisible === 0) {
        return;
    }
    poke_i16(D.g_pageFront, (2) * 2, 0);
    drawFullscreenLine(D.g_weaponMarkerBoxX[D.g_weaponMarkerSel], 196, D.g_weaponMarkerBoxX[D.g_weaponMarkerSel] + 6, 196);
    poke_i16(D.g_pageFront, (2) * 2, 7);
    drawFullscreenLine(D.g_weaponMarkerBoxX[D.g_weaponMarkerSel], 197, D.g_weaponMarkerBoxX[D.g_weaponMarkerSel] + 6, 197);
    poke_i16(D.g_pageFront, (2) * 2, 0xc);
    drawFullscreenLine(D.g_weaponMarkerBoxX[weaponIdx], 196, D.g_weaponMarkerBoxX[weaponIdx] + 6, 196);
    poke_i16(D.g_pageFront, (2) * 2, 4);
    drawFullscreenLine(D.g_weaponMarkerBoxX[weaponIdx], 197, D.g_weaponMarkerBoxX[weaponIdx] + 6, 197);
    D.g_weaponMarkerSel = weaponIdx;
}

export function finalizeMission(outcome: number = 0): void {
    outcome = i16(outcome);
    0;
    if ((D.g_ejectState !== 0) && (outcome !== 0)) {
        return;
    }
    D.g_missionEndedFlag[0] = 1;
    comm.commData.continueFlag = outcome;
    if ((outcome === 0) && (D.g_ejectState === 0)) {
        comm.commData.setupDone = 3;
    }
    comm.commData.worldX = D.g_viewX_;
    comm.commData.worldY = D.g_viewY_;
    comm.commData.bombDamage = D.g_bombDamageMask;
    comm.commData.gunHits = D.g_gunHits;
    comm.commData.weaponCount[0] = D.g_finalThreatScore;
    comm.commData.weaponCount[1] = D.g_resupplyCount;
    appendMapEvent(8, 0);
}

export function scheduleEventCheck(eventObjIdx: number = 0, priority: number = 0): void {
    eventObjIdx = i16(eventObjIdx);
    priority = u16(priority);
    if (priority > (u16(D.g_directorMode))) {
        return;
    }
    if (D.g_directorEventDeadline !== (-1)) {
        return;
    }
    D.g_viewTargetObj = eventObjIdx;
    scheduleTimedEvent(137, (D.g_directorMode === 1 ? 3 : 4));
}

export function scheduleTimedEvent(viewMode: number = 0, delay: number = 0): void {
    viewMode = i16(viewMode);
    delay = i16(delay);
    if (D.g_directorMode === 0) {
        return;
    }
    D.g_viewMode = viewMode;
    D.g_directorEventDeadline = (delay * D.g_frameRateScaling) + D.frameTick;
}

export function generateRandomRadioMessage(): void {
    let idx: number = 0;
    if (D.g_directorEventDeadline !== (-1)) {
        return;
    }
    D.g_autopilotAltitude = 500;
    D.g_directorMode = 2;
    switch (randomRange(3)) {
    case 0:
        idx = i16(randomRange(D.g_planeCount - 3) + 3);
        D.g_viewTargetObj = idx + 0x40;
        D.g_viewMode = 137;
        placeString(idx);
        hudMessage(D.strBuf);
        break;
    case 1:
        do {
            idx = i16(randomRange(D.g_groundUnitCount));
        } while (D.g_simObjects[idx].speed === 0);
        D.g_viewTargetObj = idx + 0x20;
        D.g_viewMode = 137;
        strcpy(D.strBuf, D.aircraftTypes[D.g_simObjects[idx].spec].name);
        strcat(D.strBuf, " on patrol");
        hudMessage(D.strBuf);
        break;
    case 2:
        D.g_viewMode = 135;
        hudMessage("F15 Strike Eagle");
        break;
    }
}

export function appendMapEvent(eventType: number = 0, eventArg: number = 0): void {
    eventType = i16(eventType);
    eventArg = i16(eventArg);
    if (D.g_eventLogCount >= 255) {
        return;
    }
    D.g_replayLog.events[D.g_eventLogCount].coord = D.g_missionTick;
    D.g_replayLog.events[D.g_eventLogCount].screenX = (u16(D.g_viewX_)) >> 7;
    D.g_replayLog.events[D.g_eventLogCount].screenY = (u16(D.g_viewY_)) >> 7;
    D.g_replayLog.events[D.g_eventLogCount].type = eventType;
    D.g_replayLog.events[D.g_eventLogCount].arg = eventArg;
    ++D.g_eventLogCount;
    D.g_replayLog.events[D.g_eventLogCount].type = 0;
}

export function placeString(waypointIdx: number = 0): void {
    waypointIdx = i16(waypointIdx);
    strcpy(D.strBuf, D.g_targetNameTable[D.g_planeTable.planes[waypointIdx].nameIndex & 0x7f]);
    if (strlen(D.g_targetNameTable[peek_i16(D.g_planeTable, (waypointIdx * 8) * 2)])) {
        if (strlen(D.g_targetNameTable[D.g_planeTable.planes[waypointIdx].nameIndex & 0x7f])) {
            strcat(D.strBuf, " at ");
        }
        strcat(D.strBuf, D.g_targetNameTable[peek_i16(D.g_planeTable, (waypointIdx * 8) * 2)]);
    }
    if ((strlen(D.strBuf)) > 25) {
        D.g_strTruncDot = 46;
        D.g_strTruncTerm[0] = 0;
    }
}

export function initMissionStrings(): void {
    let nameIdx: number = 0;
    let i: number = 0;
    setCommWorldbufPtr();
    D.flagFarToNear = 1;
    moveStuff();
    D.g_targetNameTable[0] = ptrAdd(D.g_stringPool, 0);
    nameIdx = i16(1);
    for (i = i16(0); i < 750; i = i16(i + 1)) {
        if ((D.g_stringPool[i] === 0) && (nameIdx < 100)) {
            D.g_targetNameTable[((__t) => (nameIdx = i16(__t + 1), __t))(nameIdx)] = ptrAdd(D.g_stringPool, i + 1);
        }
    }
    if (comm.gameData.difficulty !== 0) {
        D.g_ViewX = ((D.g_planeTable.planes[D.g_targetSlots[0].viewIndex].mapX) << 5) + 2;
        D.g_ViewY = (0x8000 - (D.g_planeTable.planes[D.g_targetSlots[0].viewIndex].mapY)) << 5;
    } else {
        D.g_ViewX = ((D.waypoints[0].mapX) << 5) + 2;
        D.g_ViewY = (0x8000 - (D.waypoints[0].mapY)) << 5;
    }
    D.g_viewX_ = (D.g_ViewX + 0x10) >> 5;
    D.g_viewY_ = 0x8000 - ((D.g_ViewY + 0x10) >> 5);
}

export function findWaypointFeatures(): void {
    let nameIdx: number = 0;
    let slot: number = 0;
    nameIdx = i16(D.size3d3);
    for (slot = i16(0); slot < 2; slot = i16(slot + 1)) {
        if ((D.g_targetSlots[slot].flags >> 8) !== 0) {
            D.g_nearestTileObj = findNearestTileObject((D.g_planeTable.planes[D.g_targetSlots[slot].planeIndex].mapX) << 5, (0x8000 - (D.g_planeTable.planes[D.g_targetSlots[slot].planeIndex].mapY)) << 5);
            if (D.g_nearestTileObj !== 0) {
                D.g_shapeTargetCategory[nameIdx] = D.g_shapeTargetCategory[at(TileObject, D.g_nearestTileObj).id];
                strcpy(D.g_targetNameTable[nameIdx], D.g_targetNameTable[at(TileObject, D.g_nearestTileObj).id]);
                D.g_targetNameTable[nameIdx + 1] = ptrAdd(ptrAdd(D.g_targetNameTable[nameIdx], strlen(D.g_targetNameTable[nameIdx])), 1);
                addTileEntry(D.g_nearestTileObj, shapeDataOffset(nameIdx + 0x100), nameIdx + 0x100);
            }
            D.g_planeTable.planes[D.g_targetSlots[slot].planeIndex].nameIndex = nameIdx + 0x100;
            nameIdx = i16(nameIdx + 1);
        }
    }
    D.g_render3DTiles = 0;
}

export function moveDataFar(): void {
    let unused1: number = 0;
    let unused2: number = 0;
    setCommWorldbufPtr();
    D.flagFarToNear = 0;
    moveStuff();
    moveNearFar(D.g_replayLog.events, 1536);
}

export function moveStuff(): void {
    moveNearFar(D.g_landTargetId, 1);
    moveNearFar(D.g_waterTargetId, 1);
    moveNearFar(ADDR.g_planeCount, 2);
    moveNearFar(ADDR.g_targetEntityCount, 2);
    moveNearFar(ADDR.g_planeScanCount, 2);
    moveNearFar(D.g_planeTable, D.g_planeCount * (16));
    moveNearFar(ADDR.g_groundUnitCount, 2);
    moveNearFar(D.g_simObjects, D.g_groundUnitCount * (36));
    moveNearFar(D.g_shapeTargetCategory, 100);
    moveNearFar(D.g_tileKillTally, 100);
    moveNearFar(D.g_stringPool, 750);
    moveNearFar(D.g_mapCellFlags, 256);
    moveNearFar(ADDR.g_unusedSavedWord, 2);
    moveNearFar(ADDR.g_padlockAircraft, 2);
    moveNearFar(D.waypoints, 16);
    moveNearFar(D.g_targetSlots, 36);
}

/** moveNearFar: copy between the data segment and the COMM world buffer (direction g_flagFarToNear). */
let farCursor = new Uint8Array(comm.mem.buf, COMM_WORLDBUF_OFFSET);
export function moveNearFar(nearPtr: any = 0, count: number = 0): void {
    count = i16(count);
    const [nb, no] = ptrBytes(nearPtr);
    if (D.flagFarToNear !== 0) nb.set(farCursor.subarray(0, count), no);
    else farCursor.set(nb.subarray(no, no + count));
    farCursor = farCursor.subarray(count);
}

export function setCommWorldbufPtr(): number {
    farCursor = new Uint8Array(comm.mem.buf, COMM_WORLDBUF_OFFSET);
    return 0;
}
