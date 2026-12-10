/* Translated from vgview.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Waypoint } from './vgdata.generated';
import { comm } from './comm';
import { MK_FP, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { render3DView, waitFrameSync } from './vg3d';
import { buildRotationMatrix, clampRange, clampRange2, drawPanelButton, playSound, restoreDriverMode, setGameSpeed, setLodDistances, setWaypoint, sub_c987, sub_c9d6, sub_caee, sub_cb07, sub_cb62, sub_cb72, sub_d7bb } from './vgdraw';
import { applyRotationDelta, isqrt, matrixToAngles, rebuildOrientation } from './vgflight';
import { animatePalette, updateCountermeasureLights, updateGlideSlope } from './vglights';
import { addTileEntry, findNearestTileObject } from './vgload';
import { drawMfdFrames } from './vgmain';
import { blitSprite, clearMfdSide, copyToPages, drawMap, drawMissionPage, drawNavPage, drawRoute, drawStoresPage, drawViewDirection, fillMfdRect, mapPointOnScreen, restoreMapArea, setIndicator, setLeftMfdMode, setMfdColor, setRightMfdMode, showMessage, updateDamageMfd, zoomMapIn, zoomMapOut } from './vgmfd';
import { fireWeapon, targetDestroyed, updateMissiles } from './vgmissl';
import { endFlight, initFlightState, initWeaponBays, logEvent } from './vgmissn';
import { drawPanelCounter3, drawPanelCounter4, pauseUntilKey, redrawPanel, releaseCountermeasure } from './vgpanel';
import { launchAircraft, updateAircraft, updateRadars, updateSignature } from './vgradar';
import { updateDecoys, updateFallingObject, updateGunRounds, updateParticles } from './vgtick';
import { nameTargetObjects } from './vgworld';
import { _bios_keybrd, abs, drawPolygonOutline, drv_188, drv_1ec, drv_255, drv_273, drv_278, drv_2dc, drv_2e1, drv_313, fixedMulQ14, itoa, kbhit, memcpy, openBlitClosePic, strcat, strcpy, sub_01b7, sub_1088_00a3, sub_1088_00bd, sub_1088_00d7, sub_1088_00ee, sub_1088_0107, sub_109d_006c, sub_109d_007c, sub_10a8_0008, sub_10a8_0c87, sub_10a8_0ca8, sub_82e9, waitKey } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function renderMainView(): void {
    let ie: number = 0;
    let dz: number = 0;
    let page: number = 0;
    let padg: number = 0;
    let dx: number = 0;
    let saved294bh: number = 0;
    let hd: number = 0;
    let dist: number = 0;
    let savedShift: number = 0;
    let shiftb: number = 0;
    let heightg: number = 0;
    heightg = i16(0x5b);
    D.camX = D.focusX = D.startX;
    D.camZ = D.startZ;
    D.focusZ = 0x100000 - D.startZ;
    D.camAlt = D.ourAlt + 0x18;
    D.focusAlt = D.ourAlt;
    shiftb = i16(D.word_3d70 = clampRange(D.word_3d70, 2, 8));
    switch (D.keyFlags) {
    case 0:
    case 0x44:
        D.camHead = D.ourHead;
        D.camPitchV = D.ourPitch;
        D.camRollV = D.ourRoll;
        break;
    case 0x41:
        D.camHead = D.ourHead + 0x8000;
        D.camPitchV = -D.ourPitch;
        D.camRollV = -D.ourRoll;
        break;
    case 0x43:
        D.camHead = D.ourHead + 0x4000;
        D.camPitchV = -D.ourRoll;
        D.camRollV = D.ourPitch;
        break;
    case 0x42:
        D.camHead = D.ourHead - 0x4000;
        D.camPitchV = D.ourRoll;
        D.camRollV = -D.ourPitch;
        break;
    case 0x84:
        ie = i16((D.frameCounter - D.word_3660) & 0xf);
        D.camHead = D.planeHistory[ie].head;
        D.camPitchV = D.planeHistory[ie].pitch;
        D.camRollV = D.planeHistory[ie].roll;
        D.camX = D.planeHistory[ie].x;
        D.camZ = D.planeHistory[ie].z;
        D.camAlt = D.planeHistory[ie].alt;
        break;
    case 0x85:
        D.camHead = D.ourHead - 0x4000;
        D.camRollV = D.camPitchV = 0;
        D.camX = D.startX + sub_caee(D.ourHead + 0x4000, 0x18 << shiftb);
        D.camZ = D.startZ + sub_cb07(D.ourHead + 0x4000, 0x18 << shiftb);
        break;
    case 0x86:
        D.camHead = 0x8000;
        D.camRollV = D.camPitchV = 0;
        D.camZ = D.startZ + (0x18 << shiftb);
        break;
    case 0x87:
        D.camHead = D.ourHead;
        D.camRollV = D.camPitchV = 0;
        D.camX = D.startX + sub_caee(D.ourHead + 0x8000, 0x18 << shiftb);
        D.camZ = D.startZ + sub_cb07(D.ourHead + 0x8000, 0x18 << shiftb);
        D.camAlt = (4 << shiftb) + D.ourAlt;
        break;
    case 0x88:
    case 0x89:
    case 0x8b:
        if (D.keyFlags !== 0x89) {
            if (D.word_e2fe === 1) {
                if (!(D.word_3d64 & 0x80)) {
                    D.viewTarget = D.word_3d64 + 0x80;
                }
            } else if (!(D.word_3d66 & 0x80)) {
                D.viewTarget = D.word_3d66 + 0x100;
            }
        } else {
            D.viewTarget = D.lastMissile;
        }
        savedShift = i16(shiftb);
        if (!(D.viewTarget & 0x100)) {
            if (!(D.viewTarget & 0x80)) {
                if (D.missiles[D.viewTarget].time) {
                    D.focusX = (u16(D.missiles[D.viewTarget].x)) << 5;
                    D.focusZ = (u16(D.missiles[D.viewTarget].z)) << 5;
                    D.focusAlt = D.missiles[D.viewTarget].y;
                } else {
                    D.missiles[D.viewTarget].heading = D.ourHead;
                    D.missiles[D.viewTarget].pitch = D.ourPitch;
                }
                shiftb = i16(3);
            } else {
                D.focusX = D.aircraft[D.viewTarget & 0x7f].lx;
                D.focusZ = D.aircraft[D.viewTarget & 0x7f].lz;
                D.focusAlt = D.aircraft[D.viewTarget & 0x7f].alt;
                shiftb = i16(5);
            }
        } else {
            D.focusX = (u16(D.worldObjects[D.viewTarget & 0x7f].x)) << 5;
            D.focusZ = (u16(D.worldObjects[D.viewTarget & 0x7f].z)) << 5;
            D.focusAlt = 0x32;
            shiftb = i16(7);
        }
        dx = i16((i16((u32(D.focusX)) >>> 5)) - D.ourX);
        dz = i16((i16((u32(D.focusZ)) >>> 5)) - D.ourZ);
        dist = i16(sub_c987(dx, dz));
        D.camHead = sub_c9d6(dx, -dz);
        D.camPitchV = -sub_c9d6((D.focusAlt - D.ourAlt) >> 5, dist);
        D.camRollV = 0;
        shiftb = i16(savedShift);
        hd = i16(sub_cb07(D.camPitchV, 0x18 << shiftb));
        if (D.viewTarget & 0x180) {
            if (D.keyFlags === 0x88) {
                D.camX = D.startX + sub_caee(D.camHead + 0x8000, hd);
                D.camZ = D.startZ + sub_cb07(D.camHead + 0x8000, hd);
                D.camAlt = ((4 << shiftb) + sub_caee(D.camPitchV, 0x18 << shiftb)) + D.ourAlt;
                D.camPitchV = -D.camPitchV;
            } else {
                D.camX = D.focusX + sub_caee(D.camHead, hd);
                D.camZ = (sub_cb07(D.camHead, hd) - D.focusZ) + 0x100000;
                D.camAlt = ((4 << shiftb) - sub_caee(D.camPitchV, 0x18 << shiftb)) + D.focusAlt;
                D.camHead = D.camHead + 0x8000;
            }
        } else {
            D.camHead = D.missiles[D.viewTarget].heading;
            D.camPitchV = D.missiles[D.viewTarget].pitch - 0x400;
            hd = i16(sub_cb07(D.camPitchV, 0x10 << shiftb));
            D.camX = D.focusX - sub_caee(D.camHead, hd);
            D.camZ = (0x100000 - sub_cb07(D.camHead, hd)) - D.focusZ;
            D.camAlt = D.focusAlt - sub_caee(D.camPitchV, 0x10 << shiftb);
        }
        break;
    case 0x8c:
        D.camPitchV = 0xf400;
        D.camRollV = 0;
        D.camX = (D.towerX) << 5;
        D.camZ = (0x8000 - D.towerZ) << 5;
        D.camAlt = D.towerAlt;
        break;
    }
    if ((abs(D.camPitchV) > 0x4000) || (D.camPitchV === (0x8000))) {
        D.camPitchV = 0x8000 - D.camPitchV;
        D.camHead = D.camHead + 0x8000;
        D.camRollV = 0x8000 - D.camRollV;
    }
    if (!D.keyFlags) {
        memcpy(D.viewMatrix, D.orientMatrix, 0x12);
    } else {
        buildRotationMatrix(D.viewMatrix, D.camHead, D.camPitchV, D.camRollV);
    }
    D.camAlt = (D.camAlt < 0x10 ? 0x10 : D.camAlt);
    ie = i16(D.cockpitView);
    D.cockpitView = (D.keyFlags & 0xc0 ? 0 : 1);
    if (D.cockpitView !== ie) {
        poke_i16(D.mfdPage1, (8) * 2, (D.cockpitView ? 0x5a : 0xc7));
        poke_i16(D.mfdPage2, (8) * 2, (D.cockpitView ? 0x5a : 0xc7));
        drv_273();
        if (D.cockpitView) {
            copyToPages(0, 0x5b, 0x140, 0x6d);
            drawPanelCounter4();
            if (!D.word_deda) {
                drawMap(D.ourX, D.ourZ);
            }
            if (D.word_dfdc === 0x13) {
                D.word_3d66 = D.word_3d64 = -1;
                clearMfdSide(2, 0x9f);
                D.word_9d0e = 0;
            }
        } else {
            drv_1ec(peek_i16(D.mfdPage3, 0), 0, 0x96, peek_i16(D.mfdPage1, 0), 0, 0x96, 0x21, 0x32);
            drv_1ec(peek_i16(D.mfdPage1, 0), 0, 0x5b, peek_i16(D.mfdPage3, 0), 0, 0x5b, 0x140, 0x6d);
        }
        drv_278();
    }
    if (D.lastViewMode !== D.keyFlags) {
        drv_273();
        switch (D.keyFlags) {
        case 0:
            openBlitClosePic(D.str256pit, 2);
            copyToPages(0, 0x5b, 0x140, 0x6d);
            if (D.word_ba0e) {
                page = i16(0);
                drv_188(D.mfdPage3, 0xa9, 0x6e, 0x4d, 0x3c, MK_FP(D.word_ba0e, page)); // (off, seg) words: one far pointer
            }
            redrawPanel();
            drawMfdFrames();
            sub_1088_00a3();
            D.glideSlope = 0;
            break;
        case 0x41:
            openBlitClosePic(D.str256rear, 2);
            drv_1ec(2, 0, 0, 0, 0, 0, 0x140, 0xc8);
            break;
        case 0x42:
            openBlitClosePic(D.str256left, 2);
            drv_1ec(2, 0, 0, 0, 0, 0, 0x140, 0xc8);
            break;
        case 0x43:
            openBlitClosePic(D.str256right, 2);
            drv_1ec(2, 0, 0, 0, 0, 0, 0x140, 0xc8);
            break;
        default:
            sub_1088_00bd();
        }
        drv_278();
        D.lastViewMode = D.keyFlags;
    }
    D.posVisibleFlag = (D.posVisibleFlag & ~0xff) | ((0) & 0xff);
    if (D.cockpitView) {
        heightg = i16(0x5b);
        if (D.word_2dfc) {
            heightg = i16(0x6b);
        }
    } else {
        switch (D.keyFlags) {
        case 0x41:
            heightg = i16(0x9d);
            break;
        case 0x42:
        case 0x43:
            heightg = i16(0xa1);
            break;
        default:
            heightg = i16(0xc8);
        }
    }
    saved294bh = u8(D.byte_294b);
    if (D.keyFlags) {
        D.byte_294b = 0;
    }
    render3DView(-D.camHead, D.camPitchV, D.camRollV, D.camX, D.camZ, D.camAlt, 0, 0, 0x140, heightg);
    D.extraScaleShift = 0;
    if (D.word_2e00) {
        --D.word_2e00;
    } else {
        D.byte_9f66 = u8(D.posVisibleFlag);
    }
    D.byte_294b = saved294bh;
    if (D.cockpitView) {
        drv_1ec(D.adiPage, 0x4a, 0x6e, 1 - D.adiPage, 0x4a, 0x6e, 0x4d, 0x3c);
        drv_1ec(D.adiPage, 0xa9, 0x6e, 1 - D.adiPage, 0xa9, 0x6e, 0x4d, 0x3c);
        if (D.word_2dfc) {
            drv_1ec(2, 0x20, 0x5b, D.adiPage, 0x20, 0x5b, 0x100, 0x10);
            blitSprite(0, 0x5b, 0, 0x4a, 0x20, 0x10, 0);
            blitSprite(0x120, 0x5b, 0x120, 0x4a, 0x20, 0x10, 0);
        }
    }
    switch (D.keyFlags) {
    case 0x41:
        drv_1ec(2, 0x5b, 0, D.adiPage, 0x5b, 0, 0x8a, 0x9d);
        blitSprite(0, 0, 0, 0, 0x5b, 0x9d, 0);
        blitSprite(0xe5, 0, 0xe5, 0, 0x5b, 0x9d, 0);
        break;
    case 0x42:
    case 0x43:
        blitSprite(0, 0, 0, 0, 0x140, 0xa1, 0);
        break;
    case 0x44:
        drawPolygonOutline(D.viewParams, 4, D.viewOutline, 5);
        break;
    }
    D.viewHeight = heightg;
}

export function updateWorld(): void {
    let kb: number = 0;
    let id: number = 0;
    const ty__ = new Int16Array(1);
    const txa__ = new Int16Array(1);
    let u8: number = 0;
    let disth: number = 0;
    const sy__ = new Int16Array(1);
    const sx__ = new Int16Array(1);
    D.ourX = i16((D.startX + 0x10) >> 5);
    D.ourZ = 0x8000 - (i16((D.startZ + 0x10) >> 5));
    if (D.flightPhase === 1) {
        nameTargetObjects();
        D.alertX = D.alertZ = 0;
        D.byte_294b = 0;
        D.word_3d72 = D.particleSource = D.word_3d64 = D.word_3d66 = D.lastKilledAircraft = -1;
        D.counter3Source = 10000;
        D.word_c5c8 = 2;
        D.word_e2fe = D.approachObject = D.word_c0b6 = D.word_c600 = D.word_de8c = D.word_3d62 = D.alertAlt = D.word_43bc = D.statusFlags = D.word_3632 = D.selectedBay = D.word_3652 = D.targetsDone = D.selectedWaypoint = 0;
        D.word_2646 = 12;
        D.word_3660 = 4;
        setGameSpeed();
        D.mapZoom = D.word_4082 = D.word_a068 = D.radarLock = 1;
        D.word_c072 = 3;
        D.runwayDir = D.word_3d7c[comm.gameData.theater];
        if (D.worldObjects[D.baseObject].flags2 & 2) {
            D.startX = D.startX - (D.runwayDir << 7);
            D.statusFlags = D.statusFlags | 8;
            drawPanelButton(D.mfdPage1, 0x23, 1);
        } else {
            D.startZ = D.startZ - (D.runwayDir * 0x708);
        }
        initFlightState();
        logEvent(8, 0);
        sub_82e9();
        setIndicator(3, 10);
        drawMissionPage();
        D.word_3656 = comm.gameData.field3a;
        D.skillLevel = comm.gameData.field3e;
        D.detailLevel = comm.commData.unk2e[4];
        setLodDistances();
        comm.commData.field26 = 1;
        if (comm.gameData.field3c & 2) {
            D.statusFlags = D.statusFlags | 0x1000;
        }
        for (id = i16(0); id < 4; id = i16(id + 1)) {
            D.weaponBays[id].type = comm.commData.weaponType[id];
            D.weaponBays[id].count = comm.commData.weaponCount[id];
        }
        D.flightPhase = 2;
        drawPanelCounter3();
        drv_278();
    }
    if (D.ourX !== (txa__[0] = i16(clampRange(D.ourX, 0x100, 0x7e00)))) {
        D.ourX = txa__[0];
        D.startX = (u16(txa__[0])) << 5;
    }
    if (D.ourZ !== (txa__[0] = i16(clampRange(D.ourZ, 0x200, 0x7d00)))) {
        D.ourZ = txa__[0];
        D.startZ = (u16(0x8000 - txa__[0])) << 5;
    }
    if (D.cockpitView && (!D.word_deda)) {
        if (mapPointOnScreen(D.ourX, D.ourZ, sx__, sy__)) {
            restoreMapArea();
        } else {
            drawMap(D.ourX, D.ourZ);
        }
        for (id = i16(0); id < 2; id = i16(id + 1)) {
            if ((!(D.statusFlags & (0x4000 >> id))) && mapPointOnScreen(D.worldObjects[D.missionTargets[id].obj].x, D.worldObjects[D.missionTargets[id].obj].z, txa__, ty__)) {
                blitSprite(txa__[0] - 1, ty__[0] - 1, 0x104, 0, 4, 4, 0);
            }
        }
        if (D.word_dfdc === 0x14) {
            drawRoute();
        }
    }
    updateRadars();
    updateAircraft();
    updateMissiles();
    if (D.cockpitView && (!D.word_deda)) {
        blitSprite(sx__[0] - 1, sy__[0] - 1, (((D.ourHead + 0x1000) >> 11) & 0x1c) + 0x100, 4, 4, 4, 0);
    }
    updateDecoys();
    updateGunRounds();
    updateParticles();
    updateFallingObject();
    updateGlideSlope();
    drawPanelCounter3();
    updateCountermeasureLights();
    if (D.word_3d62) {
        --D.word_3d62;
    }
    if (D.word_ded8 && (!(--D.word_ded8))) {
        drv_313(0x29);
    }
    if (D.word_9d0a && (!(--D.word_9d0a))) {
        drv_313(0x2a);
    }
    if (!(D.frameCounter & 7)) {
        D.word_3d72 = D.approachObject;
        D.word_98f2 = 0x7fff;
        for (id = i16(0); D.worldObjectCount > id; id = i16(id + 1)) {
            if (((i16(D.worldObjects[id].flags)) & 0x201) && (D.worldObjects[id].flags2 & 5)) {
                if ((disth = i16(sub_c987(D.ourX - D.worldObjects[id].x, D.ourZ - D.worldObjects[id].z))) < D.word_98f2) {
                    D.word_98f2 = disth;
                    D.approachObject = id;
                }
            }
        }
        if ((D.word_3d72 !== D.approachObject) && (!(D.worldObjects[D.approachObject].flags2 & 8))) {
            for (id = i16(1); id <= 2; id = i16(id + 1)) {
                D.aircraft[D.aircraftCount - id].flags = D.aircraft[D.aircraftCount - id].flags & (~2);
                if (D.worldObjects[D.approachObject].flags2 & 4) {
                    D.aircraft[D.aircraftCount - id].type = (id === 1 ? 0x15 : 0x1c);
                } else {
                    D.aircraft[D.aircraftCount - id].type = 0;
                }
                if (D.worldObjects[D.approachObject].flags2 & 2) {
                    D.aircraft[D.aircraftCount - id].type = 8;
                }
                if ((i16(D.worldObjects[D.approachObject].flags)) & 0x100) {
                    D.aircraft[D.aircraftCount - id].type = (((i16(D.worldObjects[D.approachObject].flags)) & 0x200 ? 0 : 3)) + 0x18;
                }
                D.aircraft[D.aircraftCount - id].home = D.approachObject;
            }
            for (id = i16(3); id <= 4; id = i16(id + 1)) {
                kb = i16(D.aircraftCount - id);
                D.aircraft[kb].flags = D.aircraft[kb].flags | 2;
                D.aircraft[kb].x = D.worldObjects[D.approachObject].x;
                D.aircraft[kb].z = D.worldObjects[D.approachObject].z;
                if (D.worldObjects[D.approachObject].flags2 & 2) {
                    D.aircraft[kb].x = D.aircraft[kb].x + (D.runwayDir * 5);
                    D.aircraft[kb].z = D.aircraft[kb].z + (((id & 1) * D.runwayDir) << 4);
                    D.aircraft[kb].alt = 0x80;
                } else {
                    D.aircraft[kb].x = D.aircraft[kb].x + 10;
                    D.aircraft[kb].z = D.aircraft[kb].z + (((id + D.approachObject) & 3) << 4);
                    D.aircraft[kb].alt = 0;
                }
                D.aircraft[kb].lx = (u16(D.aircraft[kb].x)) << 5;
                D.aircraft[kb].lz = (u16(D.aircraft[kb].z)) << 5;
                D.aircraft[kb].heading = -sub_cb62(0x4000);
                D.aircraft[kb].type = (((((i16(D.worldObjects[D.approachObject].flags)) & 0x400) === 0) ? 1 : 0)) + 10;
                if ((i16(D.worldObjects[D.approachObject].flags)) & 0x100) {
                    D.aircraft[kb].type = 10;
                }
            }
        }
        if (!(D.frameCounter & 0x7f)) {
            if (!(D.worldObjects[D.approachObject].flags2 & 8)) {
                kb = i16((D.frameCounter & 0x80 ? D.aircraftCount - 1 : D.aircraftCount - 2));
                if (!(D.aircraft[kb].flags & 2)) {
                    launchAircraft(kb, D.approachObject);
                    D.aircraft[kb].flags = 0x207;
                    D.aircraft[kb].alt = 1000;
                    D.aircraft[kb].speed = 250;
                    D.aircraft[kb].lz = D.aircraft[kb].lz + (D.runwayDir * 0x3000);
                }
            }
            D.word_de8c = D.word_c600;
            D.word_c600 = D.word_c0b6;
            D.word_c0b6 = 0;
        }
    }
    if ((((!D.word_3d94) && (D.approachObject === D.homeBase)) && (D.counter3Source < 5000)) && (D.glideSlope === 2)) {
        drv_313(0x2d);
        ++D.word_3d94;
    }
    if ((D.word_98f2 < 0x200) || (D.word_c0a2 === D.ourAlt)) {
        D.word_c0a2 = 0;
        D.word_9900 = 0xa0;
        D.word_9b06 = 0x800;
        if (D.worldObjects[D.approachObject].flags2 & 8) {
            D.word_9b06 = 0x400;
        }
        if (D.worldObjects[D.approachObject].flags2 & 2) {
            D.word_c0a2 = 0x80;
            D.word_9900 = 0x100;
            D.word_9b06 = 0x3c0;
            if (((((D.ourAlt === 0x80) && (D.word_b168 > 0x50)) && (((u16(D.ourZ - D.worldObjects[D.approachObject].z)) * (u16(D.runwayDir))) >= 0x10)) && (((u16(D.ourZ - D.worldObjects[D.approachObject].z)) * (u16(D.runwayDir))) <= 0x14)) && (abs(((D.runwayDir - 1) << 14) + D.ourHead) < 0x2000)) {
                D.word_98e0 = 1;
                playSound(0xf, 2);
            }
        }
        if (comm.gameData.field40 === 1) {
            D.word_9900 = D.word_9900 + 0x80;
            D.word_9b06 = D.word_9b06 + 0x100;
        }
        if ((abs(D.ourX - D.worldObjects[D.approachObject].x) > (D.word_9900 >> 5)) || (abs(D.ourZ - D.worldObjects[D.approachObject].z) > (D.word_9b06 >> 5))) {
            D.word_3d74 = D.word_c0a2 = 0;
        } else {
            D.word_3d74 = 1;
            if ((D.word_b168 <= 1) && (!(D.frameCounter & 0xf))) {
                for (id = i16(0); id < 2; id = i16(id + 1)) {
                    if (((D.missionTargets[id].obj === D.approachObject) && (D.missionTargets[id].unk0 === 4)) && (D.word_de88 > D.missionTime)) {
                        targetDestroyed(id);
                        showMessage(D.strCargoDelivered);
                        D.weaponBays[id].count = 0;
                    }
                }
                if ((((i16(D.worldObjects[D.approachObject].flags)) & 0x500) && D.word_3d9a) && (!((i16(D.worldObjects[D.approachObject].flags)) & 0x800))) {
                    if ((D.word_3d9a++) === 1) {
                        showMessage(D.strSafeLanding);
                        drv_313(0x2b);
                    }
                    if ((idiv(0x10, D.word_3660)) < D.word_3d9a) {
                        endFlight(0);
                    }
                }
            }
        }
    } else {
        D.word_3d74 = 0;
    }
    if (!D.word_3d74) {
        if (!D.ourAlt) {
            if ((((comm.gameData.field40 || (D.word_c5c8 > 4)) || (!D.counter3Source)) && (!D.word_c06e)) && (D.word_b168 > 0x32)) {
                playSound(4, 2);
                setMfdColor(0);
                fillMfdRect(0, 0, 0x13f, 0xc7);
                waitFrameSync(0x78);
                endFlight(1);
            }
        } else {
            D.word_3d9a = 1;
        }
    }
    if (D.byte_9f66 && (!(D.keyFlags & 0x80))) {
        if (comm.gameData.field40 && D.word_2df6) {
            playSound(4, 2);
            drv_273();
            waitFrameSync(0x78);
            endFlight(2);
        } else {
            D.word_2df6 = D.word_2df6 + 500;
            D.word_3652 = 0;
        }
    }
    if ((D.worldObjects[D.approachObject].flags2 & 2) && (D.word_98f2 < 0x500)) {
        D.word_dfde = ((idiv(D.runwayDir << 8, D.word_3660)) + D.word_dfde) & 0xfff;
    } else {
        D.word_dfde = 0;
    }
    ++D.frameCounter;
    if (!(D.frameCounter % D.word_3660)) {
        if ((++D.missionTime) === 1) {
            drv_313(0x2c);
        }
        animatePalette();
        for (id = i16(0); id < 2; id = i16(id + 1)) {
            if ((((D.missionTargets[id].unk6 & 0x20) && (D.word_de88 <= D.missionTime)) && (D.word_c0a2 !== D.ourAlt)) && (!(D.worldObjects[D.missionTargets[id].obj].flags & 0x80))) {
                if ((D.foundObject = findNearestTileObject((u16(D.worldObjects[D.missionTargets[id].obj].x)) << 5, (0x8000 - (u16(D.worldObjects[D.missionTargets[id].obj].z))) << 5)) !== 0) {
                    addTileEntry(D.foundObject, D.destroyedShape1 + 0x100);
                }
                D.worldObjects[D.missionTargets[id].obj].flags = D.worldObjects[D.missionTargets[id].obj].flags | 0x80;
            }
        }
        if (!(D.missionTime & 0x1f)) {
            logEvent(9, 0);
        }
    }
    if (u16(++D.word_3d78) >= (u16(D.word_3660 << 2))) {
        D.word_e54e = idiv(u16(D.word_2646), D.word_3660);
        D.word_2646 = (D.word_2646 & ~0xffff) | ((u16(D.word_2646) + (((1 - ((u16(D.frameSyncWait)) << 1)) * D.word_3660) << 1)) & 0xffff);
        if ((u16(D.word_2646)) < 4) {
            D.word_2646 = 4;
        }
        txa__[0] = i16(clampRange(idiv(u16(D.word_3660 * 0x3c0), (u16(D.word_2646)) * D.word_3d7a), 1, 0xff));
        D.word_3d78 = D.word_2646 = 0;
        if (abs((D.word_3660 << 2) - txa__[0]) > 3) {
            D.word_3660 = (txa__[0] + 2) >> 2;
            setGameSpeed();
        }
        D.word_ded6 = 0;
        for (id = i16(3); id < D.word_98fc; id = i16(id + 1)) {
            if ((D.worldObjects[id].alert > 0xc0) && (!(D.worldObjects[id].flags & 0x80))) {
                ++D.word_ded6;
                break;
            }
        }
        for (id = i16(0); id < D.aircraftCount; id = i16(id + 1)) {
            if ((D.aircraft[id].alert > 0xc0) && (D.aircraft[id].flags & 2)) {
                ++D.word_ded6;
                break;
            }
        }
    }
    updateSignature();
}

export function updateFlight(): void {
    let sh: number = 0;
    let k: number = 0;
    let vb: number = 0;
    let u2a: number = 0;
    let t: number = 0;
    let ac: number = 0;
    let turbg: number = 0;
    let fwdc: number = 0;
    let bb: number = 0;
    let saveda: number = 0;
    let u1ck: number = 0;
    let thrf: number = 0;
    let d: number = 0;
    let turnj: number = 0;
    let c: number = 0;
    let p: number = 0;
    let u0ef: number = 0;
    let oldAlt: number = 0;
    let uaj = new Int8Array(10);
    if (!D.flightPhase) {
        D.ourPitch = D.ourRoll = D.counter4Value = D.word_b170 = D.ourAlt = D.word_2df6 = D.ourSpeed = 0;
        D.ourHead = (D.word_3d7c[comm.gameData.theater] > 0 ? 0 : 0x8000);
        if (D.worldObjects[D.baseObject].flags2 & 2) {
            D.ourHead = D.ourHead + 0x400;
        }
        rebuildOrientation();
        drawPanelCounter4();
        D.flightPhase = 1;
    }
    D.word_de90 = 0;
    if (kbhit()) {
        D.word_de90 = _bios_keybrd(0);
    }
    while (kbhit()) {
        _bios_keybrd(0);
    }
    switch (D.word_de90) {
    case 0xc2d:
        D.counter4Value = clampRange(D.counter4Value - 10, 0, 100);
        drawPanelCounter4();
        break;
    case 0xd3d:
        D.counter4Value = clampRange(((D.counter4Value < 10 ? 5 : 10)) + D.counter4Value, 0, 100);
        drawPanelCounter4();
        break;
    case 0xd2b:
        D.counter4Value = 100;
        drawPanelCounter4();
        break;
    case 0xc5f:
        playSound(0xc, D.counter4Value = 0);
        drawPanelCounter4();
        break;
    case 0xb30:
        D.statusFlags = D.statusFlags ^ 8;
        drawPanelButton(D.mfdPage1, 0x23, D.statusFlags & 8);
        if (((!(D.statusFlags & 8)) && D.word_c0a2) && (D.counter4Value === 100)) {
            D.ourSpeed = 0x546;
            playSound(0x11, 2);
        }
        break;
    case 0x2e63:
        D.byte_294b = (D.byte_294b ? 0 : 1);
        sub_10a8_0008();
        break;
    case 0x1f00:
        if (!D.word_2e02) {
            sub_10a8_0c87();
            D.word_2e02 = 0x28;
        }
        break;
    case 0x1000:
        saveda = i16(D.word_2646);
        drv_273();
        sub_1088_00d7();
        drv_1ec(0, 0, 0, 1, 0, 0, 0x140, 0xc8);
        sub_1088_0107();
        openBlitClosePic(D.strAdvPic, 0);
        drv_278();
        drv_313(0x19);
        // while (drv_2dc()); then drv_2e1(): the answer, Y to quit
        waitKey((key) => {
            if ((key & 0x5f) === 0x59) {
                endFlight(7);
                D.exitCode = 0;
            } else {
                drv_273();
                drv_1ec(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
                sub_1088_00ee();
                drv_278();
            }
            restoreDriverMode();
            D.word_2646 = saveda;
            return true;
        });
        break;
    case 0x11b:
        if (D.word_c06e) {
            D.towerAlt = 0;
        }
        break;
    case 0x3000:
        if (D.cockpitView) {
            drv_1ec(peek_i16(D.mfdPage1, 0), 0, 0x5b, peek_i16(D.mfdPage3, 0), 0, 0x5b, 0x140, 0x6d);
        }
        setMfdColor(0);
        fillMfdRect(0, 0, 0x13f, 0xc7);
        pauseUntilKey(() => {
            if (D.cockpitView) {
                copyToPages(0, 0x5b, 0x140, 0x6d);
                drawPanelCounter4();
            }
        });
        break;
    case 0x1900:
        pauseUntilKey();
        break;
    }
    if (D.word_2e02) {
        --D.word_2e02;
    }
    if (D.counter4Value && (!D.word_b170)) {
        playSound(0xb, 2);
    }
    if (comm.commData.inputFlags & 1) {
        sub_10a8_0ca8();
    } else {
        D.joyAxes[0] = (idiv((D.joyAxes[4] - 0x80) * (D.word_43ba + 1), 3)) + 0x80;
        D.joyAxes[1] = (idiv((D.joyAxes[5] - 0x80) * (D.word_43ba + 1), 3)) + 0x80;
    }
    D.pitchInput = (D.joyAxes[1] >> 4) - 8;
    if ((D.rollInput = (D.joyAxes[0] >> 4) - 8) < 0) {
        ++D.rollInput;
    }
    if (D.pitchInput < 0) {
        ++D.pitchInput;
    }
    D.rollInput = (((-2) - abs(D.rollInput)) * D.rollInput) << 1;
    if ((D.pitchInput = 6 * D.pitchInput) < 0) {
        D.pitchInput = idiv(D.pitchInput, 2);
    }
    if (((D.ourAlt === D.word_c0a2) && (D.pitchInput < 0)) && (D.ourPitch <= 0)) {
        D.pitchInput = 0;
    }
    if (D.rollInput || D.pitchInput) {
        D.word_3652 = 0;
    }
    setIndicator(4, (D.word_3652 ? 0xf : 0));
    if (D.word_3652) {
        t = i16(clampRange2(D.waypointBearing - D.ourHead, -0x1400, 0x1400) << 1);
        D.rollInput = -clampRange((t - D.ourRoll) >> 6, -0x18, 0x18);
        p = i16(clampRange2(((D.word_3652 - D.ourAlt) << 4) - D.word_98c6, -0x1400, 0xc00));
        D.pitchInput = clampRange((p - D.ourPitch) >> 7, -8, 8);
    }
    if (comm.gameData.field40) {
        turbg = i16(i16(((500 - D.ourAlt) * D.word_b168) >> 13));
    } else {
        turbg = i16(0);
    }
    if (!(D.statusFlags & 1)) {
        turbg = i16(turbg + clampRange((D.word_b168 - 200) >> 4, 0, 0x20));
    }
    if (D.statusFlags & 2) {
        turbg = i16(turbg >> 1);
    }
    if (D.word_3632 & 4) {
        turbg = i16(turbg + clampRange(D.word_c5c8 << 2, 0, 0x20));
    }
    if ((turbg > 0) && ((u16(D.ourAlt)) > (u16(D.word_c0a2)))) {
        D.rollInput = D.rollInput + (sub_cb62(turbg) - (turbg >> 1));
        D.pitchInput = D.pitchInput + ((sub_cb62(turbg) - (turbg >> 1)) >> 1);
    }
    if (((((((D.statusFlags & 1) && (D.pitchInput <= 0)) && ((u16(D.ourSpeed)) > D.stallSpeed)) && ((u16(comm.gameData.field40)) < 2)) && (abs(D.ourRoll) < 0x3000)) && (!D.gunFiring)) && ((p = i16(((((D.word_98c6 - D.ourPitch) >> 3) - D.ourAlt) + 200) >> 3)) > 0)) {
        D.pitchInput = clampRange(p, 0, 0x20);
    }
    if (D.word_c06e) {
        D.rollInput = 0x40;
        D.pitchInput = (abs(D.ourRoll) > 0x4000 ? 0x10 : -8);
        if ((D.towerAlt = D.towerAlt + clampRange(0x20 - (++D.word_c06e), idiv(-0x60, D.word_3660), idiv(0x80, D.word_3660))) < 0) {
            D.towerAlt = 0;
            if (!(D.missionTime & 7)) {
                endFlight(0);
            }
        }
        if ((!D.ourAlt) && (D.particleSource === (-1))) {
            D.ourSpeed = 0;
            D.particleSource = D.impactAlt = D.counter4Value = 0;
            D.worldObjects[0].x = D.impactX = D.ourX;
            D.worldObjects[0].z = D.impactZ = D.ourZ;
            D.word_9d0c = -16;
            playSound(5, 2);
        }
        if (((D.word_c06e & (~3)) === 0x10) && ((D.frameCounter & 3) === 1)) {
            D.particleSource = -1;
            k = i16(D.lastParticle = D.frameCounter & 0xf);
            D.particles[k].a = D.impactX = D.ourX;
            D.particles[k].b = D.impactZ = D.ourZ;
            D.particles[k].c = D.impactAlt = D.ourAlt;
            D.word_9d0c = -16;
            playSound(4, 2);
            D.ourPitch = 0xc000;
            D.orientationDirty = 1;
        }
    }
    if ((D.word_3632 & 2) && (((0x19 - D.word_c5c8) << 2) < D.counter4Value)) {
        if ((D.counter4Value = (0x19 - D.word_c5c8) << 2) < 0) {
            D.counter4Value = 0;
        }
        drawPanelCounter4();
    }
    D.word_b170 = D.word_b170 + (idiv(idiv(D.counter4Value - D.word_b170, 4), D.word_3660));
    if (D.word_b170 < D.counter4Value) {
        ++D.word_b170;
    }
    if (D.word_b170 > D.counter4Value) {
        D.word_b170 = D.counter4Value;
    }
    if ((!((u16(D.frameCounter)) % (u16(D.word_3660 << 1)))) && D.counter4Value) {
        D.counter3Source = D.counter3Source + (((idiv(D.counter4Value * D.counter4Value, -1000)) - ((D.word_3632 & 0x20 ? D.word_c5c8 : 0))) - 2);
    }
    if (D.counter3Source <= 0) {
        D.counter3Source = D.word_b170 = 0;
    }
    D.gLoad = D.gTable[(abs(D.ourRoll) & 0x7f00) >> 8];
    if ((u16(D.ourAlt)) > (u16(D.word_c0a2))) {
        D.gLoad = D.gLoad + D.pitchInput;
    }
    if (D.gLoad > 0x80) {
        D.gLoad = 0x80;
        D.pitchInput = clampRange(0x80 - D.gTable[(abs(D.ourRoll) & 0x7f00) >> 8], 0, D.pitchInput);
    }
    strcpy(D.gText, itoa(idiv(D.gLoad, 16), D.messageBuf, 10));
    strcat(D.gText, D.strDecPoint);
    strcat(D.gText, itoa((abs(D.gLoad) & 0xe) >> 1, D.messageBuf, 10));
    strcat(D.gText, D.strGSuffix);
    vb = i16(i16(idiv((D.word_b170 - sub_caee(D.ourPitch, 0x78)) * 0x2d0, 100)));
    D.word_e448 = 0x78;
    D.word_e448 = i16(((((u16(D.word_2df6)) >> 6) + 0x400) * 0x78) >> 10);
    vb = i16(i16(((i16(idiv((i16(((vb) * (((u16(D.ourAlt)) >> 7) + 0x400)) >> 10)) * (100 - (D.counter3Source >> 9)), 90))) * (0x80 - D.gLoad)) >> 7));
    D.word_e448 = i16(((D.word_e448) * isqrt(D.gLoad << 2)) >> 3);
    D.word_e448 = abs(D.word_e448);
    if (D.statusFlags & 2) {
        D.word_e448 = D.word_e448 - (D.word_e448 >> 2);
        vb = i16(vb - (vb >> 4));
    }
    if (!(D.statusFlags & 1)) {
        vb = i16(vb - (vb >> 3));
    }
    D.stallSpeed = D.word_e448 * 0x1b;
    thrf = i16(clampRange(vb, 0, 0x383) * 0x1b);
    D.ourSpeed = D.ourSpeed + (i16(idiv(idiv((thrf) - D.ourSpeed, 16), D.word_3660)));
    d = i16(clampRange((thrf - D.ourSpeed) >> 2, 0, D.stallSpeed));
    if ((u16(D.word_b758 = i16(idiv((i16(D.stallSpeed - d)) * 0xc00, abs(D.ourSpeed) + 1)))) > 0x2000) {
        D.word_b758 = 0x2000;
    }
    D.word_98c6 = sub_cb07(D.ourRoll, D.word_b758 - 0x200);
    if (D.statusFlags & 8) {
        if (D.ourAlt === D.word_c0a2) {
            D.ourSpeed = D.ourSpeed - (idiv(u16((4 - comm.gameData.field40) * 0xd8), u16(D.word_3660)));
            if (D.word_c0a2 && ((u16(D.ourSpeed)) < 0x1b0)) {
                D.ourSpeed = 0;
            }
        } else {
            D.ourSpeed = D.ourSpeed - (idiv((u16(D.ourSpeed)) >> 4, u16(D.word_3660)));
        }
    }
    if ((u16(D.ourSpeed)) > 0xafc8) {
        D.ourSpeed = 0;
    }
    fwdc = i16(sub_cb07(D.ourPitch, D.ourSpeed));
    drv_313(0x17, D.word_b168 = idiv(u16(D.ourSpeed), 0x1b));
    turnj = i16(sub_cb07(D.ourPitch, i16(idiv((sub_caee(D.ourRoll, D.gLoad << 4)) << 7, i16(((u16(D.ourSpeed)) >> 8) + 0x20)))));
    if (D.ourAlt === D.word_c0a2) {
        turnj = i16(-(D.rollInput << 6));
        D.rollInput = 0;
        if (D.word_e448 > D.word_b168) {
            D.pitchInput = 0;
        }
    }
    if (D.word_98e0) {
        D.pitchInput = (-0x400) - D.ourPitch;
        D.ourSpeed = 0;
        D.counter4Value = 0;
    }
    if ((ac = i16(i16(idiv((D.rollInput) << 7, D.word_3660)))) !== 0) {
        D.rotRoll[0] = D.rotRoll[4] = sub_109d_006c(ac);
        D.rotRoll[3] = -(D.rotRoll[1] = sub_109d_007c(ac));
        applyRotationDelta(D.orientMatrix, D.rotRoll);
    }
    if ((bb = i16(idiv(D.pitchInput << 7, D.word_3660))) !== 0) {
        D.rotPitch[4] = D.rotPitch[8] = sub_109d_006c(bb);
        D.rotPitch[5] = -(D.rotPitch[7] = sub_109d_007c(bb));
        applyRotationDelta(D.orientMatrix, D.rotPitch);
    }
    if ((c = i16(idiv(turnj, D.word_3660))) !== 0) {
        D.rotYaw[0] = D.rotYaw[8] = sub_109d_006c(c);
        D.rotYaw[6] = -(D.rotYaw[2] = sub_109d_007c(c));
        applyRotationDelta(D.rotYaw, D.orientMatrix);
    }
    matrixToAngles();
    if (((u16(D.ourSpeed)) < D.stallSpeed) && ((u16(D.ourAlt)) > (u16(D.word_c0a2)))) {
        sh = i16(((comm.gameData.field40 === 2) || (D.word_c5c8 > 8) ? 1 : 2));
        D.orientationDirty = 1;
        if (((D.ourPitch = D.ourPitch - ((D.stallSpeed - (u16(D.ourSpeed))) >> sh)) < 0) || ((u16(D.ourAlt)) < 200)) {
            playSound(0xe, 1);
        }
    }
    if (D.ourAlt === D.word_c0a2) {
        if (D.ourRoll) {
            D.ourRoll = 0;
            D.orientationDirty = 1;
        }
        if ((D.ourPitch < 0) || ((D.ourPitch > 0) && (D.word_b168 < D.word_e448))) {
            if (!D.word_98e0) {
                D.ourPitch = 0;
            }
            D.orientationDirty = 1;
        }
    }
    D.word_98e0 = 0;
    if ((!D.word_e2fe) || ((abs(D.ourPitch) - (idiv(abs(D.ourRoll), 2))) > 0x1000)) {
        D.byte_e542 = 1;
    } else {
        D.byte_e542 = 0;
    }
    if (D.orientationDirty) {
        rebuildOrientation();
    }
    oldAlt = i16(D.word_2df6);
    D.word_e55a = fixedMulQ14((u16(D.ourSpeed)) >> 4, sub_109d_007c(D.ourPitch - D.word_98c6));
    D.word_2df6 = D.word_2df6 + (idiv(D.word_e55a, D.word_3660));
    D.startX = D.startX + (idiv(idiv(fixedMulQ14(fwdc, sub_109d_007c(D.ourHead)), 16), D.word_3660));
    D.startZ = D.startZ + (idiv(idiv(fixedMulQ14(fwdc, sub_109d_006c(D.ourHead)), 16), D.word_3660));
    if (((u16(D.word_2df6)) > 0xf230) || ((u16(D.word_2df6)) < (u16(D.word_c0a2)))) {
        D.word_2df6 = D.word_c0a2;
    }
    if ((u16(D.word_2df6)) > 0xea60) {
        D.word_2df6 = 0xea60;
    }
    if ((u16(D.word_2df6)) < 0x2000) {
        D.ourAlt = D.word_2df6;
    } else if ((u16(D.word_2df6)) < 0x4000) {
        D.ourAlt = (((u16(D.word_2df6)) - 0x2000) >> 1) + 0x2000;
    } else {
        D.ourAlt = (((u16(D.word_2df6)) - 0x4000) >> 2) + 0x3000;
    }
    if (D.ourAlt === D.word_c0a2) {
        if ((D.word_c0a2 < oldAlt) && D.word_3d74) {
            if (!D.word_c06e) {
                playSound(0xa, 2);
            }
            if (((u16((((i16(D.worldObjects[D.approachObject].flags)) & 0x200 ? 0 : -0x80)) + 0x100)) < (-(comm.gameData.field40 * (u16(D.word_e55a))))) || (comm.gameData.field40 && ((D.statusFlags & 1) || (((idiv(0x18, u16(comm.gameData.field40))) << 8) < (u16(abs(D.ourRoll))))))) {
                playSound(4, 2);
                waitFrameSync(0x3c);
                endFlight(5);
            }
        }
        D.word_e55a = 0;
    }
    k = i16(D.frameCounter & 0xf);
    D.planeHistory[k].head = D.ourHead;
    D.planeHistory[k].pitch = D.ourPitch;
    D.planeHistory[k].roll = D.ourRoll;
    D.planeHistory[k].x = D.startX;
    D.planeHistory[k].z = D.startZ;
    D.planeHistory[k].alt = D.ourAlt;
    if (D.word_e2fe === 1) {
        k = i16((D.word_3d64 >= 0 ? clampRange((sub_c987(D.ourX - D.aircraft[D.word_3d64].x, D.ourZ - D.aircraft[D.word_3d64].z) * D.word_3660) >> 7, 0, 0xc) : D.word_3660 - 1));
        t = i16(D.ourHead - D.planeHistory[(D.frameCounter - k) & 0xf].head);
        p = i16(D.ourPitch - D.planeHistory[(D.frameCounter - k) & 0xf].pitch);
        D.word_e546 = sub_caee(D.ourRoll, p >> 2) + sub_cb07(D.ourRoll, (-t) >> 2);
        D.word_e550 = sub_caee(D.ourRoll, t >> 2) + sub_cb07(D.ourRoll, p >> 1);
    }
}

/** handleKey's setView label: look in a direction (not while the view is locked). */
function setView(view: number): void {
    if (!(peek_u8(ADDR.statusFlags, 1) & 2)) {
        D.word_9d0e = 0;
        D.word_43b4 = 1;
        D.viewDirection = view;
        D.word_3d64 = D.word_3d66 = -1;
        setRightMfdMode(0x13);
    }
}

export function handleKey(key: number = 0): void {
    key = i16(key);
    let step: number = 0;
    let tbl: any = 0;
    let view: number = 0;
    let hi: number = 0;
    let lo: number = 0;
    D.word_43be[0] = D.word_43be[1] = 0;
    if (key) {
        switch (key) {
        case 0x316e:
            poke_u8(ADDR.statusFlags, 1, peek_u8(ADDR.statusFlags, 1) ^ 1);
            view = i16(0);
            if (D.word_dfdc === 0x13) {
                setView(view); // goto setView
            }
            break;
        case 0x2c7a:
            zoomMapIn();
            break;
        case 0x2d78:
            zoomMapOut();
            break;
        case 0x534:
            D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) ^ 0x10) & 0xff);
            setIndicator(5, (D.statusFlags & 0x10 ? 10 : 0));
            break;
        case 0x433:
            D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) ^ 0x20) & 0xff);
            break;
        case 0x231:
            releaseCountermeasure(1);
            break;
        case 0x332:
            releaseCountermeasure(2);
            break;
        case 0x635:
            releaseCountermeasure(3);
            break;
        case 0x736:
            if (D.ourAlt !== D.word_c0a2) {
                D.word_a068 = (D.word_a068 & ~0xff) | ((u8(D.word_a068) ^ 1) & 0xff);
                drv_313(0x13);
            }
            break;
        case 0xa39:
            D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) ^ 2) & 0xff);
            drawPanelButton(D.mfdPage1, 0x21, D.statusFlags & 2);
            break;
        case 0x938:
            if (!(D.word_3632 & 0x10)) {
                D.word_e55e = (D.word_e55e & ~0xff) | ((u8(D.word_e55e) ^ 1) & 0xff);
                drv_313(0x1f);
            }
            break;
        case 0x1e00:
            D.byte_43b6 = D.byte_43b6 ^ 1;
            break;
        case 0x2300:
            D.showGlideLights = (D.showGlideLights & ~0xff) | ((u8(D.showGlideLights) ^ 1) & 0xff);
            break;
        case 0x1100:
            D.byte_34a = D.byte_34a ^ 1;
            break;
        case 0x2e00:
            if (!(D.word_2dfc = D.word_2dfc ^ 1)) {
                drv_1ec(2, 0, 0x5b, 1 - D.adiPage, 0, 0x5b, 0x140, 0x10);
            }
            break;
        case 0x2000:
            if ((--D.detailLevel) < 0) {
                D.detailLevel = (drv_255() === 3 ? 3 : 2);
            }
            strcpy(D.messageBuf, D.strDetailLevel);
            strcat(D.messageBuf, itoa(D.detailLevel, D.digitBuf, 10));
            showMessage(D.messageBuf);
            setLodDistances();
            break;
        case 0x5200:
            if ((++D.word_43ba) > 2) {
                D.word_43ba = 0;
            }
            strcpy(D.messageBuf, D.strKybdSens);
            strcat(D.messageBuf, itoa(D.word_43ba + 1, D.digitBuf, 10));
            showMessage(D.messageBuf);
            break;
        case 0x2100:
            strcpy(D.messageBuf, D.strFrameRate);
            strcat(D.messageBuf, itoa(D.word_3660, D.digitBuf, 10));
            strcat(D.messageBuf, D.strSlash);
            strcat(D.messageBuf, itoa(D.frameSyncWait, D.digitBuf, 10));
            showMessage(D.messageBuf);
            break;
        case 0x2c5a:
            if (D.word_3d7a === 1) {
                D.word_3d7a = 2;
                D.word_3660 = idiv(D.word_3660, D.word_3d7a);
                setGameSpeed();
            }
            break;
        case 0x2d58:
            sub_d7bb();
            break;
        case 0x2f00:
            ++D.word_43be[2];
            D.word_43be[2] = D.word_43be[2] & 3;
            strcpy(D.messageBuf, D.strSounds);
            strcat(D.messageBuf, itoa(3 - D.word_43be[2], D.digitBuf, 10));
            showMessage(D.messageBuf);
            restoreDriverMode();
            break;
        case 0x1400:
            poke_u8(ADDR.statusFlags, 1, peek_u8(ADDR.statusFlags, 1) ^ 0x10);
            if (peek_u8(ADDR.statusFlags, 1) & 0x10) {
                comm.commData.unk2e[2] = comm.commData.unk2e[2] | 1;
            }
            break;
        case 0x3920:
            if (comm.gameData.field42) {
                D.selectedBay = (D.selectedBay & ~0xff) | ((u8(D.selectedBay) ^ 1) & 0xff);
            } else {
                ++D.selectedBay;
                D.selectedBay = D.selectedBay & 3;
            }
            if (peek_u8(ADDR.statusFlags, 1) & 2) {
                drawViewDirection();
            }
            if (D.word_dfdc === 0x15) {
                drawStoresPage();
            }
            break;
        case 0x837:
            if (D.word_3652) {
                D.word_3652 = 0;
            } else {
                D.word_3652 = (D.ourAlt < 500 ? 500 : D.ourAlt);
            }
            break;
        case 0x3062:
            D.word_9d0e = 0;
            D.word_3d66 = (D.word_3d66 & ~0xff) | ((u8(D.word_3d66) | 0x80) & 0xff);
            D.word_3d64 = (D.word_3d64 & ~0xff) | ((u8(D.word_3d64) | 0x80) & 0xff);
            break;
        case 0x2f76:
            if ((++D.byte_294a) > 2) {
                D.byte_294a = 0;
            }
            break;
        case 0xe08:
            if (!comm.gameData.field42) {
                D.word_43be[0] = 1;
            }
            break;
        case 0x1c0d:
            D.word_43be[1] = 1;
            break;
        case 0x3b00:
            D.keyFlags = 0;
            break;
        case 0x353f:
            D.keyFlags = 0x44;
            break;
        case 0x343e:
            D.keyFlags = 0x41;
            break;
        case 0x333c:
            D.keyFlags = 0x43;
            break;
        case 0x324d:
            D.keyFlags = 0x42;
            break;
        case 0x326d:
            setView(0xc000);
            break;
        case 0x352f:
            setView(0);
            break;
        case 0x332c:
            setView(0x4000);
            break;
        case 0x342e:
            setView(0x8000);
            break;
        case 0x1b5d:
        case 0x1b7d:
            if (D.word_dfdc === 0x13) {
                tbl = (D.word_e2fe === 1 ? D.stfltColorA : D.shapeColorA);
                lo = i8(peek_u8(tbl, D.word_4362) & 7);
                hi = i8(peek_u8(tbl, D.word_4362) & 0xf8);
                if (lo) {
                    lo = i8(lo - 1);
                }
                poke_u8(tbl, D.word_4362, lo | hi);
            }
            break;
        case 0x1a5b:
        case 0x1a7b:
            if (D.word_dfdc === 0x13) {
                tbl = (D.word_e2fe === 1 ? D.stfltColorA : D.shapeColorA);
                lo = i8(peek_u8(tbl, D.word_4362) & 7);
                hi = i8(peek_u8(tbl, D.word_4362) & 0xf8);
                if ((u8(lo)) < 7) {
                    lo = i8(lo + 1);
                }
                poke_u8(tbl, D.word_4362, lo | hi);
            }
            break;
        case 0x5500:
            D.keyFlags = 0x84;
            break;
        case 0x5600:
            D.keyFlags = 0x85;
            break;
        case 0x5400:
            D.keyFlags = 0x87;
            break;
        case 0x5700:
            D.keyFlags = 0x89;
            break;
        case 0x5800:
            D.keyFlags = 0x88;
            break;
        case 0x5900:
            D.keyFlags = 0x8b;
            break;
        case 0x5d00:
            if (!D.word_c06e) {
                playSound(5, 2);
                playSound(0x14, 2);
                if ((((abs(D.ourRoll) >> 5) + (abs(D.ourPitch) >> 5)) + D.word_b168) > (sub_cb62(300) + 500)) {
                    endFlight(6);
                } else {
                    comm.commData.field26 = 2;
                }
                D.word_c06e = 1;
                D.towerX = D.ourX;
                D.towerZ = D.ourZ;
                D.towerAlt = D.ourAlt + 8;
            }
            break;
        case 0x3c00:
            switch (D.word_e2fe) {
            case 2:
                D.word_e2fe = 0;
                break;
            case 0:
                D.word_e2fe = 1;
                D.word_3d64 = D.word_3d66 = -1;
                break;
            case 1:
                D.word_e2fe = 2;
                D.word_3d66 = -1;
                break;
            }
            break;
        case 0x3d00:
            if (D.word_deda === 1) {
                setLeftMfdMode(0);
            } else {
                setLeftMfdMode(1);
            }
            break;
        case 0x3e00:
            D.dayMission = (D.dayMission & ~0xff) | ((u8(D.dayMission) ^ 1) & 0xff);
            drawMfdFrames();
            break;
        case 0x3f00:
            setRightMfdMode(0x15);
            break;
        case 0x4000:
            D.word_43b2 = (D.word_43b2 & ~0xff) | ((u8(D.word_43b2) ^ 1) & 0xff);
            drawPanelButton(D.mfdPage1, 0x19, D.word_43b2);
            break;
        case 0x4100:
            D.word_b80c = 1;
            setRightMfdMode(0x14);
            break;
        case 0x4200:
            D.word_b80c = 0;
            D.selectedWaypoint = D.targetsDone;
            setRightMfdMode(0x14);
            break;
        case 0x5b00:
            setWaypoint(0, D.baseObject);
            setWaypoint(1, D.missionTargets[0].obj);
            setWaypoint(2, D.missionTargets[1].obj);
            setWaypoint(3, D.homeBase);
            at(Waypoint, ptrAdd(D.worldBlock2E6C, (0) * 4)).x = (u16(at(Waypoint, ptrAdd(D.worldBlock2E6C, (1) * 4)).x + at(Waypoint, ptrAdd(D.worldBlock2E6C, (0) * 4)).x)) >> 1;
            at(Waypoint, ptrAdd(D.worldBlock2E6C, (0) * 4)).z = (u16(at(Waypoint, ptrAdd(D.worldBlock2E6C, (0) * 4)).z + at(Waypoint, ptrAdd(D.worldBlock2E6C, (1) * 4)).z)) >> 1;
            if (D.word_dfdc === 0x14) {
                drawNavPage();
            }
            break;
        case 0x4300:
            poke_u8(ADDR.statusFlags, 1, peek_u8(ADDR.statusFlags, 1) ^ 4);
            break;
        case 0x4400:
            setRightMfdMode(0x18);
            break;
        }
        if (peek_u8(ADDR.statusFlags, 1) & 0x10) {
            switch (key) {
            case 0x3100:
                D.word_43ae = 1;
                D.nightMission = (D.nightMission & ~0xff) | ((u8(D.nightMission) ^ 1) & 0xff);
                sub_01b7();
                break;
            case 0x1300:
                initWeaponBays();
                updateDamageMfd(0x16);
                break;
            case 0x1700:
                D.startZ = D.startZ + (0x20000 >> D.mapZoom);
                break;
            case 0x2500:
                D.startZ = D.startZ - (0x20000 >> D.mapZoom);
                break;
            case 0x2400:
                D.startX = D.startX - (0x20000 >> D.mapZoom);
                break;
            case 0x2600:
                D.startX = D.startX + (0x20000 >> D.mapZoom);
                break;
            }
        }
        if (D.word_dfdc === 0x14) {
            step = i16((D.word_b80c ? 0 : 0x1000));
            switch (key) {
            case 0x4800:
                if (!(comm.commData.inputFlags & 1)) {
                    break;
                }
            case 0x4838:
                at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).z = at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).z - (step >> D.mapZoom);
                setRightMfdMode(0x14);
                break;
            case 0x5000:
                if (!(comm.commData.inputFlags & 1)) {
                    break;
                }
            case 0x5032:
                at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).z = at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).z + (step >> D.mapZoom);
                setRightMfdMode(0x14);
                break;
            case 0x4b00:
                if (!(comm.commData.inputFlags & 1)) {
                    break;
                }
            case 0x4b34:
                at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).x = at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).x - (step >> D.mapZoom);
                setRightMfdMode(0x14);
                break;
            case 0x4d00:
                if (!(comm.commData.inputFlags & 1)) {
                    break;
                }
            case 0x4d36:
                at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).x = at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).x + (step >> D.mapZoom);
                setRightMfdMode(0x14);
                break;
            case 0x4900:
                if (!(comm.commData.inputFlags & 1)) {
                    break;
                }
            case 0x4939:
                if (D.word_b80c) {
                    --D.targetsDone;
                    D.targetsDone = D.targetsDone & 3;
                } else {
                    --D.selectedWaypoint;
                    D.selectedWaypoint = D.selectedWaypoint & 3;
                }
                setRightMfdMode(0x14);
                break;
            case 0x5100:
                if (!(comm.commData.inputFlags & 1)) {
                    break;
                }
            case 0x5133:
                if (D.word_b80c) {
                    ++D.targetsDone;
                    D.targetsDone = D.targetsDone & 3;
                } else {
                    ++D.selectedWaypoint;
                    D.selectedWaypoint = D.selectedWaypoint & 3;
                }
                setRightMfdMode(0x14);
                break;
            case 0x4f00:
                D.missionTime = D.missionTime + 60;
                break;
            case 0x4700:
                D.missionTime = D.missionTime - 60;
                break;
            }
            at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).x = clampRange(at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).x, 0, 0x7fff);
            at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).z = clampRange(at(Waypoint, ptrAdd(D.worldBlock2E6C, (D.selectedWaypoint) * 4)).z, 0, 0x7fff);
        }
        if (D.word_c06e) {
            D.keyFlags = 0x8c;
        }
    }
    if (D.word_43bc > 0) {
        --D.word_43bc;
    }
    if ((sub_cb72(1) && (!D.word_43bc)) && (!D.word_c06e)) {
        fireWeapon();
        if ((D.word_dfdc === 0x15) && D.cockpitView) {
            drawStoresPage();
        }
        D.word_43bc = 4;
    }
    if (D.word_3632 & 0x40) {
        D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) & (~0x30)) & 0xff);
        setIndicator(5, 0);
        setIndicator(6, 0);
    }
    if (D.statusFlags & 0x20) {
        if ((D.word_3660 * 20) < (++D.word_43be[3])) {
            D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) & (~0x20)) & 0xff);
        }
    } else if (D.word_43be[3] > 0) {
        --D.word_43be[3];
    }
    setIndicator(6, (D.statusFlags & 0x20 ? 10 : (D.word_43be[3] ? 0x2a : 0)));
    if (D.word_3632 & 0x10) {
        D.word_e55e = 1;
        D.word_98d8 = 2;
    }
    if (D.word_3632 & 8) {
        D.word_3652 = 0;
    }
    if (((D.word_dfdc === 0x14) && (!(D.frameCounter & 0x1f))) && D.cockpitView) {
        updateDamageMfd(0x14);
    }
    if (D.word_e55e) {
        if (D.word_98d8 === 2) {
            D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) | 4) & 0xff);
        } else {
            ++D.word_98d8;
        }
    } else if (!D.word_98d8) {
        if (peek_u8(ADDR.statusFlags, 1) & 2) {
            drawViewDirection();
        }
        D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) & (~4)) & 0xff);
    } else {
        --D.word_98d8;
    }
    setIndicator(2, ((D.statusFlags & 4) && (D.frameCounter & 1) ? 0x11 : 0));
    if (D.word_a068) {
        if (D.word_c072 === 3) {
            D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) & (~1)) & 0xff);
        } else {
            ++D.word_c072;
        }
    } else if (!D.word_c072) {
        D.statusFlags = (D.statusFlags & ~0xff) | ((u8(D.statusFlags) | 1) & 0xff);
    } else {
        --D.word_c072;
    }
    setIndicator(3, ((!(D.statusFlags & 1)) && ((D.word_b168 < 250) || (D.frameCounter & 1)) ? 10 : 0));
}
