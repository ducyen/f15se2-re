/* Translated from egflight.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { cosine, fixedMulQ14, sine } from './eg3dmath';
import { loadColorPalette, render3DView, waitFrameSync } from './eg3dview';
import { drawWeaponAmmo, drawWeaponSelectMarker, finalizeMission } from './egframe';
import { exitTimeAccel, makeSound, updateEngineSound } from './egkeys';
import { clampRange, clampValue, computeBearing, cosMul, randomRange, rangeApprox, signOf, sinMul } from './egmath';
import { openBlitClosePic } from './egpic';
import { audio_engineDroneOff, audio_setEnginePitch, initJoystickCalibration, readCalibratedJoystick } from './egstubs';
import { fillPanelBox, fillRectBoth, hudMessage, redrawTacMap, setDrawColor } from './egtacmap';
import { blitSprite } from './egui';
import { X, _bios_keybrd, abs, buildRotationMatrixFar, clipAndRasterizeEdge, drawClipLineGlobal, flushSpanDirtyRect, gfx_copyRect, gfx_flipPage, gfx_getDisplayPage, gfx_getModecode, gfx_nop23, gfx_setColor, gfx_waitRetrace, itoa, kbhit, memcpy, multiplyMatrix3x3Far, resetScanlineSpans, strcat, strcpy } from './egext';
import { host } from './host';
void D; void ADDR; void mem; void comm; void at;

export function stepFlightModel(): void {
    let p: number = 0;
    let a: number = 0;
    let q: number = 0;
    let prevAlt: number = 0;
    let aa: number = 0;
    let r: number = 0;
    let ab: number = 0;
    let tgtIdx: number = 0;
    let bearing: number = 0;
    let yaw: number = 0;
    let yawAngle: number = 0;
    let tmpVal: number = 0;
    let ad: number = 0;
    let u: number = 0;
    let targetVel: number = 0;
    let turbulence: number = 0;
    let horizVel: number = 0;
    let pitchAngle: number = 0;
    let rollAngle: number = 0;
    let w: number = 0;
    let headingErr: number = 0;
    let dx: number = 0;
    let i: number = 0;
    let y: number = 0;
    let dy: number = 0;
    let speedCalc: number = 0;
    let k: number = 0;
    let idx: number = 0;
    let m: number = 0;
    let knotsScale: number = 0;
    let nsSign: number = 0;
    if (D.g_initPhase === 0) {
        D.g_ourPitch = D.g_ourRoll = D.g_viewZ = D.g_altitude = D.g_velocity = D.g_setThrust = D.g_thrust = 0;
        if (comm.gameData.difficulty === 0) {
            D.g_ourHead = ((D.g_viewY_ - D.waypoints[1].mapY) < 0x8000 ? 0 : 0x8000);
        } else {
            D.g_ourHead = (comm.gameData.theater === 6 ? 0 : (comm.gameData.theater & 1 ? 0 : 0x8000));
        }
        if (D.g_planeTable.planes[D.g_targetSlots[0].viewIndex].flags & 0x200) {
            poke_u8(ptrAdd(ADDR.g_ourHead, 1), 0, peek_u8(ptrAdd(ADDR.g_ourHead, 1), 0) + 4);
        }
        rebuildOrientation();
        UpdateThrottleState();
        D.g_initPhase = 1;
    }
    D.keyScancode = 0;
    if (kbhit()) {
        D.keyScancode = _bios_keybrd(0);
        if (D.g_autopilotEngaged === 1) {
            D.g_directorMode = D.g_autopilotEngaged = D.g_viewMode = 0;
        }
    }
    while (kbhit()) {
        _bios_keybrd(0);
    }
    const postKeyBCheck = () => {
        if (((!((u8(D.g_playerPlaneFlags)) & 8)) && (D.g_groundAltitude !== 0)) && (D.g_setThrust === 100)) {
            D.g_velocity = 1350;
            makeSound(28, 2);
        }
    };
    switch (D.keyScancode) {
    case 3117:
        D.g_setThrust = clampRange(D.g_setThrust - 10, 0, 100);
        UpdateThrottleState();
        break;
    case 3389:
        D.g_setThrust = clampRange(D.g_setThrust + ((D.g_setThrust < 10 ? 5 : 10)), 0, 100);
        UpdateThrottleState();
        D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) & 0xf7) & 0xff);
        break;
    case 7777:
        D.g_setThrust = 0x90;
        UpdateThrottleState();
        D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) & 0xf7) & 0xff);
        break;
    case 3371:
        D.g_setThrust = 100;
        UpdateThrottleState();
        D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) & 0xf7) & 0xff);
        postKeyBCheck();
        break;
    case 3167:
        D.g_setThrust = 0;
        makeSound(16, 0);
        UpdateThrottleState();
        break;
    case 12386:
        D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) ^ 8) & 0xff);
        postKeyBCheck();
        break;
    case 9216:
        if (D.g_joyCalibTimer === 0) {
            initJoystickCalibration();
            D.g_joyCalibTimer = 40;
        }
        break;
    case 4096:
        finalizeMission(1);
        D.exitCode = 0;
        break;
    case 12288:
        if (D.g_hudVisible !== 0) {
            gfx_copyRect(peek_i16(D.g_pageFront, 0), 0, 97, peek_i16(D.g_pageOffscreen, 0), 0, 97, 320, 103);
        }
        setDrawColor(0);
        fillRectBoth(0, 0, 319, 199);
        blitSprite(0, 0, 113, 55, 12, 7, 0);
        waitForKeyPress();
        if (D.g_hudVisible !== 0) {
            gfx_copyRect(peek_i16(D.g_pageOffscreen, 0), 0, 97, peek_i16(D.g_pageFront, 0), 0, 97, 320, 103);
            gfx_copyRect(peek_i16(D.g_pageOffscreen, 0), 0, 97, peek_i16(D.g_pageBack, 0), 0, 97, 320, 103);
            UpdateThrottleState();
        }
        break;
    case 0x1900:
        waitForKeyPress();
        break;
    }
    if (D.g_joyCalibTimer !== 0) {
        --D.g_joyCalibTimer;
    }
    if ((D.g_setThrust !== 0) && (D.g_thrust === 0)) {
        makeSound(14, 2);
    }
    if (D.g_inputDisabled !== 0) {
        D.joyAxes[0] = 0;
        D.joyAxes[1] = 0;
    } else {
        if (comm.commData.setupUseJoy !== 0) {
            readCalibratedJoystick();
        } else {
            D.joyAxes[0] = (u8(idiv(((D.g_joyRawX) - 0x80) * (D.g_kbdSensitivity + 1), 3))) - 0x80;
            D.joyAxes[1] = (u8(idiv(((D.g_joyRawY) - 0x80) * (D.g_kbdSensitivity + 1), 3))) - 0x80;
        }
    }
    D.g_rollInput = ((D.joyAxes[0]) >> 4) - 8;
    if (D.g_rollInput < 0) {
        ++D.g_rollInput;
    }
    D.g_pitchInput = ((D.joyAxes[1]) >> 4) - 8;
    if (D.g_pitchInput < 0) {
        ++D.g_pitchInput;
    }
    D.g_rollInput = (-((abs(D.g_rollInput) + 2) * D.g_rollInput)) * 2;
    D.g_pitchInput = D.g_pitchInput * 6;
    if (D.g_pitchInput < 0) {
        D.g_pitchInput = idiv(D.g_pitchInput, 2);
    }
    if (((D.g_groundAltitude === D.g_viewZ) && (D.g_pitchInput < 0)) && (D.g_ourPitch <= 0)) {
        D.g_pitchInput = 0;
    }
    if (((D.g_knots > 350) && (!((u8(D.g_playerPlaneFlags)) & 1))) && (D.g_gearDownArmed !== 0)) {
        D.g_gearDownArmed = 0;
        D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) | 1) & 0xff);
        hudMessage("Landing gear raised");
        makeSound(32, 2);
    }
    if (((D.g_groundAltitude === D.g_viewZ) && (D.g_setThrust === 0)) && (!((u8(D.g_playerPlaneFlags)) & 8))) {
        D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) | 8) & 0xff);
        hudMessage("Brakes on");
    }
    if ((D.g_rollInput !== 0) || (D.g_pitchInput !== 0)) {
        D.g_autopilotAltitude = 0;
    }
    if (D.g_autopilotAltitude !== 0) {
        headingErr = i16((D.g_autopilotEngaged !== 0 ? ((D.g_missionTick & 0xf) << 8) - 0x800 : 0));
        headingErr = i16(clampValue((headingErr - D.g_ourHead) + D.g_waypointBearing, -5120, 0x1400) * 2);
        D.g_rollInput = -clampRange((headingErr - D.g_ourRoll) >> 6, -24, 24);
        tmpVal = i16(clampValue(((D.g_autopilotAltitude - D.g_viewZ) << 4) - D.g_rollPitchTrim, -5120, 0xc00));
        D.g_pitchInput = clampRange((tmpVal - D.g_ourPitch) >> 7, -8, 8);
        if (D.waypointIndex === 3) {
            nsSign = i16(D.g_northSouthSign);
            tgtIdx = i16(D.g_targetSlots[1].viewIndex);
            dx = i16(D.g_planeTable.planes[tgtIdx].mapX - D.g_viewX_);
            dy = i16(D.g_planeTable.planes[tgtIdx].mapY - D.g_viewY_);
            if (!(D.g_planeTable.planes[tgtIdx].flags & 0x200)) {
                nsSign = i16(-signOf(dy));
            }
            dy = i16(dy + (((D.g_planeTable.planes[tgtIdx].flags & 0x200 ? 30 : 0x40)) * nsSign));
            headingErr = i16(abs(D.g_ourHead));
            if (nsSign === (-1)) {
                dx = i16(-dx);
                dy = i16(-dy);
                headingErr = i16(abs(D.g_ourHead - 0x8000));
            }
            tmpVal = i16(clampRange(((abs(dx) + abs(dy)) * 2) + (idiv(headingErr, 32)), 50, 0x1000));
            if (tmpVal < 0x1000) {
                exitTimeAccel();
            }
            if (D.g_planeTable.planes[tgtIdx].flags & 0x200) {
                tmpVal = i16(tmpVal + 100);
            }
            if ((D.g_inLandingCorridor !== 0) && (abs(headingErr) < 0x200)) {
                tmpVal = i16(-20);
            }
            dy = i16(D.g_planeTable.planes[tgtIdx].mapY + (((D.g_planeTable.planes[tgtIdx].flags & 0x200 ? 28 : 56)) * nsSign));
            dy = i16(dy + (clampRange((abs(dx) * 4) + (idiv(headingErr, 16)), 0, 0xc00) * nsSign));
            D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) & 0xf7) & 0xff);
            if (headingErr > 0x4000) {
                dx = i16(D.g_planeTable.planes[tgtIdx].mapX);
                tmpVal = i16(0x1000);
            } else {
                dx = i16(D.g_planeTable.planes[tgtIdx].mapX + ((nsSign * dx) * 2));
                if ((D.g_setThrust * 80) < D.g_knots) {
                    D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) | 8) & 0xff);
                }
            }
            bearing = i16(computeBearing(dx - D.g_viewX_, D.g_viewY_ - dy));
            knotsScale = i16(idiv(D.g_knots, 16));
            headingErr = i16(clampValue(bearing - D.g_ourHead, (-knotsScale) << 8, knotsScale << 8) * 2);
            if (D.g_inLandingCorridor !== 0) {
                headingErr = i16(0);
            }
            D.g_rollInput = -clampRange((headingErr - D.g_ourRoll) >> 6, -32, 32);
            D.g_setThrust = clampRange((idiv(abs(headingErr), 256)) + (idiv(tmpVal, 64)), 35, 80);
            UpdateThrottleState();
            tmpVal = i16(clampValue(((tmpVal - D.g_viewZ) >> 3) + (D.g_rollPitchTrim >> 7), -24, 24));
            D.g_pitchInput = clampRange(tmpVal - (D.g_ourPitch >> 7), -16, 16);
            if (D.g_knots < 350) {
                D.g_playerPlaneFlags = (D.g_playerPlaneFlags & ~0xff) | ((u8(D.g_playerPlaneFlags) & 0xfe) & 0xff);
            }
            if (D.g_groundAltitude === D.g_viewZ) {
                D.g_setThrust = 0;
                D.g_rollInput = 0;
                D.g_playerPlaneFlags = D.g_playerPlaneFlags | 8;
                D.g_pitchInput = 0;
            }
        }
    }
    if (comm.gameData.unk4 !== 0) {
        turbulence = i16(((D.g_knots) * (1000 - D.g_viewZ)) >> 15);
    } else {
        turbulence = i16(0);
    }
    if (!(D.g_playerPlaneFlags & 1)) {
        turbulence = i16(turbulence + clampRange((D.g_knots - 200) >> 5, 0, 32));
    }
    if ((turbulence > 0) && ((u16(D.g_groundAltitude)) < (u16(D.g_viewZ)))) {
        D.g_rollInput = D.g_rollInput + (randomRange(turbulence) - (turbulence >> 1));
        D.g_pitchInput = D.g_pitchInput + ((randomRange(turbulence) - (turbulence >> 1)) >> 1);
    }
    if ((((((D.g_playerPlaneFlags & 1) && (D.g_pitchInput <= 0)) && ((u16(D.g_stallSpeed)) < (u16(D.g_velocity)))) && (comm.gameData.unk4 < 2)) && (abs(D.g_ourRoll) < 0x3000)) && (D.g_gunFiredFlag === 0)) {
        tmpVal = i16(((((D.g_rollPitchTrim - D.g_ourPitch) >> 2) - D.g_viewZ) + 300) >> 2);
        if (tmpVal > 0) {
            D.g_pitchInput = clampRange(tmpVal, 0, 32);
        }
    }
    if (D.g_ejectState !== 0) {
        D.g_rollInput = 0x40;
        D.g_pitchInput = (abs(D.g_ourRoll) > 0x4000 ? 0x10 : -8);
        D.g_crashCamZ = D.g_crashCamZ + clampRange(-((++D.g_ejectState) - 0x20), idiv(0xff00, D.g_frameRateScaling), idiv(0x80, D.g_frameRateScaling));
        if (D.g_crashCamZ < 0) {
            D.g_crashCamZ = 0;
            if ((D.g_missionTick & 7) === 0) {
                finalizeMission(0);
            }
        }
        if ((D.g_viewZ === 0) && (D.g_smokeSourceIdx === (-1))) {
            D.g_smokeSourceIdx = 0;
            D.g_planeTable.planes[0].mapX = D.g_viewX_;
            D.g_planeTable.planes[0].mapY = D.g_viewY_;
            D.g_hitMapX = D.g_viewX_;
            D.g_hitMapY = D.g_viewY_;
            D.g_hitAlt = 0;
            D.g_hitEffectTimer = -8;
            makeSound(2, 2);
            D.g_velocity = D.g_setThrust = 0;
        }
        if (((D.g_ejectState & 0xfffc) === 0x10) && ((D.frameTick & 3) === 1)) {
            D.g_smokeSourceIdx = -1;
            idx = i16((idiv(u16(D.frameTick), 2)) & 7);
            D.g_particles[idx].posX = D.g_viewX_;
            D.g_particles[idx].posY = D.g_viewY_;
            D.g_particles[idx].alt = D.g_viewZ;
            D.g_particles[idx].spin = randomRange(0x20) << 11;
            D.g_smokeParticleSlot = idx;
            D.g_hitMapX = D.g_viewX_;
            D.g_hitMapY = D.g_viewY_;
            D.g_hitAlt = D.g_viewZ;
            D.g_hitEffectTimer = -8;
            makeSound(0, 2);
            D.g_ourPitch = -0x4000;
            D.g_orientationDirty = 1;
        }
    }
    if (D.g_gunHits !== 0) {
        if (D.g_setThrust > (-((D.g_gunHits * 4) - 0x90))) {
            D.g_setThrust = -((D.g_gunHits * 4) - 0x90);
            if (D.g_setThrust < 0) {
                D.g_setThrust = 0;
            }
            UpdateThrottleState();
        }
    }
    D.g_thrust = D.g_thrust + (idiv(idiv(D.g_setThrust - D.g_thrust, 4), D.g_frameRateScaling));
    if (D.g_setThrust > D.g_thrust) {
        ++D.g_thrust;
    }
    if (D.g_setThrust < D.g_thrust) {
        D.g_thrust = D.g_setThrust;
    }
    if (((((u16(D.frameTick)) % (u16(D.g_frameRateScaling << 1))) === 0) && (D.g_setThrust !== 0)) && (D.g_autopilotEngaged === 0)) {
        D.g_fuelRemaining = D.g_fuelRemaining - ((idiv(D.g_setThrust * D.g_setThrust, 750)) + 2);
        drawFuelGauge();
    }
    if (D.g_fuelRemaining <= 0) {
        D.g_thrust = 0;
        D.g_fuelRemaining = 0;
    }
    D.g_gees = D.g_rollGeeTable[(abs(D.g_ourRoll) >> 8) & 0x7f];
    if ((u16(D.g_groundAltitude)) < (u16(D.g_viewZ))) {
        D.g_gees = D.g_gees + (idiv(D.g_pitchInput, 2));
    }
    if (D.g_gees > 0x80) {
        D.g_gees = 0x80;
        D.g_pitchInput = clampRange(0x80 - D.g_rollGeeTable[(abs(D.g_ourRoll) >> 8) & 0x7f], 0, D.g_pitchInput);
    }
    strcpy(D.g_geeStringBuf, itoa(idiv(D.g_gees, 16), D.strBuf, 10));
    strcat(D.g_geeStringBuf, ".");
    strcat(D.g_geeStringBuf, itoa((abs(D.g_gees) & 0xf) >> 1, D.strBuf, 10));
    strcat(D.g_geeStringBuf, "G");
    speedCalc = i16(idiv((D.g_thrust - sinMul(D.g_ourPitch, 80)) * 800, 100));
    D.g_cornerSpeed = 100;
    speedCalc = i16(((((u16(D.g_viewZ)) >> 7) + 0x400) * (speedCalc & speedCalc)) >> 10);
    D.g_cornerSpeed = ((100) * ((D.g_altitude >> 6) + 0x400)) >>> 10;
    speedCalc = i16(idiv((speedCalc) * (-((D.g_fuelRemaining >> 9) - 100)), 90));
    speedCalc = i16(((speedCalc) * (128 - D.g_gees)) >> 7);
    D.g_cornerSpeed = ((isqrt(D.g_gees * 4)) * (D.g_cornerSpeed)) >> 3;
    D.g_cornerSpeed = abs(D.g_cornerSpeed);
    if (!((u8(D.g_playerPlaneFlags)) & 1)) {
        speedCalc = i16(speedCalc - (speedCalc >> 3));
    }
    D.g_stallSpeed = D.g_cornerSpeed * 27;
    targetVel = i16(clampRange(speedCalc, 0, 899) * 27);
    D.g_velocity = D.g_velocity + (idiv(idiv((targetVel) - D.g_velocity, 16), D.g_frameRateScaling));
    D.g_liftForce = idiv((D.g_stallSpeed) * 3072, abs(D.g_velocity) + 1);
    if ((u16(D.g_liftForce)) > 0x2000) {
        D.g_liftForce = 0x2000;
    }
    D.g_rollPitchTrim = cosMul(D.g_ourRoll, D.g_liftForce - 0x300);
    if ((u8(D.g_playerPlaneFlags)) & 8) {
        if (D.g_groundAltitude === D.g_viewZ) {
            D.g_velocity = D.g_velocity - (idiv((-((comm.gameData.unk4 * 8) - 32)) * 27, D.g_frameRateScaling));
            if ((D.g_groundAltitude !== 0) && ((u16(D.g_velocity)) < 0x1b0)) {
                D.g_velocity = 0;
            }
        } else {
            D.g_velocity = D.g_velocity - (idiv((u16(D.g_velocity)) >> 4, D.g_frameRateScaling));
        }
    }
    if ((u16(D.g_velocity)) > 0xafc8) {
        D.g_velocity = 0;
    }
    horizVel = i16(cosMul(D.g_ourPitch, D.g_velocity));
    D.g_knots = idiv(u16(D.g_velocity), 27);
    audio_setEnginePitch(D.g_knots, D.g_thrust);
    yaw = i16(idiv((sinMul(D.g_ourRoll, D.g_gees << 4)) << 7, (i16((u16(D.g_velocity)) >> 9)) + 0x20));
    yaw = i16(cosMul(D.g_ourPitch, yaw));
    if (D.g_groundAltitude === D.g_viewZ) {
        yaw = i16((D.g_rollInput * (-1)) << 6);
        D.g_rollInput = 0;
        if (D.g_knots < D.g_cornerSpeed) {
            D.g_pitchInput = 0;
        }
    }
    if (D.g_autoCrashDive !== 0) {
        D.g_pitchInput = (-0x400) - D.g_ourPitch;
        D.g_setThrust = D.g_velocity = 0;
    }
    rollAngle = i16(idiv((D.g_rollInput) << 7, D.g_frameRateScaling));
    if (rollAngle !== 0) {
        D.g_rollMatrix[4] = D.g_rollMatrix[0] = cosine(rollAngle);
        D.g_rollMatrix[1] = sine(rollAngle);
        D.g_rollMatrix[3] = -D.g_rollMatrix[1];
        applyRotationDelta(D.g_orientMatrix, D.g_rollMatrix);
    }
    pitchAngle = i16(idiv(i16((D.g_pitchInput) << 7), D.g_frameRateScaling));
    if (pitchAngle !== 0) {
        D.g_pitchMatrix[8] = D.g_pitchMatrix[4] = cosine(pitchAngle);
        D.g_pitchMatrix[7] = sine(pitchAngle);
        D.g_pitchMatrix[5] = -D.g_pitchMatrix[7];
        applyRotationDelta(D.g_orientMatrix, D.g_pitchMatrix);
    }
    yawAngle = i16(idiv(yaw, D.g_frameRateScaling));
    if (yawAngle !== 0) {
        D.g_yawMatrix[8] = D.g_yawMatrix[0] = cosine(yawAngle);
        D.g_yawMatrix[2] = sine(yawAngle);
        D.g_yawMatrix[6] = -D.g_yawMatrix[2];
        applyRotationDelta(D.g_yawMatrix, D.g_orientMatrix);
    }
    computeAttitudeAngles();
    if (((u16(D.g_stallSpeed)) > (u16(D.g_velocity))) && ((u16(D.g_groundAltitude)) < (u16(D.g_viewZ)))) {
        D.g_ourPitch = D.g_ourPitch - (((u16(D.g_stallSpeed)) - (u16(D.g_velocity))) >> (((comm.gameData.unk4 === 2) || (D.g_gunHits > 8) ? 1 : 2)));
        D.g_orientationDirty = 1;
        if ((D.g_ourPitch < 0) || ((u16(D.g_viewZ)) < 200)) {
            makeSound(20, 1);
        }
    }
    if (D.g_groundAltitude === D.g_viewZ) {
        if (D.g_ourRoll !== 0) {
            D.g_ourRoll = 0;
            D.g_orientationDirty = 1;
        }
        if ((D.g_ourPitch < 0) || ((D.g_ourPitch > 0) && (D.g_knots < D.g_cornerSpeed))) {
            if (D.g_autoCrashDive === 0) {
                D.g_ourPitch = 0;
            }
            D.g_orientationDirty = 1;
        }
    }
    D.g_autoCrashDive = 0;
    D.g_highGeeFlag[0] = ((abs(D.g_ourPitch) - (idiv(abs(D.g_ourRoll), 2))) > 0x1000 ? 1 : 0);
    if (D.g_orientationDirty) {
        rebuildOrientation();
    }
    prevAlt = i16(D.g_altitude);
    D.g_climbRate = fixedMulQ14(idiv(u16(D.g_velocity), 10), sine(D.g_ourPitch - D.g_rollPitchTrim));
    if (D.g_autoLandingActive === 0) {
        D.g_altitude = D.g_altitude + (idiv(D.g_climbRate, D.g_frameRateScaling));
        D.g_ViewX = D.g_ViewX + (idiv(idiv(fixedMulQ14(horizVel, sine(D.g_ourHead)), 10), D.g_frameRateScaling));
        D.g_ViewY = D.g_ViewY + (idiv(idiv(fixedMulQ14(horizVel, cosine(D.g_ourHead)), 10), D.g_frameRateScaling));
    }
    if (((D.g_altitude) > 0xf230) || ((D.g_altitude) < (u16(D.g_groundAltitude)))) {
        D.g_altitude = D.g_groundAltitude;
    }
    if (D.g_altitude > 0xea60) {
        D.g_altitude = 0xea60;
    }
    if (D.g_altitude < 0x2000) {
        D.g_viewZ = D.g_altitude;
    } else if (D.g_altitude < 0x4000) {
        D.g_viewZ = ((D.g_altitude - 0x2000) >> 1) + 0x2000;
    } else {
        D.g_viewZ = ((D.g_altitude - 0x4000) >> 2) + 0x3000;
    }
    if (D.g_groundAltitude === D.g_viewZ) {
        if ((prevAlt > D.g_groundAltitude) && (D.g_inLandingCorridor !== 0)) {
            makeSound(12, 2);
            if ((((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200 ? 0x100 : 0x80)) < (idiv((-D.g_climbRate) * D.g_missionStatus, 2))) || ((comm.gameData.unk4 !== 0) && (((D.g_playerPlaneFlags & 1) !== 0) || ((abs(D.g_ourRoll)) > ((idiv(0x30, D.g_missionStatus + 1)) << 8))))) {
                makeSound(0, 2);
                waitFrameSync(60);
                finalizeMission(5);
            }
        }
        D.g_climbRate = 0;
    }
    idx = i16(D.frameTick & 0xf);
    D.g_viewSnapshotRing[idx].heading = D.g_ourHead;
    D.g_viewSnapshotRing[idx].pitch = D.g_ourPitch;
    D.g_viewSnapshotRing[idx].roll = D.g_ourRoll;
    D.g_viewSnapshotRing[idx].worldX = D.g_ViewX;
    D.g_viewSnapshotRing[idx].worldY = D.g_ViewY;
    D.g_viewSnapshotRing[idx].alt = D.g_viewZ;
    if (D.g_currentWeaponType === 1) {
        if (D.g_airTargetLock >= 0) {
            idx = i16(clampRange((rangeApprox(D.g_viewX_ - D.g_simObjects[D.g_airTargetLock].posX, D.g_viewY_ - D.g_simObjects[D.g_airTargetLock].posY) * D.g_frameRateScaling) >> 8, 0, 12));
        } else {
            idx = i16(D.g_frameRateScaling - 1);
        }
        idx = i16((D.frameTick - idx) & 0xf);
        headingErr = i16(D.g_ourHead - D.g_viewSnapshotRing[idx].heading);
        tmpVal = i16(D.g_ourPitch - D.g_viewSnapshotRing[idx].pitch);
        D.g_aamSeekerX = cosMul(D.g_ourRoll, (-headingErr) >> 2) + sinMul(D.g_ourRoll, tmpVal >> 2);
        D.g_aamSeekerY = sinMul(D.g_ourRoll, headingErr >> 2) + cosMul(D.g_ourRoll, tmpVal >> 1);
    }
}

export function applyRotationDelta(matA: any = 0, matB: any = 0): void {
    let p: number = 0;
    let a: number = 0;
    ++D.g_rotationCounter;
    if (!((i8(D.g_rotationCounter)) & 7)) {
        D.g_orientationDirty = 1;
    }
    multiplyMatrix3x3Far(matA, matB, D.g_matrixScratch);
    memcpy(D.g_orientMatrix, D.g_matrixScratch, 18);
}

export function computeAttitudeAngles(): void {
    let cosPitch: number = 0;
    D.g_ourPitch = valueToAngle(-D.g_orientMatrix[5]);
    cosPitch = i16(cosine(D.g_ourPitch));
    if (cosPitch !== 0) {
        if (abs(D.g_orientMatrix[2]) < 0x5a81) {
            D.g_ourHead = valueToAngle(abs(i16(signedRatio16(D.g_orientMatrix[2], cosPitch))));
        } else {
            D.g_ourHead = complementAngle(abs(i16(signedRatio16(D.g_orientMatrix[8], cosPitch))));
        }
        if ((D.g_orientMatrix[2] <= 0) && (D.g_orientMatrix[8] < 0)) {
            poke_i8(ptrAdd(ADDR.g_ourHead, 1), 0, peek_i8(ptrAdd(ADDR.g_ourHead, 1), 0) + 0x80);
        }
        if ((D.g_orientMatrix[2] > 0) && (D.g_orientMatrix[8] < 0)) {
            D.g_ourHead = 0x8000 - D.g_ourHead;
        }
        if ((D.g_orientMatrix[2] < 0) && (D.g_orientMatrix[8] > 0)) {
            D.g_ourHead = -D.g_ourHead;
        }
        if (abs(D.g_orientMatrix[3]) < 0x5a81) {
            D.g_ourRoll = valueToAngle(abs(i16(signedRatio16(D.g_orientMatrix[3], cosPitch))));
        } else {
            D.g_ourRoll = complementAngle(abs(i16(signedRatio16(D.g_orientMatrix[4], cosPitch))));
        }
        if ((D.g_orientMatrix[3] <= 0) && (D.g_orientMatrix[4] < 0)) {
            poke_i8(ptrAdd(ADDR.g_ourRoll, 1), 0, peek_i8(ptrAdd(ADDR.g_ourRoll, 1), 0) + 0x80);
        }
        if ((D.g_orientMatrix[3] > 0) && (D.g_orientMatrix[4] < 0)) {
            D.g_ourRoll = 0x8000 - D.g_ourRoll;
        }
        if ((D.g_orientMatrix[3] < 0) && (D.g_orientMatrix[4] > 0)) {
            D.g_ourRoll = 0x10000 - D.g_ourRoll;
        }
    } else {
        D.g_ourRoll = 0;
        D.g_ourHead = valueToAngle(D.g_orientMatrix[1]);
        if ((D.g_orientMatrix[3] <= 0) && (D.g_orientMatrix[4] < 0)) {
            poke_i8(ptrAdd(ADDR.g_ourHead, 1), 0, peek_i8(ptrAdd(ADDR.g_ourHead, 1), 0) + 0x80);
        }
        if ((D.g_orientMatrix[3] > 0) && (D.g_orientMatrix[4] < 0)) {
            D.g_ourHead = 0x8000 - D.g_ourHead;
        }
        if ((D.g_orientMatrix[3] < 0) && (D.g_orientMatrix[4] > 0)) {
            D.g_ourHead = -D.g_ourHead;
        }
    }
    if ((D.g_ourPitch > 0x38e3) && (D.g_ourPitch < 0x4001)) {
        D.g_orientationDirty = 1;
    }
    if ((D.g_ourPitch < (0xc71d)) && (D.g_ourPitch > (0xbfff))) {
        D.g_orientationDirty = 1;
    }
    if ((D.g_rollWasNonzero !== 0) && (D.g_ourRoll === 0)) {
        D.g_orientationDirty = 1;
    }
}

export function rebuildOrientation(): void {
    buildRotationMatrixFar(D.g_orientMatrix, D.g_ourHead, D.g_ourPitch, D.g_ourRoll);
    D.g_orientationDirty = 0;
    D.g_rotationCounter = 0;
}

export function signedRatio16(numerator: number = 0, denominator: number = 0): number {
    numerator = i16(numerator);
    denominator = i16(denominator);
    let numeratorSign: number = i8(1);
    let denominatorSign: number = i8(1);
    let absNumerator: number = 0;
    let absDenominator: number = 0;
    if (numerator < 0) {
        numeratorSign = i8(-1);
    }
    if (denominator < 0) {
        denominatorSign = i8(-1);
    }
    absNumerator = i32((numerator < 0 ? -numerator : numerator));
    absDenominator = i32((denominator < 0 ? -denominator : denominator));
    return u16(((u16((idiv((u16(absNumerator)) << 16, absDenominator)) >>> 1)) * (u16(numeratorSign))) * (u16(denominatorSign)));
    /* label done */
}

export function valueToAngle(value: number = 0): number {
    value = i16(value);
    let angle: number = 0;
    let magnitude: number = 0;
    let tableIndex: number = 0;
    let tableSpan: number = 0;
    if (value === (0x8000)) {
        return i16(0xc000);
    }
    magnitude = i16(abs(value));
    tableIndex = i16((magnitude >> 9) + 1);
    for (; tableIndex >= 0; tableIndex = i16(tableIndex - 1)) {
        if (D.g_angleLut[tableIndex] <= magnitude) {
            tableSpan = i16(D.g_angleLut[tableIndex + 1] - D.g_angleLut[tableIndex]);
            angle = i16((i16(idiv((magnitude - D.g_angleLut[tableIndex]) * 256, tableSpan))) + (tableIndex * 256));
            break;
        }
    }
    if (value < 0) {
        angle = i16(-angle);
    }
    return i16(angle);
}

export function complementAngle(value: number = 0): number {
    value = i16(value);
    return i16(16384 - valueToAngle(value));
}

export function isqrt(value: number = 0): number {
    value = i16(value);
    let quotient: number = 0;
    let guess: number = 0;
    value = i16(abs(value));
    if (value < 4) {
        return i16(1);
    }
    guess = i16(value >> 2);
    do {
        quotient = i16(idiv(value, guess));
        guess = i16((guess + quotient) >> 1);
    } while (abs(guess - quotient) > 1);
    return i16(guess);
}

export function renderFrame(): void {
    let camDist: number = 0;
    let savedCamDist: number = 0;
    let range: number = 0;
    let camOffset: number = 0;
    let dx: number = 0;
    let dy: number = 0;
    let tmp: number = 0;
    D.g_camEyeX = D.g_viewTargetX = D.g_ViewX;
    D.g_camEyeY = D.g_ViewY;
    D.g_viewTargetY = 0x100000 - D.g_ViewY;
    D.g_camEyeZ = D.g_viewZ + 0x18;
    D.g_viewTargetAlt = D.g_viewZ;
    camDist = i16(D.g_externalCamDist = clampRange(D.g_externalCamDist, 2, 8));
    switch (D.g_viewMode) {
    case 0:
    case 68:
        D.g_viewHeading = D.g_ourHead;
        D.g_viewPitch = D.g_ourPitch;
        D.g_viewRoll = D.g_ourRoll;
        break;
    case 65:
        D.g_viewHeading = D.g_ourHead + 0x8000;
        D.g_viewPitch = -D.g_ourPitch;
        D.g_viewRoll = -D.g_ourRoll;
        break;
    case 67:
        D.g_viewHeading = D.g_ourHead + 0x4000;
        D.g_viewPitch = -D.g_ourRoll;
        D.g_viewRoll = D.g_ourPitch;
        break;
    case 66:
        D.g_viewHeading = D.g_ourHead - 0x4000;
        D.g_viewPitch = D.g_ourRoll;
        D.g_viewRoll = -D.g_ourPitch;
        break;
    case 132:
        tmp = i16(((D.frameTick - (idiv(D.g_frameRateScaling + 1, 2))) - 1) & 0xf);
        D.g_viewHeading = D.g_viewSnapshotRing[tmp].heading;
        D.g_viewPitch = D.g_viewSnapshotRing[tmp].pitch;
        D.g_viewRoll = D.g_viewSnapshotRing[tmp].roll;
        D.g_camEyeX = D.g_viewSnapshotRing[tmp].worldX;
        D.g_camEyeY = D.g_viewSnapshotRing[tmp].worldY;
        D.g_camEyeZ = D.g_viewSnapshotRing[tmp].alt;
        break;
    case 133:
        D.g_viewHeading = D.g_ourHead - 0x4000;
        D.g_viewPitch = 0;
        D.g_viewRoll = 0;
        D.g_camEyeX = sinMul(D.g_ourHead + 0x4000, 0x18 << camDist) + D.g_ViewX;
        D.g_camEyeY = cosMul(D.g_ourHead + 0x4000, 0x18 << camDist) + D.g_ViewY;
        break;
    case 134:
        D.g_viewHeading = 0x8000;
        D.g_viewPitch = 0;
        D.g_viewRoll = 0;
        D.g_camEyeY = (0x18 << camDist) + D.g_ViewY;
        break;
    case 135:
        D.g_viewHeading = D.g_ourHead;
        D.g_viewPitch = 0;
        D.g_viewRoll = 0;
        D.g_camEyeX = sinMul(D.g_ourHead + 0x8000, 0x18 << camDist) + D.g_ViewX;
        D.g_camEyeY = cosMul(D.g_ourHead + 0x8000, 0x18 << camDist) + D.g_ViewY;
        D.g_camEyeZ = (4 << camDist) + D.g_viewZ;
        break;
    case 136:
    case 137:
    case 139:
        if (D.g_viewMode !== 137) {
            if (D.g_currentWeaponType === 1) {
                if (!(D.g_airTargetLock & 0x80)) {
                    D.g_viewTargetObj = D.g_airTargetLock + 0x20;
                }
            } else {
                if (!(D.g_groundTargetLock & 0x80)) {
                    D.g_viewTargetObj = D.g_groundTargetLock + 0x40;
                }
            }
        } else {
            if (D.g_directorMode === 0) {
                D.g_viewTargetObj = D.g_lastMissileSlot;
            }
        }
        savedCamDist = i16(camDist);
        if (!(D.g_viewTargetObj & 0x40)) {
            if (!(D.g_viewTargetObj & 0x20)) {
                if (D.g_projectiles[D.g_viewTargetObj].ttl !== 0) {
                    D.g_viewTargetX = (D.g_projectiles[D.g_viewTargetObj].mapX) << 5;
                    D.g_viewTargetY = (D.g_projectiles[D.g_viewTargetObj].mapY) << 5;
                    D.g_viewTargetAlt = D.g_projectiles[D.g_viewTargetObj].alt;
                } else {
                    D.g_projectiles[D.g_viewTargetObj].worldX = D.g_ourHead;
                    D.g_projectiles[D.g_viewTargetObj].worldY = D.g_ourPitch;
                    if (D.g_directorMode !== 0) {
                        D.g_viewMode = 135;
                    }
                }
                camDist = i16(5);
            } else {
                D.g_viewTargetX = D.g_simObjects[D.g_viewTargetObj & 0x1f].worldX;
                D.g_viewTargetY = D.g_simObjects[D.g_viewTargetObj & 0x1f].worldY;
                D.g_viewTargetAlt = D.g_simObjects[D.g_viewTargetObj & 0x1f].alt;
                camDist = i16(5);
            }
        } else {
            D.g_viewTargetX = (D.g_planeTable.planes[D.g_viewTargetObj & 0x3f].mapX) << 5;
            D.g_viewTargetY = (D.g_planeTable.planes[D.g_viewTargetObj & 0x3f].mapY) << 5;
            D.g_viewTargetAlt = (D.g_planeTable.planes[D.g_viewTargetObj & 0x3f].flags & 0x200 ? 200 : 50);
            camDist = i16(7);
            if ((D.g_autopilotEngaged !== 0) && (D.g_directorEventDeadline === (-1))) {
                camDist = i16(6);
            }
        }
        if (D.g_directorMode === 0) {
            camDist = i16(savedCamDist);
        }
        dx = i16((D.g_viewTargetX >> 5) - D.g_viewX_);
        dy = i16((D.g_viewTargetY >> 5) - D.g_viewY_);
        range = i16(rangeApprox(dx, dy));
        D.g_viewHeading = computeBearing(dx, -dy);
        D.g_viewPitch = -computeBearing((D.g_viewTargetAlt - D.g_viewZ) >> 5, range);
        D.g_viewRoll = 0;
        camOffset = i16(cosMul(D.g_viewPitch, 0x18 << camDist));
        if ((D.g_viewTargetObj & 0x60) || (D.g_directorMode !== 0)) {
            if (D.g_viewMode === 0x88) {
                D.g_camEyeX = sinMul(D.g_viewHeading + 0x8000, camOffset) + D.g_ViewX;
                D.g_camEyeY = cosMul(D.g_viewHeading + 0x8000, camOffset) + D.g_ViewY;
                D.g_camEyeZ = (sinMul(D.g_viewPitch, 0x18 << camDist) + (4 << camDist)) + D.g_viewZ;
                D.g_viewPitch = -D.g_viewPitch;
            } else {
                D.g_camEyeX = sinMul(D.g_viewHeading, camOffset) + D.g_viewTargetX;
                D.g_camEyeY = (cosMul(D.g_viewHeading, camOffset) - D.g_viewTargetY) + 0x100000;
                D.g_camEyeZ = ((4 << camDist) - sinMul(D.g_viewPitch, 0x18 << camDist)) + D.g_viewTargetAlt;
                if (((D.g_viewTargetObj & 0x40) && (D.g_planeTable.planes[D.g_viewTargetObj & 0x3f].flags & 0x200)) && (D.g_camEyeZ < 132)) {
                    D.g_camEyeZ = 132;
                }
                D.g_viewHeading = D.g_viewHeading + 0x8000;
            }
        } else {
            D.g_viewHeading = D.g_projectiles[D.g_viewTargetObj].worldX;
            D.g_viewPitch = D.g_projectiles[D.g_viewTargetObj].worldY - 0x400;
            camOffset = i16(cosMul(D.g_viewPitch, 0x10 << camDist));
            D.g_camEyeX = D.g_viewTargetX - sinMul(D.g_viewHeading, camOffset);
            D.g_camEyeY = 0x100000 - (cosMul(D.g_viewHeading, camOffset) + D.g_viewTargetY);
            D.g_camEyeZ = D.g_viewTargetAlt - sinMul(D.g_viewPitch, 0x10 << camDist);
        }
        break;
    case 140:
        D.g_viewPitch = 0xf400;
        D.g_viewRoll = 0;
        D.g_camEyeX = (D.g_crashCamX) << 5;
        D.g_camEyeY = (0x8000 - (D.g_crashCamY)) << 5;
        D.g_camEyeZ = D.g_crashCamZ;
        break;
    }
    if ((abs(D.g_viewPitch) > 0x4000) || (D.g_viewPitch === 0x8000)) {
        D.g_viewPitch = 0x8000 - D.g_viewPitch;
        D.g_viewHeading = D.g_viewHeading + 0x8000;
        D.g_viewRoll = 0x8000 - D.g_viewRoll;
    }
    if (D.g_viewMode === 0) {
        memcpy(D.g_camRotMatrix, D.g_orientMatrix, 18);
    } else {
        buildRotationMatrixFar(D.g_camRotMatrix, D.g_viewHeading, D.g_viewPitch, D.g_viewRoll);
    }
    D.g_camEyeZ = (D.g_camEyeZ < 0x10 ? 0x10 : D.g_camEyeZ);
    tmp = i16(D.g_hudVisible);
    D.g_hudVisible = (((D.g_viewMode & 0xc0) === 0) ? 1 : 0);
    if (tmp !== D.g_hudVisible) {
        gfx_waitRetrace();
        if (D.g_hudVisible !== 0) {
            gfx_nop23();
            gfx_copyRect(peek_i16(D.g_pageOffscreen, 0), 0, 97, peek_i16(D.g_pageFront, 0), 0, 97, 320, 103);
            gfx_copyRect(peek_i16(D.g_pageOffscreen, 0), 0, 97, peek_i16(D.g_pageBack, 0), 0, 97, 320, 103);
            UpdateThrottleState();
            drawWeaponAmmo();
            drawWeaponSelectMarker(D.missileSpecIndex);
            if (D.g_mapMode === 0) {
                redrawTacMap(D.g_viewX_, D.g_viewY_);
            }
            D.g_groundTargetLock = D.g_airTargetLock = 0xffff;
            fillPanelBox(3, 3);
            D.g_lockedTargetKilled = 0;
        } else {
            gfx_copyRect(peek_i16(D.g_pageFront, 0), 0, 97, peek_i16(D.g_pageOffscreen, 0), 0, 97, 320, 103);
        }
    }
    if (D.g_viewMode !== D.g_lastViewKey) {
        if (((D.g_viewMode === 66) || (D.g_viewMode === 67)) || (D.g_viewMode === 65)) {
            gfx_waitRetrace();
            if (gfx_getModecode() === 3) {
                openBlitClosePic((D.g_viewMode === 66 ? "256Left.Pic" : (D.g_viewMode === 67 ? "256Right.Pic" : "256Rear.Pic")), peek_i16(D.g_pageFront, 0));
            } else {
                openBlitClosePic((D.g_viewMode === 66 ? "Left.Pic" : (D.g_viewMode === 67 ? "Right.Pic" : "Rear.Pic")), peek_i16(D.g_pageFront, 0));
            }
            gfx_copyRect(peek_i16(D.g_pageFront, 0), 0, 97, peek_i16(D.g_pageBack, 0), 0, 97, 320, 103);
            poke_i16(D.g_pageFront, (8) * 2, poke_i16(D.g_pageBack, (8) * 2, 96));
        } else {
            poke_i16(D.g_pageFront, (8) * 2, poke_i16(D.g_pageBack, (8) * 2, (D.g_hudVisible !== 0 ? 96 : 199)));
        }
        D.g_lastViewKey = D.g_viewMode;
    }
    D.g_horizonGroundColor = peek_u8(X.g_world3dData, 47);
    D.g_skyColorIndex = (D.g_skyColorIndex & ~0xff) | ((3) & 0xff);
    if ((D.g_detailLevel === 0) && (comm.commData.gfxModeNum !== 0)) {
        D.g_horizonGroundColor = 3;
        D.g_skyColorIndex = (D.g_skyColorIndex & ~0xff) | ((0xb) & 0xff);
    }
    loadColorPalette(D.g_nightMode);
    D.g_posVisibleFlag = (D.g_posVisibleFlag & ~0xff) | ((0) & 0xff);
    render3DView(-D.g_viewHeading, D.g_viewPitch, D.g_viewRoll, D.g_camEyeX, D.g_camEyeY, D.g_camEyeZ, 0, 0, 320, peek_i16(D.g_pageFront, (8) * 2) + 1);
    // the original counts this while rasterizing; our renderer draws after the frame
    D.g_posVisibleFlag = (D.g_posVisibleFlag & ~0xff) | ((D.g_posVisibleFlag + host.insideSolid) & 0xff);
    host.insideSolid = 0;
    // not in the original: the aircraft (not the eye) below the relief height field
    if (host.relief && D.g_viewZ < host.relief.height(D.g_ViewX, D.g_ViewY)) {
        D.g_posVisibleFlag = (D.g_posVisibleFlag & ~0xff) | ((D.g_posVisibleFlag + 1) & 0xff);
    }
    D.g_extraScaleShift = 0;
    D.g_savedPosVisible = D.g_posVisibleFlag;
    if (D.g_viewMode === 0x41) {
        drawVectorShape(D.g_rearViewShape);
        gfx_setColor(0xf);
        D.g_lineX1 = 241;
        D.g_lineY1 = 21;
        D.g_lineX2 = 251;
        D.g_lineY2 = 94;
        drawClipLineGlobal();
        D.g_lineX1 = 83;
        D.g_lineY1 = 21;
        D.g_lineX2 = 73;
        D.g_lineY2 = 94;
        drawClipLineGlobal();
        gfx_nop23();
        tmp = i16(D.g_drawPage);
        D.g_drawPage = gfx_getDisplayPage();
        blitSprite(107, 48, 209, 0, 111, 47, 0);
        blitSprite(65, 95, 125, 54, 195, 2, 0);
        D.g_drawPage = tmp;
    }
    gfx_flipPage();
    D.g_hudBottomY = (((D.g_activePanelMode === 0x13) || (D.g_mapMode === 1)) || (D.g_hudVisible === 0) ? 200 : 97);
}

export function UpdateThrottleState(): void {
    if (D.g_hudVisible !== 0) {
        setDrawColor(0);
        fillRectBoth(212, 127, 222, 175);
        setDrawColor(0xc);
        fillRectBoth(212, -((idiv(D.g_setThrust, 3)) - 175), 222, 175);
        if (100 < D.g_setThrust) {
            setDrawColor(0xe);
            fillRectBoth(212, -((idiv(D.g_setThrust, 3)) - 175), 222, 142);
        }
    }
}

export function drawFuelGauge(): void {
    if (D.g_hudVisible === 0) {
        return;
    }
    setDrawColor(0);
    fillRectBoth(5, 109, 10, 152);
    setDrawColor((D.g_fuelRemaining > 2000 ? 2 : 14));
    fillRectBoth(5, -((idiv(D.g_fuelRemaining, 250)) - 152), 10, 152);
}

export function drawVectorShape(shapeData: any = 0): void {
    while ((peek_i16(shapeData, 0)) !== (-1)) {
        gfx_setColor(D.colorLut[peek_i16(((__t: any) => (shapeData = ptrAdd(__t, +2), __t))(shapeData), 0)]);
        resetScanlineSpans();
        shapeData = ptrAdd(shapeData, ((2) * 2));
        while ((peek_i16(shapeData, 0)) !== (-1)) {
            D.g_lineX1 = peek_i16(shapeData, (-2) * 2);
            D.g_lineY1 = peek_i16(shapeData, (-1) * 2);
            D.g_lineX2 = peek_i16(((__t: any) => (shapeData = ptrAdd(__t, +2), __t))(shapeData), 0);
            D.g_lineY2 = peek_i16(((__t: any) => (shapeData = ptrAdd(__t, +2), __t))(shapeData), 0);
            clipAndRasterizeEdge();
        }
        flushSpanDirtyRect();
        shapeData = ptrAdd(shapeData, +2);
    }
}

/**
 * waitForKeyPress: the original spins on kbhit() until a key other than P.
 * In the browser the host pauses the simulation instead (host.waitingForKey)
 * and resumes it on the next such key.
 */
export function waitForKeyPress(): void {
    audio_engineDroneOff();
    host.waitingForKey = true;
    updateEngineSound();
}
