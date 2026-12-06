/* Translated from egkeys.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { fireMissile } from './egcombat';
import { countermeasures, drawWeaponSelectMarker, finalizeMission, initWeaponLoadout } from './egframe';
import { clampRange, randomRange, readAxisInput } from './egmath';
import { audio_engineDroneOff, audio_engineDroneOn, audio_playSample, audio_playSound } from './egstubs';
import { setupDac } from './egsys';
import { hudMessage, switchIndicatorColor, zoomIn, zoomOut } from './egtacmap';
import { abs, gfx_getModecode, int86, itoa, strcat, strcpy } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function keyDispatch(scanCode: number = 0): void {
    scanCode = u16(scanCode);
    let memStr = new Int8Array(14);
    D.g_axisInputAccum[0] = D.g_axisInputAccum[1] = 0;
    end_dispatch: {
    if (scanCode === 0) {
        break end_dispatch;
    }
    switch (scanCode) {
    case 5376:
        disableTextBlink();
        break;
    case 4978:
        ++D.g_radarScopeRange;
        if (D.g_radarScopeRange > 2) {
            D.g_radarScopeRange = 0;
        }
        switch (D.g_radarScopeRange) {
        case 0:
            strcpy(D.strBuf, "Long");
            break;
        case 1:
            strcpy(D.strBuf, "Medium");
            break;
        case 2:
            strcpy(D.strBuf, "Short");
            break;
        }
        strcat(D.strBuf, " range radar");
        hudMessage(D.strBuf);
        break;
    case 11386:
        zoomIn();
        break;
    case 11640:
        zoomOut();
        break;
    case 8550:
        countermeasures(1);
        break;
    case 11875:
        countermeasures(2);
        break;
    case 9836:
        if (D.g_viewZ !== D.g_groundAltitude) {
            D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((i8(D.g_playerPlaneFlags) ^ 1) & 0xff);
            D.g_gearDownArmed = 0;
            makeSound(32, 2);
        }
        if (!((i8(D.g_playerPlaneFlags)) & 1)) {
            exitTimeAccel();
        }
        break;
    case 8192:
        --D.g_detailLevel;
        if (D.g_detailLevel < 0) {
            D.g_detailLevel = (gfx_getModecode() === 3 ? 3 : 2);
        }
        strcpy(D.strBuf, "Detail Level ");
        strcat(D.strBuf, itoa(D.g_detailLevel, D.g_itoaScratch, 10));
        hudMessage(D.strBuf);
        setupLodDistances();
        break;
    case 9472:
        ++D.g_kbdSensitivity;
        if (D.g_kbdSensitivity > 2) {
            D.g_kbdSensitivity = 0;
        }
        strcpy(D.strBuf, "Kybd Sensitivity");
        strcat(D.strBuf, itoa(D.g_kbdSensitivity + 1, D.g_itoaScratch, 10));
        hudMessage(D.strBuf);
        break;
    case 12800:
        strcpy(D.strBuf, "Memory Available:");
        strcat(D.strBuf, itoa(D.allocSize, memStr, 10));
        hudMessage(D.strBuf);
        break;
    case 8448:
        strcpy(D.strBuf, "Jiffies/Frame ");
        strcat(D.strBuf, itoa(D.g_jiffiesPerFrame, D.g_itoaScratch, 10));
        hudMessage(D.strBuf);
        break;
    case 7680:
        if (D.g_timeAccelMode === 1) {
            D.g_timeAccelMode = 2;
            D.g_frameRateScaling = idiv(D.g_frameRateScaling, 2);
            recalcTimeScale();
        } else {
            exitTimeAccel();
        }
        break;
    case 12032:
        D.g_axisInputAccum[2] = (++D.g_axisInputAccum[2]) & 3;
        strcpy(D.strBuf, "Sounds ");
        strcat(D.strBuf, itoa(3 - D.g_axisInputAccum[2], D.g_itoaScratch, 10));
        hudMessage(D.strBuf);
        updateEngineSound();
        break;
    case 12544:
        D.g_nightMode = (D.g_nightMode & ~0xff) | ((i8(D.g_nightMode) ^ 1) & 0xff);
        if (D.g_dacSupported !== 0) {
            setupDac();
        }
        break;
    case 5120:
        D.g_playerPlaneFlags = D.g_playerPlaneFlags ^ 0x1000;
        if (D.g_playerPlaneFlags & 0x1000) {
            comm.commData.gfxModeChar = (comm.commData.gfxModeChar & ~0xff) | ((i8(comm.commData.gfxModeChar) | 1) & 0xff);
        }
        break;
    case 8051:
        D.missileSpecIndex = 0;
        if (D.g_currentWeaponType !== 1) {
            D.g_lockedTargetKilled = 0;
        }
        D.g_currentWeaponType = 1;
        selectMissile();
        break;
    case 12909:
        D.missileSpecIndex = 1;
        D.g_currentWeaponType = 1;
        if (D.g_currentWeaponType !== 1) {
            D.g_lockedTargetKilled = 0;
        }
        selectMissile();
        break;
    case 8807:
        D.missileSpecIndex = 2;
        if (D.g_currentWeaponType !== 2) {
            D.g_lockedTargetKilled = 0;
        }
        D.g_currentWeaponType = 2;
        selectMissile();
        break;
    case 8292:
        ++D.g_directorMode;
        if (D.g_directorMode > 2) {
            D.g_directorMode = 0;
        }
        strcpy(D.strBuf, "Director ");
        if (D.g_directorMode !== 0) {
            strcat(D.strBuf, itoa(D.g_directorMode, D.g_itoaScratch, 10));
        } else {
            strcat(D.strBuf, "off");
        }
        hudMessage(D.strBuf);
        break;
    case 4471:
        ++D.waypointIndex;
        if (D.waypointIndex > 3) {
            D.waypointIndex = 1;
        }
        switch (D.waypointIndex) {
        case 1:
            hudMessage("Waypoint: Primary Target");
            break;
        case 2:
            hudMessage("Waypoint: Secondary Target");
            break;
        case 3:
            hudMessage("Waypoint: Friendly Airbase");
            D.g_targetSlots[1].viewIndex = D.g_closestThreatIndex;
            break;
        }
        break;
    case 6512:
        if (D.g_autopilotAltitude !== 0) {
            D.g_autopilotAltitude = 0;
            hudMessage("Autopilot off");
        } else {
            D.g_autopilotAltitude = (D.g_viewZ < 1000 ? 1000 : D.g_viewZ);
            hudMessage("Autopilot on");
        }
        break;
    case 5236:
        D.g_groundTargetLock = (D.g_groundTargetLock & ~0xff) | ((i8(D.g_groundTargetLock) | 0x80) & 0xff);
        break;
    case 3592:
        D.g_axisInputAccum[0] = 1;
        break;
    case 7181:
        D.g_axisInputAccum[1] = 1;
        break;
    case 14624:
        D.g_viewMode = 0;
        break;
    case 15104:
        D.g_viewMode = 68;
        break;
    case 15360:
        D.g_viewMode = 66;
        break;
    case 15616:
        D.g_viewMode = 67;
        break;
    case 15872:
        D.g_viewMode = 65;
        break;
    case 16128:
        D.g_viewMode = 135;
        break;
    case 16384:
        D.g_viewMode = 132;
        break;
    case 16640:
        D.g_viewMode = 133;
        break;
    case 16896:
        D.g_viewMode = 137;
        break;
    case 17152:
        D.g_viewMode = 136;
        break;
    case 17408:
        D.g_viewMode = 139;
        break;
    case 283:
        if (D.g_ejectState === 0) {
            makeSound(2, 2);
            makeSound(34, 2);
            if ((((abs(D.g_ourRoll) >> 5) + (abs(D.g_ourPitch) >> 5)) + D.g_knots) > (randomRange(500) + 500)) {
                finalizeMission(6);
            } else {
                comm.commData.setupDone = 2;
            }
            D.g_ejectState = 1;
            D.g_crashCamX = D.g_viewX_;
            D.g_crashCamY = D.g_viewY_;
            D.g_crashCamZ = D.g_viewZ + 8;
        }
        break;
    }
    if (D.g_playerPlaneFlags & 0x1000) {
        switch (scanCode) {
        case 0x1300:
            initWeaponLoadout();
            break;
        case 0x1f00:
            D.g_ViewY = D.g_ViewY + (0x20000 >> D.g_mapZoomLevel);
            break;
        case 0x2d00:
            D.g_ViewY = D.g_ViewY - (0x20000 >> D.g_mapZoomLevel);
            break;
        case 0x2c00:
            D.g_ViewX = D.g_ViewX - (0x20000 >> D.g_mapZoomLevel);
            break;
        case 0x2e00:
            D.g_ViewX = D.g_ViewX + (0x20000 >> D.g_mapZoomLevel);
            break;
        }
    }
    if (D.g_ejectState !== 0) {
        D.g_viewMode = 140;
    }
    }
    if (D.g_fireCooldown > 0) {
        --D.g_fireCooldown;
    }
    if ((readAxisInput(1) !== 0) && (D.g_fireCooldown === 0)) {
        fireMissile();
        D.g_fireCooldown = 4;
    }
    switchIndicatorColor(3, ((i8(D.g_playerPlaneFlags)) & 1 ? 4 : ((D.g_knots < 250) || ((i8(D.frameTick)) & 1) ? 2 : 10)));
    switchIndicatorColor(2, ((i8(D.g_playerPlaneFlags)) & 8 ? 14 : ((i8(D.gfxModeUnset)) !== 0 ? 3 : 2)));
}

export function selectMissile(): void {
    strcpy(D.strBuf, D.missiles[D.missleSpec[D.missileSpecIndex].weaponIdx].longName);
    strcat(D.strBuf, (D.missleSpec[D.missileSpecIndex].ammo === 0 ? " not available" : " armed"));
    drawWeaponSelectMarker(D.missileSpecIndex);
    hudMessage(D.strBuf);
}

export function makeSound(soundId: number = 0, priority: number = 0): void {
    soundId = i16(soundId);
    priority = i16(priority);
    if (priority >= D.g_axisInputAccum[2]) {
        if ((D.g_ejectState === 0) || (priority > 1)) {
            audio_playSound(soundId);
        }
    }
    updateEngineSound();
}

export function playVoiceCue(weaponIdx: number = 0): void {
    weaponIdx = i16(weaponIdx);
    if (((D.g_axisInputAccum[2] < 2) && (D.g_ejectState === 0)) && ((u16(D.voiceCueThresholds[weaponIdx])) < (u16(D.f15DgtlResult)))) {
        audio_playSample(weaponIdx);
    }
}

export function updateEngineSound(): void {
    if ((D.g_axisInputAccum[2] !== 0) || (D.g_ejectState !== 0)) {
        audio_engineDroneOff();
    } else {
        audio_engineDroneOn();
    }
}

export function recalcTimeScale(): void {
    if (D.g_frameRateScaling > 15) {
        D.g_frameSyncWait = clampRange((-((idiv(120, D.g_frameRateScaling)) - 9)) >> 1, 1, 4);
    } else {
        D.g_frameSyncWait = 0;
    }
    D.g_frameRateScaling = clampRange(D.g_frameRateScaling, 4 - D.g_timeAccelMode, 15);
    D.g_bulletTrackCount = clampRange(D.g_frameRateScaling << 1, 3, 16);
    D.g_threatTimerInit = 250 * D.g_frameRateScaling;
    D.g_threatDisplayTtl = 200 * D.g_frameRateScaling;
}

export function setupLodDistances(): void {
    let lod: number = 0;
    for (lod = i16(0); lod < 6; lod = i16(lod + 1)) {
        poke_i16(ptrAdd(D.colorLut, 0x10), (lod) * 2, 0x20 << ((i8(lod)) + (i8((D.g_detailLevel > 2 ? 2 : D.g_detailLevel)))));
    }
    D.g_lodDistNear = D.g_lodDistScale + D.g_lodDistBase;
    D.g_lodDistFar = clampRange(D.g_lodDistScale << 1, 0x1000, 9999);
    poke_i16(ptrAdd(D.colorLut, 0x20), 0, (((D.g_detailLevel > 2 ? 2 : D.g_detailLevel)) * 0xd05) + 0xd05);
}

export function exitTimeAccel(): void {
    if (D.g_timeAccelMode === 2) {
        D.g_timeAccelMode = 1;
        D.g_frameRateScaling = D.g_frameRateScaling << 1;
        recalcTimeScale();
    }
}

export function disableTextBlink(): void {
}
