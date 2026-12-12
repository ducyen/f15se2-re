/* Translated from vgdraw.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { allocParas, conv } from './farmem';
import { waitTick } from './vgtimer';
import { D, ADDR, mem, at, DrawEntry, Point16, TileObject } from './vgdata.generated';
import { comm } from './comm';
import { MK_FP, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { projectObjects } from './vg3d';
import { glFog, glNewView } from './glscene';
import { reliefState, setRoadContext, skyPass } from './vg3dx';
import { isqrt } from './vgflight';
import { findNearestTileObject, printError } from './vgload';
import { blitSprite, clearMfdSide, damageFactor, drawMfdLine, drawScreenLine, drawString, drawStringActivePage2, drawViewDirection, drawViewLine, setMfdColor, showMessage } from './vgmfd';
import { canDestroyTile, damageSystems, destroyAircraft, destroyObject, targetDestroyed } from './vgmissl';
import { logEvent } from './vgmissn';
import { drawAltSprite, drawGroundBands, drawMapSprite, drawProjectionSphere, drawSkyBands, drawViewSprite } from './vgsphere';
import { readGameFile, FP_OFF, FP_SEG, X, _dos_allocmem, abs, buildInverseRotationMatrix, drawFlatShape, drv_188, drv_192, drv_19c, drv_1e7, drv_1ec, drv_214, drv_250, drv_25f, drv_2eb, drv_313, fclose, filelength, fileno, fixedMulQ14, fopen, int86x, itoa, memcpy, projectSceneObject, rand, srand, strcat, strcpy, strlen, sub_1001_024c, sub_1001_0504, sub_1001_051f, sub_1001_06a0, sub_1088_0120, sub_109d_006c, sub_109d_007c, sub_1199_000c, sub_1199_00c8, sub_11eb_000c, sub_11eb_0f9b, sub_1e60, transformAndCullObject } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function objectRange(i: number = 0): number {
    i = i16(i);
    return i16(measureTarget(D.worldObjects[i].x, D.worldObjects[i].z, 1));
}

export function aircraftRange(i: number = 0): number {
    i = i16(i);
    return i16(measureTarget(D.aircraft[i].x, D.aircraft[i].z, 0));
}

export function measureTarget(x: number = 0, z: number = 0, withBearing: number = 0): number {
    x = i16(x);
    z = i16(z);
    withBearing = i16(withBearing);
    let dx: number = 0;
    let dz: number = 0;
    dx = i16(D.ourX - x);
    dz = i16(D.ourZ - z);
    if (withBearing) {
        D.targetBearing = sub_c9d6(-dx, dz);
    }
    return i16(D.targetRange = sub_c987(dx, dz));
}

export function sub_bbed(): number {
    return i16((idiv((0x4000 - abs(D.ourPitch)) << 12, u16(D.ourAlt + 0x1000))) - 0x4000);
}

export function sub_bc12(i: number = 0): number {
    i = i16(i);
    let m: number = 0;
    let hi: number = 0;
    let lo: number = 0;
    let f: number = 0;
    m = i16(shapeModel(D.worldObjects[i].name));
    if (D.worldObjects[i].flags & 0x80) {
        f = u8(peek_u8(D.shapeFlagTables[m >> 8], m & 0xff));
        if (f & 0x20) {
            return i16(D.worldObjects[i].name | 0x100);
        }
        return i16(((sub_bc77(i) ? D.destroyedShape2 : D.destroyedShape1)) + 0x100);
    }
    return i16(D.worldObjects[i].name);
}

export function sub_bc77(i: number = 0): number {
    i = i16(i);
    let c: number = 0;
    c = i16(D.shapeTargetCategory[D.worldObjects[i].name & 0x7f] & 0xf);
    if ((((c === 12) || (c === 13)) || (c === 9)) || (c === 11)) {
        return i16(1);
    }
    return i16(0);
}

export function sub_bcac(i: number = 0): number {
    i = i16(i);
    let c: number = 0;
    c = i16(D.shapeTargetCategory[D.worldObjects[i].name & 0x7f] & 0xf);
    if ((c === 12) || (c === 13)) {
        return i16(1);
    }
    return i16(0);
}

export function sub_bcd7(i: number = 0): void {
    i = i16(i);
    let c: number = 0;
    c = i16(D.radarCover[(((u16(D.aircraft[i].z)) >> 11) << 4) + ((u16(D.aircraft[i].x)) >> 11)] & 3);
    if ((D.aircraftCount - 4) <= i) {
        D.word_49c6 = c;
        return;
    }
    D.word_49c6 = 1;
    if ((c !== 0) || (D.word_3d62 !== 0)) {
        D.word_49c6 = 0;
    }
}

export function load3dShapes(): void {
    let seg: number = 0;
    let pn: any = 0;
    let n: number = 0;
    let i: number = 0;
    let q: any = 0;
    if ((seg = u16(loadFile(D.strStflt3dx))) !== 0) {
        pn = MK_FP(D.shapeSegs[0] = seg, 0);
        n = i16(peek_i16(((__t: any) => (pn = ptrAdd(__t, +2), __t))(pn), 0));
        pn = ptrAdd(pn, ((n + 1) * 2));
        q = pn;
        for (i = i16(0); i < n; i = i16(i + 1)) {
            D.stfltColor[i] = peek_u8(((__t: any) => (q = ptrAdd(__t, +1), __t))(q), 0);
            D.stfltColorA[i] = 6;
        }
    } else {
        printError(D.strLoadErrorStflt);
    }
}

export function drawObjectAt(shape: number = 0, x: number = 0, z: number = 0, alt: number = 0, head: number = 0, pitch: number = 0, roll: number = 0, scale: number = 0): void {
    shape = i16(shape);
    alt = i16(alt);
    head = i16(head);
    pitch = i16(pitch);
    roll = i16(roll);
    scale = i16(scale);
    let rya: number = 0;
    let rz: number = 0;
    let rx: number = 0;
    let model: number = 0;
    let pagec: any = 0;
    model = i16(shapeModel(shape));
    pagec = (!D.adiPage ? D.mfdPage1 : D.mfdPage2);
    rx = i32(x - D.startX);
    rz = i32((z + D.startZ) - 0x1000000);
    rya = i16(alt - D.ourAlt);
    if (D.keyFlags & 0x80) {
        rx = i32((rx - D.camX) + D.startX);
        rz = i32((rz - D.startZ) + D.camZ);
        rya = i16((rya - D.camAlt) + D.ourAlt);
    }
    scale = i16(scale - ((D.byte_294b ? 2 : 3)));
    if (scale > 0) {
        rx = i32(rx << scale);
        rz = i32(rz << scale);
        rya = i16(rya << scale);
    }
    if (scale < 0) {
        rx = i32(rx >> (-scale));
        rz = i32(rz >> (-scale));
        rya = i16(rya >> (-scale));
    }
    if ((abs(rx) < 0x7fff) && (abs(rz) < 0x7fff)) {
        setViewPosition(0, 0, -rya);
        D.curLod = 1;
        projectSceneObject(model, -head, pitch, roll, i16(rx), -(i16(rz)), ((alt !== 0) ? 1 : 0));
    }
}

export function drawObjectAtView(model: number = 0, x: number = 0, z: number = 0, alt: number = 0, head: number = 0, pitch: number = 0, roll: number = 0, scale: number = 0): void {
    model = i16(model);
    alt = i16(alt);
    head = i16(head);
    pitch = i16(pitch);
    roll = i16(roll);
    scale = i16(scale);
    let rya: number = 0;
    let rz: number = 0;
    let rx: number = 0;
    rz = i32((z + D.viewZ) - 0x1000000);
    rya = i16(alt - D.viewAlt);
    rx = i32(x - D.viewX);
    if ((abs(rx) < 0x7fff) && (abs(rz) < 0x7fff)) {
        setViewPosition(0, 0, -rya);
        D.curLod = 1;
        projectSceneObject(model, -head, pitch, roll, i16(rx), -(i16(rz)), ((alt !== 0) ? 1 : 0));
    }
}

export function drawHudWorldOverlay(): void {
    let flag2: number = 0;
    let color: number = 0;
    let unused6: number = 0;
    let kind: number = 0;
    let obj: number = 0;
    let aimed: number = 0;
    let unusedE: number = 0;
    let ang: number = 0;
    let wt2: number = 0;
    let unused14: number = 0;
    let unused16: number = 0;
    let pitch: number = 0;
    let dist: number = 0;
    let t1e: number = 0;
    let wtype: number = 0;
    let unused22: number = 0;
    let i: number = 0;
    let j: number = 0;
    let guid: number = 0;
    let range: number = 0;
    let size: number = 0;
    let px: number = 0;
    let pz: number = 0;
    let tgt: number = 0;
    let d: number = 0;
    let sx: number = 0;
    let hitR: number = 0;
    let dmg: number = 0;
    let sy: number = 0;
    let t40: number = 0;
    let t42: number = 0;
    let t46: number = 0;
    D.word_9504 = D.word_9d08;
    for (D.word_9d08 = i = i16(0); i < 12; i = i16(i + 1)) {
        if (!D.missiles[i].time) {
            continue;
        }
        projectPoint(D.missiles[i].x, D.missiles[i].z, D.missiles[i].y);
        if (D.blipX === (-1)) {
            continue;
        }
        drawTargetBox(D.blipX, D.blipY, 6, 0, (i < 8 ? 0x11 : 10));
    }
    hitR = i16(idiv(0x17a, isqrt((D.word_3660 + 2) << 2)));
    for (i = i16(0); i < (D.gunRoundSlots + 4); i = i16(i + 1)) {
        if (!D.gunRoundTable[i].x) {
            continue;
        }
        projectPoint(D.gunRoundTable[i].x, D.gunRoundTable[i].z, D.gunRoundTable[i].y);
        sx = i16(D.blipX);
        sy = i16(D.blipY);
        projectPoint(D.gunRoundTable[i].x + (D.gunRoundTable[i].dx >> 1), D.gunRoundTable[i].z + (D.gunRoundTable[i].dz >> 1), D.gunRoundTable[i].y + (D.gunRoundTable[i].dy >> 1));
        if ((D.blipX === (-1)) || (sx === (-1))) {
            continue;
        }
        setMfdColor((i < D.gunRoundSlots ? 0xd : 0x29));
        drawMfdLine(D.blipX, D.blipY, sx, sy);
        t1e = i16(0);
        if (i < D.gunRoundSlots) {
            for (j = i16(0); j < D.aircraftCount; j = i16(j + 1)) {
                if (!(D.aircraft[j].flags & 2)) {
                    continue;
                }
                d = i16(abs((abs(D.gunRoundTable[i].x - D.aircraft[j].x) + abs(D.gunRoundTable[i].z - D.aircraft[j].z)) + (abs(D.gunRoundTable[i].y - D.aircraft[j].alt) >> 5)));
                if ((idiv(hitR, D.skillLevel + 1)) <= d) {
                    continue;
                }
                D.aircraft[j].flags = (D.aircraft[j].flags & ~0xff) | ((u8(D.aircraft[j].flags) | 0x10) & 0xff);
                destroyAircraft(j);
                strcat(D.messageBuf, D.strDestroyedByGun);
                showMessage(D.messageBuf);
                D.gunRoundTable[i].x = 0;
                D.impactX = D.aircraft[j].x;
                D.impactZ = D.aircraft[j].z;
                D.impactAlt = D.aircraft[j].alt;
                D.word_9d0c = 0x10;
            }
        } else {
            d = i16(abs((abs(D.gunRoundTable[i].x - D.ourX) + abs(D.gunRoundTable[i].z - D.ourZ)) + (abs(D.gunRoundTable[i].y - D.ourAlt) >> 5)));
            if (d < 0x20) {
                t1e = i16(1);
                showMessage(D.strHitByGunfire);
                if (d < (idiv(0x20, 4 - D.skillLevel))) {
                    damageSystems();
                }
            }
        }
        if (t1e) {
            D.impactX = D.gunRoundTable[i].x;
            D.impactZ = D.gunRoundTable[i].z;
            D.impactAlt = D.gunRoundTable[i].y;
            D.word_9d0c = -1;
            D.gunRoundTable[i].x = 0;
        }
        if (D.gunRoundTable[i].y < 0) {
            if (D.word_9d0c <= 0) {
                D.impactX = D.gunRoundTable[i].x;
                D.impactZ = D.gunRoundTable[i].z;
                D.impactAlt = D.gunRoundTable[i].y;
                D.word_9d0c = -1;
            }
            D.gunRoundTable[i].x = 0;
            if ((((obj = i16(findTileTarget(D.impactX, D.impactZ))) !== (-1)) && (!(D.worldObjects[obj].flags & 0x80))) && canDestroyTile(obj) /* the original passes no argument (the caller's SI) */) {
                px = i16(i16(at(TileObject, D.foundObject).x >> 5));
                pz = i16(0x8000 - (i16(at(TileObject, D.foundObject).y >> 5)));
                d = i16(sub_c987(D.impactX - px, D.impactZ - pz));
                if ((idiv(damageFactor(0x12, obj) * 6, D.skillLevel + 2)) > d) {
                    destroyObject(obj);
                    strcat(D.messageBuf, D.strDestroyedByGun2);
                    showMessage(D.messageBuf);
                    D.word_9d0c = 0x10;
                    D.impactAlt = 0;
                }
            }
        }
    }
    if (D.word_9d0c) {
        if ((D.impactAlt > 0) && (D.lastKilledAircraft >= 0)) {
            D.impactX = D.aircraft[D.lastKilledAircraft].x;
            D.impactZ = D.aircraft[D.lastKilledAircraft].z;
            D.impactAlt = D.aircraft[D.lastKilledAircraft].alt;
        }
        projectPoint(D.impactX, D.impactZ, D.impactAlt);
        if (D.blipX !== (-1)) {
            size = i16(abs(idiv(0x100, D.blipOff)));
            if (D.impactAlt > 0) {
                drawViewSprite(D.blipX, D.blipY, size, 0x10 - abs(D.word_9d0c));
            }
        }
        if (!(D.word_9d0c = D.word_9d0c - sub_cb39(D.word_9d0c))) {
            D.lastKilledAircraft = -1;
        }
    } else {
        D.word_9d0e = 0;
    }
    if (!D.cockpitView) {
        return;
    }
    D.word_e55c = aimed = i16(0);
    if (((D.word_e2fe === 2) && (!D.keyFlags)) && (D.word_3d66 >= 0)) {
        projectPoint(D.worldObjects[D.word_3d66].x, D.worldObjects[D.word_3d66].z, 0);
        wtype = i16(D.weapons[D.weaponBays[D.selectedBay].type].missileType);
        guid = i16(D.missileTypes[wtype].guidance);
        color = i16(D.ilsColor);
        kind = i16(0);
        if ((((dmg = i16(damageFactor(D.weaponBays[D.selectedBay].type, D.word_3d66))) && D.weaponBays[D.selectedBay].count) && ((guid !== 4) || D.worldObjects[D.word_3d66].radarType)) && ((guid !== 5) || sub_bcac(D.word_3d66))) {
            if (D.missileTypes[wtype].range > (idiv(D.blipOff, -7))) {
                if (wtype === 0x1c) {
                    d = i16(objectRange(D.word_3d66));
                    if (((t1e = i16(((u16(D.ourAlt)) >> 5) * 5)) > d) && (D.blipOff < 0)) {
                        D.word_e55c = kind = i16(1);
                        if ((t1e >> 1) > d) {
                            aimed = i16(1);
                            color = i16(0x29);
                        }
                    }
                } else if ((guid !== 7) && (sub_c987(D.blipX - 0xa0, D.blipY - 0x34) < 0x30)) {
                    D.word_e55c = kind = i16(1);
                    if (D.missileTypes[wtype].range > ((-D.blipOff) >> 2)) {
                        aimed = i16(1);
                        color = i16(0x29);
                    }
                }
            }
        } else if (wtype !== (-1)) {
            color = i16(6);
        }
        if (D.blipX !== (-1)) {
            drawTargetBox(D.blipX, D.blipY, (dmg ? dmg + 5 : 9), kind, color);
        }
        if (wtype === 0x1c) {
            projectPoint(sub_caee(D.ourHead, 0x80) + D.worldObjects[D.word_3d66].x, D.worldObjects[D.word_3d66].z - sub_cb07(D.ourHead, 0x80), D.ourAlt);
            if (D.blipX !== (-1)) {
                drawBlipDiamond();
            }
        }
    }
    if ((D.radarLock > 0) && (D.lockedRadar >= 0)) {
        projectPoint(D.worldObjects[D.lockedRadar].x, D.worldObjects[D.lockedRadar].z, 0);
        labelBlip(D.objectNames[D.worldObjects[D.lockedRadar].kind], D.word_9872, D.word_3660 - D.radarLock);
    }
    poke_u8(ptrAdd(ADDR.statusFlags, 1), 0, peek_u8(ptrAdd(ADDR.statusFlags, 1), 0) & (~2));
    poke_i16(D.mfdPage1, (1) * 2, 4);
    poke_i16(D.mfdPage2, (1) * 2, 4);
    if ((D.word_dfdc === 0x13) && ((D.word_e2fe === 2) || (D.word_e2fe === 0))) {
        if ((peek_u8(ptrAdd(ADDR.statusFlags, 1), 0)) & 1) {
            obj = i16(-1);
            if ((pitch = i16(D.ourPitch)) < 0) {
                px = i16(idiv(sub_cb07(pitch, D.ourAlt), sub_caee(-pitch, 0x20) + 1));
            } else {
                px = i16(0x280);
            }
            pz = i16(D.ourZ - sub_cb07(D.ourHead, px));
            px = i16(sub_caee(D.ourHead, px) + D.ourX);
            if (((obj = i16(findTileTarget(px, pz))) !== (-1)) && (D.word_e2fe || (((i16(D.worldObjects[obj].flags)) & 0x501) > 1))) {
                D.word_3d66 = obj;
                if (!D.particleSource) {
                    D.particleSource = -1;
                }
                poke_u8(ptrAdd(ADDR.statusFlags, 1), 0, peek_u8(ptrAdd(ADDR.statusFlags, 1), 0) & (~1));
            }
        }
        if (D.cameraTimer) {
            --D.cameraTimer;
        }
        if (D.word_3d66 === (-1)) {
            drawReticles(1, aimed);
        } else {
            tgt = i16((u8(D.word_3d66)) & 0x7f);
            if ((D.weapons[D.weaponBays[D.selectedBay].type].missileType === (-1)) && (D.statusFlags & 4)) {
                poke_u8(ptrAdd(ADDR.statusFlags, 1), 0, peek_u8(ptrAdd(ADDR.statusFlags, 1), 0) | 2);
                D.word_9d08 = 1;
                for (D.word_b28c = i = i16(0); i < 2; i = i16(i + 1)) {
                    if (((D.missionTargets[i].unk0 === 1) && (D.missionTargets[i].obj === tgt)) && (!(D.worldObjects[tgt].flags & 0x80))) {
                        dist = i16(objectRange(tgt));
                        if ((((abs(i16(D.targetBearing - D.ourHead)) >> 4) + (abs((sub_c9d6(-((u16(D.ourAlt)) >> 5), dist) - D.ourPitch) + 0x6ef) >> 4)) + dist) < ((4 - D.skillLevel) << 7)) {
                            D.word_b28c = D.word_b28c | (i + 1);
                        }
                    }
                }
                if (((!D.cameraTimer) && D.adiPage) && (sub_cb72(1) || D.word_9508)) {
                    D.cameraTimer = 4;
                    setMfdColor(0);
                    sub_1001_024c(D.mfdPage2, 0xa9, 0x6e, 0xf5, 0xa9);
                    strcpy(D.messageBuf, D.strFrame);
                    strcat(D.messageBuf, itoa(++D.photoCount, D.digitBuf, 10));
                    drawStringActivePage2(D.messageBuf, 0xd1, 0x8e, 0xf);
                    playSound(0x12, 2);
                }
                if (!D.cameraTimer) {
                    D.word_98ce = D.ourPitch - 0x6ef;
                    drawTargetView(sub_bc12(tgt), D.worldObjects[tgt].x, D.worldObjects[tgt].z, 0, 0, 0, 0, 3, 0);
                    poke_i16(D.mfdPage1, (3) * 2, 0x2e);
                    poke_i16(D.mfdPage1, (1) * 2, 1);
                    drawString(D.mfdPage1, (D.frameCounter & 1 ? D.strBlank6 : D.strCamera), 0xc5, 0xc1, 0x2f);
                }
                if ((D.cameraTimer === 3) && D.word_b28c) {
                    showMessage(D.strTargetPhotographed);
                    if ((D.word_b28c & 1) && (!((peek_u8(ptrAdd(ADDR.statusFlags, 1), 0)) & 0x40))) {
                        targetDestroyed(0);
                        logEvent(0x8a, tgt);
                    }
                    if ((D.word_b28c & 2) && (!((peek_u8(ptrAdd(ADDR.statusFlags, 1), 0)) & 0x20))) {
                        targetDestroyed(1);
                        logEvent(0x4a, tgt);
                    }
                }
            } else if ((((!D.word_43b4) && (D.lastMissile > 8)) && D.missiles[D.lastMissile].time) && (D.missiles[D.lastMissile].type === 0x1b)) {
                drawTargetView(sub_bc12(tgt), D.worldObjects[tgt].x, D.worldObjects[tgt].z, 0, 0, 0, 0, 4, -1);
                drawReticles(0, aimed);
                poke_i16(D.mfdPage1, (3) * 2, 0x2e);
                poke_i16(D.mfdPage1, (1) * 2, 1);
                drawString(D.mfdPage1, (D.frameCounter & 1 ? D.strBlank7 : D.strMissile), 0xc5, 0xc1, 0x2f);
            } else {
                drawTargetView(sub_bc12(tgt), D.worldObjects[tgt].x, D.worldObjects[tgt].z, 0, 0, 0, 0, 1, -1);
                drawReticles(1, aimed);
                updateViewDirection();
                formatRange(objectRange(tgt));
                drawStringActivePage2(D.messageBuf, 0xb5, 0x9b, (D.word_43b2 ? 0 : D.ilsColor));
                strcpy(D.messageBuf, D.objectNames[(u8(D.worldObjects[tgt].name)) & 0x7f]);
                drawStringActivePage2(D.messageBuf, 0xcd - (strlen(D.messageBuf) * 2), 0x70, t40 = i16((D.word_43b2 ? 0 : D.ilsColor)));
                if (strlen(D.objectNames[D.worldObjects[tgt].kind])) {
                    strcpy(D.messageBuf, (strlen(D.objectNames[(u8(D.worldObjects[tgt].name)) & 0x7f]) ? D.strAt3 : D.strEmptyHud));
                    strcat(D.messageBuf, D.objectNames[D.worldObjects[tgt].kind]);
                    drawStringActivePage2(D.messageBuf, 0xcd - (strlen(D.messageBuf) * 2), 0x76, (D.word_43b2 ? 0 : D.ilsColor));
                }
                if (!D.word_e2fe) {
                    projectPoint(D.worldObjects[D.word_3d66].x, D.worldObjects[D.word_3d66].z, 0);
                    drawTargetBox(D.blipX, D.blipY, 8, 0, D.ilsColor);
                } else if ((D.word_3d66 === D.missionTargets[0].obj) && (D.missionTargets[0].unk0 < 5)) {
                    drawStringActivePage2(D.strPrimaryTargetHud, 0xb3, 0x7c, (D.word_43b2 ? 0 : D.ilsColor));
                } else if (D.word_3d66 === D.missionTargets[1].obj) {
                    drawStringActivePage2(D.strSecondaryTarget, 0xad, 0x7c, (D.word_43b2 ? 0 : D.ilsColor));
                } else if ((!(D.frameCounter & 1)) && ((((D.word_3656 < 2) && (D.shapeTargetCategory[(u8(D.worldObjects[tgt].name)) & 0x7f] & 0xc0)) || (D.worldObjects[tgt].flags2 & 5)) || (D.radarCover[(((u16(D.worldObjects[tgt].z)) >> 11) << 4) + ((u16(D.worldObjects[tgt].x)) >> 11)] & 1))) {
                    drawStringActivePage2(D.strNoTarget, 0xbd, 0x7c, (D.word_43b2 ? 0 : D.ilsColor));
                }
            }
        }
    }
    D.word_9508 = sub_cb72(1);
    if (((D.word_e2fe === 1) && (!D.keyFlags)) && (!((u8(D.word_3d64)) & 0x80))) {
        projectPoint(D.aircraft[D.word_3d64].x, D.aircraft[D.word_3d64].z, D.aircraft[D.word_3d64].alt);
        if (D.blipX !== (-1)) {
            color = i16(6);
            kind = i16(0);
            wtype = i16(D.weapons[D.weaponBays[D.selectedBay].type].missileType);
            if (D.weaponBays[D.selectedBay].count && (D.missileTypes[wtype].guidance === 7)) {
                color = i16(D.ilsColor);
                if ((sub_c987(D.blipX - 0xa0, D.blipY - 0x38) < 0x30) && (D.missileTypes[wtype].range > ((-D.blipOff) >> 3))) {
                    D.word_e55c = kind = i16(1);
                    if (D.missileTypes[wtype].range > ((-D.blipOff) >> 2)) {
                        aimed = i16(1);
                        color = i16(0x29);
                    }
                }
            }
            drawTargetBox(D.blipX, D.blipY, 9, kind, color);
        }
    }
    if ((D.word_dfdc === 0x13) && (D.word_e2fe === 1)) {
        if (D.word_3d64 === (-1)) {
            drawReticles(1, aimed);
        } else {
            tgt = i16((u8(D.word_3d64)) & 0x7f);
            sub_bcd7(tgt);
            drawTargetView(peek_i16(D.aircraftTypes[D.aircraft[tgt].type].unk1a, 0), D.aircraft[tgt].x, D.aircraft[tgt].z, D.aircraft[tgt].alt, D.aircraft[tgt].heading, D.aircraft[tgt].unk12, D.aircraft[tgt].unk14, 1, 1);
            drawReticles(1, aimed);
            updateViewDirection();
            formatRange(sub_c987(D.ourX - D.aircraft[tgt].x, D.ourZ - D.aircraft[tgt].z));
            drawStringActivePage2(D.messageBuf, 0xb5, 0x9b, (D.word_43b2 ? 0 : D.ilsColor));
            i = i16(D.aircraft[tgt].type);
            strcpy(D.messageBuf, D.aircraftTypes[i].name);
            strcat(D.messageBuf, ptrAdd(D.aircraftTypes[i].name, 7));
            drawStringActivePage2(D.messageBuf, 0xb9, 0x74, (D.word_43b2 ? 0 : D.ilsColor));
            if ((!tgt) && (D.missionTargets[0].unk0 >= 5)) {
                drawStringActivePage2(D.strPrimaryTarget2, 0xb3, 0x7c, (D.word_43b2 ? 0 : D.ilsColor));
            }
            if (D.detailLevel && (D.frameCounter & 1)) {
                D.word_9506 = ((D.aircraft[tgt].speed) * (u16(0x8000 - D.aircraft[tgt].unk12))) >> 15;
                D.word_9506 = D.word_9506 - (abs(sub_caee(D.aircraft[tgt].unk14, D.word_9506)) >> 1);
            }
        }
    }
    poke_i16(D.mfdPage1, (1) * 2, 2);
    poke_i16(D.mfdPage2, (1) * 2, 2);
    if ((D.radarLock > 0) && (D.lockedRadar < 0)) {
        i = i16((-1) - D.lockedRadar);
        projectPoint(D.aircraft[i].x, D.aircraft[i].z, D.aircraft[i].alt);
        labelBlip(D.aircraftTypes[D.aircraft[i].type].name, D.word_9872, D.word_3660 - D.radarLock);
    }
    if ((D.word_e2fe === 2) && (!D.keyFlags)) {
        if (((wt2 = i16(D.weapons[D.weaponBays[D.selectedBay].type].missileType)) === 0x1e) && (abs(D.ourRoll) < 0x2000)) {
            ang = i16(sub_bbed());
            dist = i16(idiv(sub_cb07(ang, D.ourAlt), sub_caee(-ang, 0x20) + 1));
            px = i16(sub_caee(D.ourHead, dist) + D.ourX);
            pz = i16(D.ourZ - sub_cb07(D.ourHead, dist));
            projectPoint(px, pz, 0);
            if (D.blipX === (-1)) {
                D.blipX = (idiv(sub_caee(D.ourRoll, 0x5a - D.word_c684) * 4, 3)) + 0xa0;
                D.blipY = 0x5a;
            } else {
                drawTargetBox(D.blipX, D.blipY, 5, 1, 0x29);
            }
            setMfdColor(D.ilsColor);
            drawViewLine(0xa0, D.word_c684, D.blipX, D.blipY);
        }
        if (((wt2 === 0x1e) || (wt2 === 0x1d)) && (D.word_3d66 >= 0)) {
            projectPoint(sub_caee(D.ourHead, 0x80) + D.worldObjects[D.word_3d66].x, D.worldObjects[D.word_3d66].z - sub_cb07(D.ourHead, 0x80), D.ourAlt);
            if (D.blipX !== (-1)) {
                flag2 = i16(0);
                if (wt2 === 0x1e) {
                    D.blipOff = clampRange(sub_c987(px - D.worldObjects[D.word_3d66].x, pz - D.worldObjects[D.word_3d66].z) >> 3, 0, (D.byte_294b ? 0x3a : 0x40));
                    if ((u16((0x5dc - D.word_b168) << 1)) > (u16(D.ourAlt))) {
                        flag2 = i16(1);
                    }
                } else {
                    D.blipOff = clampRange(objectRange(D.word_3d66) >> 3, 0, (D.byte_294b ? 0x3a : 0x40));
                    if ((u16(D.word_b168)) > (u16(D.ourAlt))) {
                        flag2 = i16(1);
                    }
                }
                if ((!flag2) || (D.frameCounter & 1)) {
                    setMfdColor(0x29);
                    drawMfdLine(0x9f - D.blipOff, 0x21, 0x9f - D.blipOff, 0x1e);
                    drawMfdLine(D.blipOff + 0xa0, 0x21, D.blipOff + 0xa0, 0x1e);
                    drawMfdLine(0x9f - D.blipOff, 0x1e, D.blipOff + 0xa0, 0x1e);
                }
                drawBlipDiamond();
            }
        }
    }
    for (i = i16(0); i < 2; i = i16(i + 1)) {
        if (((D.missionTargets[i].unk6 & 0x10) && (D.word_de88 > D.missionTime)) && ((range = i16(objectRange(j = i16(D.missionTargets[i].obj)))) < 0xc80)) {
            if (j === D.word_3d66) {
                projectPoint(sub_caee(D.ourHead, 0x80) + D.worldObjects[D.word_3d66].x, D.worldObjects[D.word_3d66].z - sub_cb07(D.ourHead, 0x80), D.ourAlt);
                if (D.blipX !== (-1)) {
                    drawBlipDiamond();
                }
            }
            projectPoint(D.worldObjects[j].x, D.worldObjects[j].z, 0);
            labelBlip(D.strRadioBeacon, D.word_9872 = 10, D.frameCounter % D.word_3660);
            if (!(D.frameCounter % (D.word_3660 << 3))) {
                strcpy(D.messageBuf, D.strBeaconBearing);
                strcat(D.messageBuf, itoa(idiv(u16(sub_c9d6(D.worldObjects[j].x - D.ourX, D.ourZ - D.worldObjects[j].z)), 0xb6), D.digitBuf, 10));
                showMessage(D.messageBuf);
                if ((range < 0x100) && D.weaponBays[0].count) {
                    showMessage(D.strDropSuppliesNow);
                }
            }
        }
    }
    if (((D.word_dfdc === 0x13) && D.word_9504) && (!D.word_9d08)) {
        clearMfdSide(2, 0x9f);
    }
}

export function drawBlipDiamond(): void {
    setMfdColor(D.ilsColor);
    drawViewLine(D.blipX - 4, D.blipY, D.blipX, D.blipY - 4);
    drawViewLine(D.blipX, D.blipY - 4, D.blipX + 4, D.blipY);
    drawViewLine(D.blipX + 4, D.blipY, D.blipX, D.blipY + 4);
    drawViewLine(D.blipX, D.blipY + 4, D.blipX - 4, D.blipY);
}

export function updateViewDirection(): void {
    let d: number = 0;
    d = u16(((D.ourHead - D.word_ded4) + 0x2000) & 0xc000);
    if ((d === 0x4000) || (d === 0xc000)) {
        d = u16(d + 0x8000);
    }
    if (d !== D.viewDirection) {
        D.viewDirection = d;
        drawViewDirection();
    }
}

export function drawTargetBox(x: number = 0, y: number = 0, r: number = 0, kind: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    r = i16(r);
    kind = i16(kind);
    color = i16(color);
    let y2: number = 0;
    let x2: number = 0;
    let y1: number = 0;
    let x1: number = 0;
    let q: number = 0;
    if (D.cockpitView) {
        if (D.byte_294b) {
            r = i16(r >> 1);
        }
        x2 = i16(r + x);
        x1 = i16(x - r);
        q = i16(r - (r >> 2));
        y2 = i16(q + y);
        y1 = i16(y - q);
        setMfdColor(color);
        if (kind === 0) {
            drawViewLine(x1, y1, x1, y2);
            drawViewLine(x1, y2, x2, y2);
            drawViewLine(x2, y2, x2, y1);
            drawViewLine(x2, y1, x1, y1);
        } else {
            drawViewLine(x, y1, x2, y - (q >> 1));
            drawViewLine(x2, y - (q >> 1), x2, (q >> 1) + y);
            drawViewLine(x2, (q >> 1) + y, x, y2);
            drawViewLine(x, y2, x1, (q >> 1) + y);
            drawViewLine(x1, (q >> 1) + y, x1, y - (q >> 1));
            drawViewLine(x1, y - (q >> 1), x, y1);
        }
    }
}

export function drawGunCross(shake: number = 0): void {
    shake = i16(shake);
    let cy: number = 0;
    let cx: number = 0;
    let oa: number = 0;
    if (D.cockpitView) {
        setMfdColor((D.word_43b2 ? 0 : D.ilsColor));
        cx = i16(0xcf);
        cy = i16(0x8c);
        oa = i16(0);
        if (shake) {
            oa = i16(D.shakeTable[D.shakeIdx]);
            ++D.shakeIdx;
            if (D.shakeIdx > 5) {
                D.shakeIdx = 0;
            }
        }
        drawScreenLine((cx - oa) - 7, cy, (cx - oa) - 1, cy);
        drawScreenLine((oa + cx) + 1, cy, (oa + cx) + 7, cy);
        drawScreenLine(cx, (cy - oa) - 7, cx, (cy - oa) - 1);
        drawScreenLine(cx, (cy + oa) + 1, cx, (cy + oa) + 7);
    }
}

export function drawMissileReticle(shake: number = 0): void {
    shake = i16(shake);
    let ri: number = 0;
    let y1a: number = 0;
    let x1b: number = 0;
    let y2: number = 0;
    let x2: number = 0;
    let q: number = 0;
    if (D.cockpitView) {
        setMfdColor((D.word_43b2 ? 0 : D.ilsColor));
        ri = i16(D.reticleSizes[0]);
        q = i16(ri - (ri >> 2));
        if (shake) {
            ri = i16(D.reticleSizes[D.shakeIdx]);
            ++D.shakeIdx;
            if (D.shakeIdx > 6) {
                D.shakeIdx = 0;
            }
            q = i16(ri - (ri >> 2));
        }
        x1b = i16(clampRange(D.reticleX + ri, 0xa9, 0xf5));
        x2 = i16(clampRange(D.reticleX - ri, 0xa9, 0xf5));
        drawScreenLine(x2, y2 = i16(clampRange(D.reticleY - q, 0x6e, 0xa9)), x2, y1a = i16(clampRange(D.reticleY + q, 0x6e, 0xa9)));
        drawScreenLine(x2, y1a, x1b, y1a);
        drawScreenLine(x1b, y1a, x1b, y2);
        drawScreenLine(x1b, y2, x2, y2);
    }
}

export function drawReticles(aimed: number = 0, locked: number = 0): void {
    aimed = i16(aimed);
    locked = i16(locked);
    if (D.cockpitView) {
        D.reticleX = 0xcf;
        D.reticleY = 0x8c;
        if (((((D.word_43b4 === 0) && (D.lastMissile > 8)) && (D.missiles[D.lastMissile].time !== 0)) && (D.missiles[D.lastMissile].type === 0x1b)) && (D.word_e554 === 4)) {
            drawGunCross(1);
        }
        if (D.word_e55c) {
            if (aimed) {
                if (!locked) {
                    drawMissileReticle(0);
                } else {
                    drawMissileReticle(1);
                }
            }
            if (locked === 0) {
                if (D.frameCounter & 1) {
                    drawPanelButton(D.mfdPage1, 3, 1);
                    drawPanelButton(D.mfdPage3, 3, 1);
                } else {
                    drawPanelButton(D.mfdPage1, 3, 0);
                    drawPanelButton(D.mfdPage3, 3, 0);
                }
            } else if (!D.panelButtons[3].active) {
                drawPanelButton(D.mfdPage1, 3, 1);
                drawPanelButton(D.mfdPage3, 3, 1);
            }
        } else if (D.panelButtons[3].active) {
            drawPanelButton(D.mfdPage1, 3, 0);
            drawPanelButton(D.mfdPage3, 3, 0);
        }
    }
}

export function labelBlip(s: any = 0, color: number = 0, r: number = 0): void {
    color = i16(color);
    r = i16(r);
    if (D.blipX !== (-1)) {
        if ((((D.blipX > r) && (D.blipX < (0x13f - r))) && (D.blipY > r)) && (D.blipY < (0x5c - r))) {
            drawTargetBox(D.blipX, D.blipY, r, 1, color);
        }
        if ((((D.blipX > 0x14) && (D.blipX < 0x118)) && (D.blipY > 0)) && (D.blipY < 0x4c)) {
            drawStringActivePage2(s, D.blipX - (strlen(s) * 2), D.blipY + 5, D.word_9872);
        }
    }
}

export function formatRange(d: number = 0): void {
    d = i16(d);
    let pad1: number = 0;
    let pad2: number = 0;
    let pad3: number = 0;
    let pad4: number = 0;
    let pad5: number = 0;
    strcpy(D.messageBuf, D.strRange);
    strcat(D.messageBuf, itoa(d >> 6, D.digitBuf, 10));
    strcat(D.messageBuf, D.strDot);
    strcat(D.messageBuf, itoa(idiv((d & 0x3f) * 2, 13), D.digitBuf, 10));
    strcat(D.messageBuf, D.strKmLower);
}

export function projectPoint(x: number = 0, z: number = 0, alt: number = 0): void {
    x = i16(x);
    z = i16(z);
    alt = i16(alt);
    let vzo: number = 0;
    let dyb: number = 0;
    let vy: number = 0;
    let dz: number = 0;
    let vx: number = 0;
    let dx: number = 0;
    dx = i16(D.ourX - x);
    dz = i16(z - D.ourZ);
    dyb = i16((alt - D.ourAlt) >> 5);
    if (D.keyFlags & 0x80) {
        dx = i16(dx - ((D.startX - D.camX) >> 5));
        dz = i16(dz - ((D.startZ - D.camZ) >> 5));
        dyb = i16(dyb - (((D.camAlt) - (u16(D.ourAlt))) >> 5));
    }
    vx = i32(viewRotate(0, dx, dz, dyb));
    vy = i32(viewRotate(1, dx, dz, dyb));
    vzo = i32(viewRotate(2, dx, dz, dyb));
    if (vzo < 0) {
        if (D.byte_294b) {
            vx = i32(vx >> 1);
            vy = i32(vy >> 1);
        }
        if (((-vzo) >= vx) && (vx >= vzo)) {
            D.blipX = (idiv(vx << 8, vzo)) + 0xa0;
            D.blipY = idiv(vy << 8, vzo);
            D.blipY = D.blipY - (D.blipY >> 2);
            if (D.cockpitView) {
                D.blipY = D.blipY + ((D.byte_294b ? 0x3c : 0x34));
            } else {
                D.blipY = D.blipY + 0x64;
            }
            D.blipOff = vzo >> 3;
            if ((D.blipX < 0) || (D.blipX > 0x13f)) {
                D.lastBlipX = D.blipX;
                D.blipX = -1;
            }
            if ((D.blipY < 0) || (D.blipY > ((D.cockpitView ? 0x60 : 0xc7)))) {
                D.lastBlipX = D.blipX;
                D.blipX = -1;
            }
            return;
        }
    }
    D.blipX = -1;
}

export function viewRotate(row: number = 0, x: number = 0, z: number = 0, y: number = 0): number {
    row = i16(row);
    x = i16(x);
    z = i16(z);
    y = i16(y);
    let s: number = 0;
    s = i32(fixedMulQ14(D.viewMatrix[(0) * 3 + row], x));
    s = i32(s + fixedMulQ14(D.viewMatrix[(1) * 3 + row], y));
    s = i32(s + fixedMulQ14(D.viewMatrix[(2) * 3 + row], z));
    return s;
}

export function pointDepth(x1: number = 0, z1: number = 0, y1: number = 0, x2: number = 0, z2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    z1 = i16(z1);
    y1 = i16(y1);
    x2 = i16(x2);
    z2 = i16(z2);
    y2 = i16(y2);
    let sk: number = 0;
    let dz: number = 0;
    let dy: number = 0;
    let dx: number = 0;
    dz = i16(z1 - z2);
    dy = i16((y1 - y2) >> 5);
    dx = i16(x2 - x1);
    sk = i32(fixedMulQ14(D.word_4992, dx));
    sk = i32(sk + fixedMulQ14(D.word_4998, dy));
    sk = i32(sk + fixedMulQ14(D.word_499e, dz));
    D.blipOff = sk >> 3;
}

export function findTileTarget(x: number = 0, z: number = 0): number {
    x = i16(x);
    z = i16(z);
    let i: number = 0;
    if ((D.foundObject = findNearestTileObject((x) << 5, (0x8000 - z) << 5)) !== 0) {
        x = i16(at(TileObject, D.foundObject).x >> 5);
        z = i16(0x8000 - (i16(at(TileObject, D.foundObject).y >> 5)));
        for (i = i16(1); i < D.worldObjectCount; i = i16(i + 1)) {
            if ((D.worldObjects[i].x === x) && (D.worldObjects[i].z === z)) {
                return i16(i);
            }
        }
        D.worldObjects[0].x = x;
        D.worldObjects[0].z = z;
        D.worldObjects[0].name = at(TileObject, D.foundObject).id + 0x100;
        if (D.particleSource === 0) {
            D.particleSource = -1;
        }
        return i16(0);
    }
    return i16(-1);
}

export function shapeModel(shape: number = 0): number {
    shape = i16(shape);
    let pad1: number = 0;
    let pad2: number = 0;
    if (shape & 0x100) {
        return i16((shape & 0x8000) | D.shapeOffs[shape & 0x7f]);
    }
    return i16(shape);
}

export function sub_c6de(x: number = 0, y: number = 0): void {
    x = i16(x);
    y = i16(y);
    drv_19c(drv_250(x, y));
    sub_1001_051f();
    D.clipRect[1] = D.clipRect[2] = D.clipRect[0] = 0;
    D.clipRect[3] = 0x3c;
    sub_1001_06a0();
    D.clipRect[2] = 0;
    D.clipRect[1] = D.clipRect[0] = 0x4c;
    D.clipRect[3] = 0x3c;
    sub_1001_06a0();
    sub_1001_0504(3);
    drv_19c(0);
}

export function drawPuffs(x: number = 0, z: number = 0, a: number = 0, b: number = 0, c: number = 0, d: number = 0): void {
    x = i16(x);
    z = i16(z);
    a = i16(a);
    b = i16(b);
    c = i16(c);
    d = i16(d);
    let pz: number = 0;
    let i: number = 0;
    let px: number = 0;
    for (i = i16(0); i < 6; i = i16(i + 1)) {
        if (D.puffs[i].active && (D.puffs[i].frame < 6)) {
            px = i16(D.puffs[i].dx + x);
            pz = i16(D.puffs[i].dz + z);
            if ((abs(pz) > 0x4000) || (pz === (0x8000))) {
                pz = i16(0x8000 - pz);
                px = i16(px + 0x8000);
            }
            if (i < 4) {
                projectSceneObject((D.puffs[i].frame++) + 0x25, px, pz, a, b, c, d);
            } else {
                D.word_c040 = D.puffs[i].frame++;
                projectSceneObject(0x24, px, pz, a, b, c, d);
            }
        } else {
            D.puffs[i].dx = D.puffOffsets[sub_cb62(7)];
            D.puffs[i].dz = D.puffOffsets[sub_cb62(7)];
            D.puffs[i].frame = sub_cb62(2) + 1;
            D.puffs[i].active = 1;
        }
    }
}

export function drawParticles(x: number = 0, z: number = 0, y: number = 0): void {
    x = i16(x);
    z = i16(z);
    y = i16(y);
    let sf: number = 0;
    let i: number = 0;
    if (D.particleSource !== (-1)) {
        for (i = i16(0); i < 16; i = i16(i + 1)) {
            if (D.particles[i].a !== 0) {
                pointDepth(D.particles[i].a, D.particles[i].b, D.particles[i].c, x, z, y);
                if ((D.blipOff < 0) && (D.blipOff > (-0x100))) {
                    sf = i16(clampRange(sub_c8fa(D.particles[i].d, abs(idiv(0x200, D.blipOff))), 4, 0xff));
                    D.word_49c6 = ((D.particles[i].d & 0xe) >> 1) + (sf << 8);
                    drawObjectAtView(0x25, (u16(D.particles[i].a)) << 5, (u16(D.particles[i].b)) << 5, D.particles[i].c, 0, 0, 0, 1);
                }
            }
        }
    }
}

export function sub_c8fa(kind: number = 0, v: number = 0): number {
    kind = i16(kind);
    v = i16(v);
    switch (kind) {
    case 0:
        v = i16(v >> 1);
        break;
    case 1:
        v = i16((v >> 1) + (v >> 3));
        break;
    case 2:
        v = i16((v >> 1) + (v >> 2));
        break;
    case 3:
        v = i16((v >> 1) + ((v >> 3) + (v >> 2)));
        break;
    }
    return i16(v);
}

export function clampRange(value: number = 0, lo: number = 0, hi: number = 0): number {
    value = i16(value);
    lo = i16(lo);
    hi = i16(hi);
    if (hi < value) {
        return i16(hi);
    }
    if (lo > value) {
        return i16((value > (-0x4000) ? lo : hi));
    }
    return i16(value);
}

export function clampRange2(value: number = 0, lo: number = 0, hi: number = 0): number {
    value = i16(value);
    lo = i16(lo);
    hi = i16(hi);
    if (hi < value) {
        return i16(hi);
    }
    if (lo > value) {
        return i16(lo);
    }
    return i16(value);
}

export function sub_c987(dx: number = 0, dz: number = 0): number {
    dx = i16(dx);
    dz = i16(dz);
    let d: number = 0;
    dx = i16(abs(dx));
    dz = i16(abs(dz));
    if (dz < dx) {
        d = i32((dz >> 1) + (dx));
    } else {
        d = i32((dx >> 1) + (dz));
    }
    if (d > 0x7fff) {
        d = i32(0x7fff);
    }
    return i16(d);
}

export function sub_c9d6(x: number = 0, z: number = 0): number {
    x = i16(x);
    z = i16(z);
    let tg: number = 0;
    let swap: number = 0;
    let padb: number = 0;
    let numg: number = 0;
    let den: number = 0;
    let r: number = 0;
    if (x === 0) {
        if (z > 0) {
            return i16(0);
        }
        return i16(0x8000);
    }
    if (z === 0) {
        if (x > 0) {
            return i16(0x4000);
        }
        return i16(0xc000);
    }
    if (abs(x) > abs(z)) {
        numg = i32((abs(z)) << 14);
        den = i16(abs(x));
        swap = i16(1);
    } else {
        numg = i32((abs(x)) << 14);
        den = i16(abs(z));
        swap = i16(0);
    }
    tg = i16(idiv(numg, den));
    r = i16(((0x2800 - (((abs(0x1333 - tg)) * 0xb00) >> 14)) * (tg)) >> 14);
    if (x > 0) {
        if (z > 0) {
            if (swap) {
                return i16(0x4000 - r);
            }
            return i16(r);
        }
        if (swap) {
            return i16(r + 0x4000);
        }
        return i16(0x8000 - r);
    }
    if (z > 0) {
        if (swap) {
            return i16(r - 0x4000);
        }
        return i16(-r);
    }
    if (swap) {
        return i16(0xc000 - r);
    }
    return i16(r + 0x8000);
}

export function sub_caee(angle: number = 0, len: number = 0): number {
    angle = i16(angle);
    len = i16(len);
    return i16(fixedMulQ14(sub_109d_007c(angle), len));
}

export function sub_cb07(angle: number = 0, len: number = 0): number {
    angle = i16(angle);
    len = i16(len);
    return i16(sub_caee(angle + 0x4000, len));
}

export function sub_cb1b(a: number = 0): number {
    a = i16(a);
    if ((a & 0xff) >= 0x80) {
        a = i16((a & 0xff) - 0x100);
    } else {
        a = i16(a & 0xff);
    }
    return i16(a);
}

export function sub_cb39(a: number = 0): number {
    a = i16(a);
    if (a === 0) {
        return i16(0);
    }
    if (a > 0) {
        return i16(1);
    }
    return i16(-1);
}

export function sub_cb56(): void {
    srand(D.word_9514 = sub_1e60());
}

export function sub_cb62(n: number = 0): number {
    n = i16(n);
    return i16(((rand()) * n) >> 15);
}

export function sub_cb72(button: number = 0): number {
    button = i16(button);
    let v: number = 0;
    let pad: number = 0;
    v = i16((comm.commData.inputFlags & 1 ? drv_2eb(button) : 0));
    return i16(D.word_43be[button] + v);
}

export function playSound(sound: number = 0, priority: number = 0): void {
    sound = i16(sound);
    priority = i16(priority);
    if ((D.word_43be[2] <= priority) && ((D.word_c06e === 0) || (priority > 1))) {
        drv_313(sound);
    }
    restoreDriverMode();
}

export function restoreDriverMode(): void {
    if (((D.word_43be[2] !== 0) || (D.counter4Value === 0)) || (D.word_c06e !== 0)) {
        drv_313(0x19);
    } else {
        drv_313(0x18);
    }
}

export function setGameSpeed(): void {
    if (D.word_3660 > 15) {
        D.frameSyncWait = clampRange(((idiv(-120, D.word_3660)) + 9) >> 1, 1, 4);
    } else {
        D.frameSyncWait = 0;
    }
    D.word_3660 = clampRange(D.word_3660, 4 - D.word_3d7a, 15);
    D.gunRoundSlots = clampRange(D.word_3660 << 1, 3, 16);
    D.word_b286 = D.word_3660 * 250;
    D.word_9f64 = D.word_3660 * 200;
}

export function setLodDistances(): void {
    let i: number = 0;
    for (i = i16(0); i < 6; i = i16(i + 1)) {
        D.lodDist[i] = 0x20 << (D.detailLevel + i);
    }
    D.lodDist[6] = D.lodDist[4] + D.lodDist[5];
    D.lodDist[7] = clampRange(D.lodDist[5] << 1, 0x1000, 0x270f);
    D.lodDist[8] = (D.detailLevel + 1) * 0xd05;
}

export function sub_d7bb(): void {
    if (D.word_3d7a === 2) {
        D.word_3d7a = 1;
        D.word_3660 = D.word_3660 << 1;
        setGameSpeed();
    }
}

export function setWaypoint(i: number = 0, obj: number = 0): void {
    i = i16(i);
    obj = i16(obj);
    at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).x = D.worldObjects[obj].x;
    at(Point16, ptrAdd(D.worldBlock2E6C, (i) * 4)).y = D.worldObjects[obj].z;
}

export function openPic(name_: any = 0, mode: number = 0): number {
    mode = i16(mode);
    return i16(sub_1199_000c(name_, mode));
}

export function closePic(h: number = 0): number {
    h = i16(h);
    return i16(sub_1199_00c8(h));
}

export function drawPanelButton(ctx: any = 0, index: number = 0, lit: number = 0): void {
    index = i16(index);
    lit = i16(lit);
    let color: number = 0;
    let y2: number = 0;
    let x2: number = 0;
    let y: number = 0;
    let x: number = 0;
    let offe: number = 0;
    let onc: number = 0;
    let actived: number = 0;
    x = i16(D.panelButtons[index].x);
    y = i16(D.panelButtons[index].y);
    x2 = i16(x + D.panelButtons[index].w);
    y2 = i16(y + D.panelButtons[index].h);
    color = i16(D.panelButtons[index].color);
    if (lit) {
        offe = i16(0);
        onc = i16(1);
    } else {
        offe = i16(1);
        onc = i16(0);
    }
    actived = i16(onc);
    drv_1e7(ctx, x, y, x2, y2, D.buttonColors[(color) * 8 + offe], D.buttonColors[(color) * 8 + onc]);
    drv_1e7(ctx, x, y, x2, y2, D.buttonColors[(color) * 8 + offe + 2], D.buttonColors[(color) * 8 + onc + 2]);
    if (color === 4) {
        drv_1e7(ctx, x, y, x2, y2, D.buttonColors[(color) * 8 + offe + 4], D.buttonColors[(color) * 8 + onc + 4]);
        drv_1e7(ctx, x, y, x2, y2, D.buttonColors[(color) * 8 + offe + 6], D.buttonColors[(color) * 8 + onc + 6]);
    }
    D.panelButtons[index].active = actived;
}

export function drawPanelDigits(page: number = 0, field: number = 0, str: any = 0): void {
    page = i16(page);
    field = i16(field);
    let y: number = 0;
    let x: number = 0;
    let c: number = 0;
    let nb: number = 0;
    x = i16(D.digitFields[field].x);
    y = i16(D.digitFields[field].y);
    nb = i16(D.digitFields[field].len);
    while (((c = i16(peek_i8(((__t: any) => (str = ptrAdd(__t, +1), __t))(str), 0))) !== 0) && (((__t) => (nb = i16(__t - 1), __t))(nb))) {
        if ((c < 48) || (c > 57)) {
            c = i16(0);
        } else {
            c = i16(c - 48);
        }
        drv_1ec(2, D.digitGlyphX[c], 0x1f, page, x, y, 4, 7);
        x = i16(x + 5);
    }
}

export function setup3DTransform(vp: any = 0, camX: number = 0, camY: number = 0, camZ: number = 0, a: number = 0, b: number = 0, z: number = 0, scene: number = 0, sky: number = 0): void {
    camX = i16(camX);
    camY = i16(camY);
    camZ = i16(camZ);
    a = i16(a);
    b = i16(b);
    z = i16(z);
    scene = i16(scene);
    sky = i16(sky);
    setViewport(vp);
    glNewView(); // not in the original (glscene.ts)
    setViewAngles(camX, camY, camZ, sky);
    setViewPosition(a, b, z);
    if (scene) {
        D.posVisibleFlag = 0;
        D.modelSeg = D.shapesSeg;
        sub_11eb_0f9b();
        waitTick(); // while (byte_262a);
        // not in the original: the hi-res renderer records the sky (glscene.ts)
        skyPass.on = true;
        try { drawProjectionSphere(vp); } finally { skyPass.on = false; }
    }
    D.objMatrix[18] = 0;
}

export function rasterize3DWorld(): void {
    let pad: number = 0;
    let u: number = 0;
    let step: number = 0;
    drawQueuedObjects();
    drv_192();
    step = i16(D.word_4ea0 << 7);
    u = i16(step * 8);
    D.word_c04e = D.word_c04e + u;
    D.word_c04c = D.word_c04c + (u + step);
    memcpy(ptrAdd(D.objMatrix, (9) * 2), D.camMatrix, 0x12);
}

export function setViewport(vp: any = 0): void {
    let wa: number = 0;
    let h: number = 0;
    poke_i16(ADDR.word_7d50, (2) * 2, -36);
    poke_i16(ADDR.word_7d50, (4) * 2, poke_i16(ADDR.word_7d50, (3) * 2, 36));
    wa = i16((peek_i16(vp, (10) * 2) - peek_i16(vp, (9) * 2)) + 1);
    h = i16((peek_i16(vp, (8) * 2) - peek_i16(vp, (7) * 2)) + 1);
    D.viewCenterX = ((wa + 1) >> 1) - 1;
    D.viewCenterY = ((h + 1) >> 1) - 1;
    if (peek_i16(vp, (7) * 2) === 0) {
        D.viewCenterY = (D.cockpitView ? (D.byte_294b ? 0x3c : 0x34) : 100);
    }
    drv_25f(wa - 1);
    drv_19c(drv_250(peek_i16(vp, (9) * 2), peek_i16(vp, (7) * 2)));
    D.viewRect[0] = peek_i16(vp, (9) * 2);
    D.viewRect[1] = peek_i16(vp, (7) * 2);
    D.viewRect[2] = peek_i16(vp, (10) * 2);
    D.viewRect[3] = peek_i16(vp, (8) * 2);
    D.viewRect[4] = peek_i16(vp, (9) * 2) + D.viewCenterX;
    D.viewRect[5] = peek_i16(vp, (7) * 2) + D.viewCenterY;
    D.clipMaxX = wa - 1;
    D.clipMaxY = h - 1;
    D.pageSegs[4] = D.pageSegs[peek_i16(vp, (0) * 2)];
    D.lodTableA = ptrAdd(D.lodDist, (24) * 2);
    D.lodTableB = ptrAdd(D.lodDist, (40) * 2);
    if (D.byte_294b) {
        D.lodTableA = ptrAdd(D.lodDist, (32) * 2);
        D.lodTableB = ptrAdd(D.lodDist, (48) * 2);
    }
    if (D.cockpitView) {
        D.lodTableB = ptrAdd(D.lodTableB, ((16) * 2));
    }
}

export function setViewAngles(head: number = 0, pitch: number = 0, roll: number = 0, sky: number = 0): void {
    head = i16(head);
    pitch = i16(pitch);
    roll = i16(roll);
    sky = i16(sky);
    buildRotationMatrix(D.camMatrix, -head, -pitch, -roll);
    buildInverseRotationMatrix(-head, -pitch, roll, D.objMatrix);
    sub_11eb_000c(D.objMatrix, sky);
}

export function setViewPosition(x: number = 0, y: number = 0, z: number = 0): void {
    x = i16(x);
    y = i16(y);
    z = i16(z);
    D.viewPosX = x;
    D.viewPosY = y;
    D.viewPosZ = z;
}

export function drawGlideSlopeLights(page: number = 0): void {
    page = i16(page);
    let padi: number = 0;
    let right: number = 0;
    let gauge: number = 0;
    let height: number = 0;
    let lefth: number = 0;
    let top_: number = 0;
    if (D.showGlideLights) {
        if (D.byte_294b) {
            blitSprite(0x21, 0, 0x8d, 0, 0x36, 0x5b, 0);
            blitSprite(0xe9, 0, 0xc4, 0, 0x36, 0x5b, 0);
            lefth = i16(0x5f);
            top_ = i16(0x2b);
            right = i16(0xdb);
            height = i16(0x30);
            gauge = i16(0x55);
        } else {
            lefth = i16(0x2b);
            right = i16(0x110);
            height = i16(0x3a);
            gauge = i16(top_ = i16(0x21));
        }
        drv_1ec(2, 0x108, 0x21, page, lefth, top_, 6, height);
        drv_1ec(2, 0x10f, 0x21, page, right, top_, 6, height);
        if (D.glideSlope !== D.prevGlideSlope) {
            if (D.prevGlideSlope) {
                drv_1e7(D.mfdPage3, 0xfc, D.glideLights[D.prevGlideSlope - 1].y - 3, 0x103, (D.glideLights[D.prevGlideSlope - 1].h + D.glideLights[D.prevGlideSlope - 1].y) - 3, D.glideLights[D.prevGlideSlope - 1].color, 0x1e);
            }
            if (D.glideSlope) {
                drv_1e7(D.mfdPage3, 0xfc, D.glideLights[D.glideSlope - 1].y - 3, 0x103, (D.glideLights[D.glideSlope - 1].h + D.glideLights[D.glideSlope - 1].y) - 3, 0x1e, D.glideLights[D.glideSlope - 1].color);
            }
            D.prevGlideSlope = D.glideSlope;
        }
        drv_1ec(2, 0xfb, 0x43, page, gauge, 0x46, 0xa, 0x15);
    }
}

export function queueObject(shape: number = 0, x: number = 0, z: number = 0, alt: number = 0, p1: number = 0, p2: number = 0, p3: number = 0): void {
    shape = i16(shape);
    alt = i16(alt);
    p1 = i16(p1);
    p2 = i16(p2);
    p3 = i16(p3);
    let dya: number = 0;
    let dz: number = 0;
    let dxb: number = 0;
    let shift: number = 0;
    let c: number = 0;
    let b: number = 0;
    let a: number = 0;
    dxb = i32(x - D.startX);
    dz = i32((z + D.startZ) - 0x1000000);
    dya = i16(alt - D.ourAlt);
    if (D.keyFlags & 0x80) {
        dxb = i32((dxb - D.camX) + D.startX);
        dz = i32((dz - D.startZ) + D.camZ);
        dya = i16((dya - D.camAlt) + D.ourAlt);
    }
    shift = i16((D.byte_294b ? -2 : -3));
    dz = i32(dz >> (-shift));
    dya = i16(dya >> (-shift));
    if ((abs(dxb = i32(dxb >> (-shift))) < 0x7fff) && (abs(dz) < 0x7fff)) {
        setViewPosition(0, 0, -dya);
        D.curLod = 1;
        a = i16(i16(dxb));
        b = i16(-(i16(dz)));
        c = i16((alt ? 1 : 0));
        D.objRelX = a - D.viewPosX;
        D.objRelY = b - D.viewPosY;
        D.objRelZ = c - D.viewPosZ;
        D.objRenderMode = 2;
        if (!transformAndCullObject(D.objRelX, D.objRelY, D.objRelZ)) {
            D.objShape = shape;
            poke_i16(ADDR.objRelZ, (1) * 2, p1);
            poke_i16(ADDR.objRelZ, (2) * 2, p2);
            poke_i16(ADDR.objRelZ, (3) * 2, p3);
            insertDrawEntry();
        }
    }
}

export function insertDrawEntry(): void {
    let j: number = 0;
    let i: number = 0;
    let e: any = 0;
    if (D.drawCount === 50) {
        e = D.sortedDraw[0];
        for (i = i16(1); i < 50; i = i16(i + 1)) {
            D.sortedDraw[i - 1] = D.sortedDraw[i];
        }
        --D.drawCount;
    } else {
        // a near pointer (sortedDraw holds them)
        e = ADDR.drawEntries + D.drawCount * DrawEntry.SIZE;
    }
    at(DrawEntry, e).depth = D.objDepth >>> ((4 - D.curLod) << 1);
    glFog.entryLod.set(e, D.curLod); // not in the original: the WebGL view's fog
    reliefState.entry.set(e, reliefState.cur); // not in the original: relief (vg3dx.ts)
    if ((D.curLod === 2) && (D.objRenderMode === 5)) {
        at(DrawEntry, e).depth = at(DrawEntry, e).depth + 0x200000;
    }
    at(DrawEntry, e).lod = u8(sub_1088_0120());
    at(DrawEntry, e).f6 = D.word_49c6;
    at(DrawEntry, e).shape = D.objShape;
    at(DrawEntry, e).relX = D.objRelX;
    at(DrawEntry, e).relY = D.objRelY;
    at(DrawEntry, e).relZ = D.objRelZ;
    at(DrawEntry, e).p1 = peek_i16(ADDR.objRelZ, (1) * 2);
    at(DrawEntry, e).p2 = peek_i16(ADDR.objRelZ, (2) * 2);
    at(DrawEntry, e).p3 = peek_i16(ADDR.objRelZ, (3) * 2);
    for (i = i16(D.drawCount - 1); i > (-1); i = i16(i - 1)) {
        if (at(DrawEntry, D.sortedDraw[i]).depth > at(DrawEntry, e).depth) {
            break;
        }
    }
    for (j = i16(D.drawCount - 1); j > i; j = i16(j - 1)) {
        D.sortedDraw[j + 1] = D.sortedDraw[j];
    }
    D.sortedDraw[i + 1] = e;
    ++D.drawCount;
}

export function drawQueuedObjects(): void {
    let pad2e: number = 0;
    let firstd: number = 0;
    let second: number = 0;
    let alth: number = 0;
    let pad1c: number = 0;
    let i: number = 0;
    let e: any = 0;
    let flagf: number = 0;
    for (i = i16(0); i < D.drawCount; i = i16(i + 1)) {
        e = D.sortedDraw[i];
        D.word_c042 = D.word_c044 = (at(DrawEntry, e).shape & 0x8000 ? (D.word_c030 = 1, 0) : (D.word_c030 = 0, D.word_9874));
        if (at(DrawEntry, e).shape & 0x400) {
            drawMapSprite(at(DrawEntry, e).p1, at(DrawEntry, e).p2, at(DrawEntry, e).p3, at(DrawEntry, e).shape & 7);
            continue;
        }
        D.objShade = u8(at(DrawEntry, e).lod);
        glFog.scale = 4 ** ((glFog.entryLod.get(e) ?? 4) - 4); // not in the original: the WebGL view's fog
        D.objShape = at(DrawEntry, e).shape & 0x7fff;
        // not in the original: wide roads and rivers know the grid of a queued terrain shape
        setRoadContext(D.objShape >> 8 === 1 ? glFog.entryLod.get(e) ?? 0 : 0);
        D.objRelX = at(DrawEntry, e).relX;
        D.objRelY = at(DrawEntry, e).relY;
        D.objRelZ = at(DrawEntry, e).relZ;
        poke_i16(ADDR.objRelZ, (1) * 2, at(DrawEntry, e).p1);
        poke_i16(ADDR.objRelZ, (2) * 2, at(DrawEntry, e).p2);
        poke_i16(ADDR.objRelZ, (3) * 2, at(DrawEntry, e).p3);
        D.modelSeg = D.shapeSegs[u8(D.objShape >> 8)];
        if (!(D.objShape & 0xff00)) {
            poke_i16(ADDR.word_c030, (4) * 2, poke_i16(ADDR.word_c030, (5) * 2, poke_i16(ADDR.word_c030, (6) * 2, poke_i16(ADDR.word_c030, (7) * 2, poke_i16(ADDR.word_c044, (1) * 2, poke_i16(ADDR.word_c044, (2) * 2, poke_i16(ADDR.word_c044, (3) * 2, 0)))))));
            if (at(DrawEntry, e).f6 & 3) {
                poke_i16(ADDR.word_c044, (1) * 2, 1);
            }
            switch (D.objShape) {
            case 1:
            case 10:
            case 15:
                poke_i16(ADDR.word_c044, (3) * 2, 1);
                break;
            case 0x18:
                if (peek_i16(ADDR.lockStrength, (1) * 2)) {
                    firstd = i16(0x21);
                    second = i16(0x22);
                    poke_i16(ADDR.word_c030, (4) * 2, 1);
                    poke_i16(ADDR.word_c030, (5) * 2, peek_i16(ADDR.lockStrength, (1) * 2) - 1);
                    objectMatrixFromAngles();
                    alth = i16(D.ourAlt);
                    if ((i16(D.worldObjects[D.approachObject].flags)) & 0x200) {
                        alth = i16(alth - 0x80);
                    }
                    if ((D.ourSpeed && (!alth)) && (D.statusFlags & 8)) {
                        poke_i16(ADDR.word_c030, (6) * 2, 1);
                        flagf = i16(((fixedMulQ14(D.objRelY, D.objMatrix[8]) + (fixedMulQ14(D.objRelZ, D.objMatrix[7]) + fixedMulQ14(D.objRelX, D.objMatrix[6]))) < 0 ? 1 : 0));
                    }
                    if ((fixedMulQ14(D.objRelY, D.objMatrix[5]) + (fixedMulQ14(D.objRelZ, D.objMatrix[4]) + fixedMulQ14(D.objRelX, D.objMatrix[3]))) < 0) {
                        firstd = i16(0x22);
                        second = i16(0x21);
                    }
                } else {
                    D.objShape = 0x1f;
                }
                if (D.word_98d8) {
                    poke_i16(ADDR.word_c030, (7) * 2, D.word_98d8);
                }
                break;
            default:
                if (D.objRelZ && (!(at(DrawEntry, e).f6 & 0x20))) {
                    poke_i16(ADDR.word_c044, (2) * 2, 1);
                }
            }
        }
        buildInverseRotationMatrix(-peek_i16(ADDR.objRelZ, (1) * 2), -peek_i16(ADDR.objRelZ, (2) * 2), peek_i16(ADDR.objRelZ, (3) * 2), D.objMatrix);
        transposeObjMatrix();
        if (D.objShape === 0x18) {
            if (peek_i16(ADDR.word_c030, (6) * 2) && flagf) {
                drawFlatShape(0x23, D.objRelX, D.objRelZ, -D.objRelY, D.objMatrix, D.mapCamera);
            }
            drawFlatShape(firstd, D.objRelX, D.objRelZ, -D.objRelY, D.objMatrix, D.mapCamera);
            drawFlatShape(second, D.objRelX, D.objRelZ, -D.objRelY, D.objMatrix, D.mapCamera);
            if (peek_i16(ADDR.word_c030, (6) * 2) && (!flagf)) {
                drawFlatShape(0x23, D.objRelX, D.objRelZ, -D.objRelY, D.objMatrix, D.mapCamera);
            }
        } else {
            reliefState.cur = reliefState.entry.get(e) ?? null; // not in the original: relief (vg3dx.ts)
            drawFlatShape(u8(D.objShape), D.objRelX, D.objRelZ, -D.objRelY, D.objMatrix, D.mapCamera);
            reliefState.cur = null;
            if (D.objShape < 0x100) {
                if (D.objShape === 0x25) {
                    if (!(peek_i16(D.projPtr, (1) * 2) & 0x8080)) {
                        drawAltSprite(peek_i16(D.projPtr, (0) * 2) - 0xa9, peek_i16(D.projPtr, (2) * 2) - 0x6e, u8(at(DrawEntry, e).f6 >> 8), at(DrawEntry, e).f6 & 7);
                    }
                } else if (D.objShape > 0x25) {
                    if (!(peek_i16(D.projPtr, (1) * 2) & 0x8080)) {
                        drawAltSprite(peek_i16(D.projPtr, (0) * 2) - 0xa9, peek_i16(D.projPtr, (2) * 2) - 0x6e, D.word_4ea2[D.objShape - 0x25], (D.objShape - 0x25) + 2);
                    }
                }
            }
        }
    }
    glFog.scale = -1;
    setRoadContext(0);
}

export function buildRotationMatrix(m: any = 0, head: number = 0, pitch: number = 0, roll: number = 0): void {
    head = i16(head);
    pitch = i16(pitch);
    roll = i16(roll);
    let t: number = 0;
    D.trigCosA = sub_109d_007c(head);
    D.trigSinA = sub_109d_006c(head);
    D.sphereRadius = sub_109d_007c(pitch);
    D.sphereDistZ = sub_109d_006c(pitch);
    D.spherePitch = sub_109d_007c(roll);
    D.sphereRoll = sub_109d_006c(roll);
    t = i16(fixedMulQ14(D.trigSinA, D.sphereRoll));
    t = i16(t + fixedMulQ14(D.trigCosA, fixedMulQ14(D.sphereRadius, D.spherePitch)));
    poke_i16(m, (0) * 2, t);
    t = i16(fixedMulQ14(D.trigSinA, D.spherePitch));
    poke_i16(m, (1) * 2, fixedMulQ14(D.trigCosA, fixedMulQ14(D.sphereRadius, D.sphereRoll)) - t);
    poke_i16(m, (2) * 2, fixedMulQ14(D.trigCosA, D.sphereDistZ));
    poke_i16(m, (3) * 2, fixedMulQ14(D.spherePitch, D.sphereDistZ));
    poke_i16(m, (4) * 2, fixedMulQ14(D.sphereRoll, D.sphereDistZ));
    poke_i16(m, (5) * 2, -D.sphereRadius);
    t = i16(fixedMulQ14(D.trigCosA, D.sphereRoll));
    poke_i16(m, (6) * 2, fixedMulQ14(D.trigSinA, fixedMulQ14(D.sphereRadius, D.spherePitch)) - t);
    t = i16(fixedMulQ14(D.trigSinA, fixedMulQ14(D.sphereRadius, D.sphereRoll)));
    t = i16(t + fixedMulQ14(D.spherePitch, D.trigCosA));
    poke_i16(m, (7) * 2, t);
    poke_i16(m, (8) * 2, fixedMulQ14(D.trigSinA, D.sphereDistZ));
}

export function objectMatrixFromAngles(): void {
    let t: number = 0;
    D.trigCosA = sub_109d_007c(peek_i16(ADDR.objRelZ, (1) * 2));
    D.trigSinA = sub_109d_006c(peek_i16(ADDR.objRelZ, (1) * 2));
    D.sphereRadius = sub_109d_007c(peek_i16(ADDR.objRelZ, (2) * 2));
    D.sphereDistZ = sub_109d_006c(peek_i16(ADDR.objRelZ, (2) * 2));
    D.spherePitch = sub_109d_007c(peek_i16(ADDR.objRelZ, (3) * 2));
    D.sphereRoll = sub_109d_006c(peek_i16(ADDR.objRelZ, (3) * 2));
    t = i16(fixedMulQ14(D.trigCosA, fixedMulQ14(D.sphereRadius, D.spherePitch)));
    D.objMatrix[0] = fixedMulQ14(D.trigSinA, D.sphereRoll) - t;
    t = i16(fixedMulQ14(D.trigSinA, D.spherePitch));
    t = i16(t + fixedMulQ14(D.trigCosA, fixedMulQ14(D.sphereRadius, D.sphereRoll)));
    D.objMatrix[3] = t;
    D.objMatrix[6] = -fixedMulQ14(D.trigCosA, D.sphereDistZ);
    D.objMatrix[1] = -fixedMulQ14(D.spherePitch, D.sphereDistZ);
    D.objMatrix[4] = fixedMulQ14(D.sphereRoll, D.sphereDistZ);
    D.objMatrix[7] = D.sphereRadius;
    t = i16(fixedMulQ14(D.trigCosA, D.sphereRoll));
    t = i16(t + fixedMulQ14(D.trigSinA, fixedMulQ14(D.sphereRadius, D.spherePitch)));
    D.objMatrix[2] = t;
    t = i16(fixedMulQ14(D.trigSinA, fixedMulQ14(D.sphereRadius, D.sphereRoll)));
    D.objMatrix[5] = fixedMulQ14(D.spherePitch, D.trigCosA) - t;
    D.objMatrix[8] = fixedMulQ14(D.trigSinA, D.sphereDistZ);
}

export function transposeObjMatrix(): void {
    let t: number = 0;
    t = i16(D.objMatrix[1]);
    D.objMatrix[1] = D.objMatrix[3];
    D.objMatrix[3] = t;
    t = i16(D.objMatrix[2]);
    D.objMatrix[2] = D.objMatrix[6];
    D.objMatrix[6] = t;
    t = i16(D.objMatrix[5]);
    D.objMatrix[5] = D.objMatrix[7];
    D.objMatrix[7] = t;
}

export function multiplyMatrix3x3(a: any = 0, b: any = 0, out: any = 0): void {
    poke_i16(out, (0) * 2, (fixedMulQ14(peek_i16(a, (0) * 2), peek_i16(b, (0) * 2)) + fixedMulQ14(peek_i16(a, (1) * 2), peek_i16(b, (3) * 2))) + fixedMulQ14(peek_i16(a, (2) * 2), peek_i16(b, (6) * 2)));
    poke_i16(out, (1) * 2, (fixedMulQ14(peek_i16(a, (0) * 2), peek_i16(b, (1) * 2)) + fixedMulQ14(peek_i16(a, (1) * 2), peek_i16(b, (4) * 2))) + fixedMulQ14(peek_i16(a, (2) * 2), peek_i16(b, (7) * 2)));
    poke_i16(out, (2) * 2, (fixedMulQ14(peek_i16(a, (0) * 2), peek_i16(b, (2) * 2)) + fixedMulQ14(peek_i16(a, (1) * 2), peek_i16(b, (5) * 2))) + fixedMulQ14(peek_i16(a, (2) * 2), peek_i16(b, (8) * 2)));
    poke_i16(out, (3) * 2, (fixedMulQ14(peek_i16(a, (3) * 2), peek_i16(b, (0) * 2)) + fixedMulQ14(peek_i16(a, (4) * 2), peek_i16(b, (3) * 2))) + fixedMulQ14(peek_i16(a, (5) * 2), peek_i16(b, (6) * 2)));
    poke_i16(out, (4) * 2, (fixedMulQ14(peek_i16(a, (3) * 2), peek_i16(b, (1) * 2)) + fixedMulQ14(peek_i16(a, (4) * 2), peek_i16(b, (4) * 2))) + fixedMulQ14(peek_i16(a, (5) * 2), peek_i16(b, (7) * 2)));
    poke_i16(out, (5) * 2, (fixedMulQ14(peek_i16(a, (3) * 2), peek_i16(b, (2) * 2)) + fixedMulQ14(peek_i16(a, (4) * 2), peek_i16(b, (5) * 2))) + fixedMulQ14(peek_i16(a, (5) * 2), peek_i16(b, (8) * 2)));
    poke_i16(out, (6) * 2, (fixedMulQ14(peek_i16(a, (6) * 2), peek_i16(b, (0) * 2)) + fixedMulQ14(peek_i16(a, (7) * 2), peek_i16(b, (3) * 2))) + fixedMulQ14(peek_i16(a, (8) * 2), peek_i16(b, (6) * 2)));
    poke_i16(out, (7) * 2, (fixedMulQ14(peek_i16(a, (6) * 2), peek_i16(b, (1) * 2)) + fixedMulQ14(peek_i16(a, (7) * 2), peek_i16(b, (4) * 2))) + fixedMulQ14(peek_i16(a, (8) * 2), peek_i16(b, (7) * 2)));
    poke_i16(out, (8) * 2, (fixedMulQ14(peek_i16(a, (6) * 2), peek_i16(b, (2) * 2)) + fixedMulQ14(peek_i16(a, (7) * 2), peek_i16(b, (5) * 2))) + fixedMulQ14(peek_i16(a, (8) * 2), peek_i16(b, (8) * 2)));
}

/** A whole file in a DOS memory block (read with INT 21h in 64 KB pieces in the original); returns its segment, 0 on failure. */
export function loadFile(name_: any = 0): number {
    D.speechSize = D.speechSizeHi = 0;
    const data = readGameFile(name_);
    if (!data) return 0;
    const parash = (data.length + 15) >>> 4;
    if (parash > drv_214()) return 0;
    const seg = allocParas(parash);
    if (!seg) return 0;
    conv.set(data, seg * 16);
    // *(long *)&speechSize = size
    D.speechSize = data.length & 0xffff;
    D.speechSizeHi = data.length >>> 16;
    return i16(seg);
}

export function updateTargetLock(): void {
    let pei = new Int8Array(6);
    let best: number = 0;
    let pd = new Int8Array(6);
    let farvd: number = 0;
    let pc: number = 0;
    let ih: number = 0;
    let minRange: number = 0;
    let alt: number = 0;
    let shadowk: number = 0;
    let pbo = new Int8Array(12);
    let bestRangef: number = 0;
    let pa = new Int8Array(12);
    if (D.keyFlags === 0x8b) {
        D.word_49c6 = D.radarCover[(((u16(D.ourZ)) >> 11) << 4) + ((u16(D.ourX)) >> 11)] & 3;
        drawObjectAt(0x18, D.startX, 0x1000000 - D.startZ, D.ourAlt + 0x10, D.ourHead, D.ourPitch, D.ourRoll, 4);
    }
    if (peek_i16(ADDR.word_b28c, (1) * 2)) {
        poke_i16(ADDR.word_b28c, (1) * 2, peek_i16(ADDR.word_b28c, (1) * 2) - 1);
    }
    if (((((D.word_3d66 & 0x80) && ((D.word_dfdc === 0x13) || (D.word_dfdc === 0x19))) && (!peek_i16(ADDR.word_b28c, (1) * 2))) && (D.word_e2fe !== 1)) && (!(D.keyFlags & 0x80))) {
        best = i16(-1);
        bestRangef = i16(100 << (6 - D.nightMission));
        if (D.word_3d66 !== (-1)) {
            minRange = i16(objectRange(ih = i16(D.word_3d66 - 0x80)) - 1);
            if (abs((D.viewDirection - D.targetBearing) + D.ourHead) > 0x2000) {
                minRange = i16(0);
            }
        } else {
            minRange = i16(0);
        }
        for (ih = i16(0); ih < D.worldObjectCount; ih = i16(ih + 1)) {
            objectRange(ih);
            if ((abs((D.viewDirection - D.targetBearing) + D.ourHead) < 0x2000) || ((!D.word_e2fe) && (minRange > 0))) {
                if (((((((ih - D.word_3d66) !== (-0x80)) && (!((i16(D.worldObjects[ih].flags)) & 0x80))) && (D.targetRange < bestRangef)) && (D.targetRange > minRange)) && ((D.word_e2fe === 2) || (((i16(D.worldObjects[ih].flags)) & 0x501) > 1))) && (ih || ((D.worldObjects[0].x && D.worldObjects[0].z) && D.worldObjects[0].name))) {
                    best = i16(ih);
                    bestRangef = i16(D.targetRange);
                }
            }
        }
        if (best & 0x80) {
            if (D.word_3d66 === (-1)) {
                poke_i16(ADDR.word_b28c, (1) * 2, 4);
            } else {
                D.word_3d66 = -1;
            }
        } else {
            D.word_3d66 = best;
        }
    }
    for (ih = i16(0); ih < 16; ih = i16(ih + 1)) {
        if (D.particles[ih].a) {
            projectPoint(D.particles[ih].a, D.particles[ih].b, D.particles[ih].c);
            if (((D.blipX !== (-1)) && (D.blipOff < 0)) && (D.blipOff > (-0x100))) {
                queueObject(((D.particles[ih].d & 0xe) >> 1) + 0x400, (u16(D.particles[ih].a)) << 5, (u16(D.particles[ih].b)) << 5, D.particles[ih].c, D.blipX, D.blipY, sub_c8fa(D.particles[ih].d, abs(idiv(0x100, D.blipOff))));
            }
        }
    }
    bestRangef = i16(0x4b << (6 - D.nightMission));
    if (D.cockpitView && ((u16(D.ourAlt + D.word_98f2)) > 0x5dc)) {
        farvd = i16(1);
    } else {
        farvd = i16(0);
    }
    if ((D.word_3d64 & 0x80) && (D.word_3d64 !== (-1))) {
        ih = i16(D.word_3d64 - 0x80);
        minRange = i16(measureTarget(D.aircraft[ih].x, D.aircraft[ih].z, 1));
        if (abs((D.viewDirection - D.targetBearing) + D.ourHead) > 0x2000) {
            minRange = i16(0);
        }
    } else {
        minRange = i16(0);
    }
    best = i16(-1);
    for (ih = i16(0); ih < D.aircraftCount; ih = i16(ih + 1)) {
        D.word_49c6 = 0;
        if (!(D.aircraft[ih].flags & 2)) {
            continue;
        }
        if (aircraftRange(ih) >= 0x12c0) {
            continue;
        }
        if (((((((D.word_3d64 & 0x80) || (D.targetRange < 0x100)) && (D.targetRange < bestRangef)) && (D.targetRange > minRange)) && (!(D.keyFlags & 0x80))) && (!(D.aircraft[ih].flags & 0x20))) && D.aircraft[ih].speed) {
            measureTarget(D.aircraft[ih].x, D.aircraft[ih].z, 1);
            if (abs((D.viewDirection - D.targetBearing) + D.ourHead) < 0x2000) {
                bestRangef = i16(D.targetRange);
                best = i16(ih);
            }
        }
        projectPoint(D.aircraft[ih].x, D.aircraft[ih].z, D.aircraft[ih].alt);
        if ((D.blipOff >= 0) || (D.blipX === (-1))) {
            continue;
        }
        D.blipOff = D.blipOff >> farvd;
        if (D.blipOff <= (-0x20)) {
            setMfdColor(0xf);
            drawMfdLine(D.blipX, D.blipY, D.blipX, D.blipY);
            continue;
        }
        if ((D.aircraft[ih].alt < 999) && (!D.nightMission)) {
            shadowk = i16(0);
            if ((((i16(D.worldObjects[D.approachObject].flags)) & 0x200) && (abs(D.aircraft[ih].x - D.worldObjects[D.approachObject].x) < (D.word_9900 >> 5))) && (abs(D.aircraft[ih].z - D.worldObjects[D.approachObject].z) < (D.word_9b06 >> 5))) {
                shadowk = i16(0x80);
            }
            if ((D.ourAlt !== 0x80) || (shadowk === 0x80)) {
                drawObjectAt(4, D.aircraft[ih].lx, D.aircraft[ih].lz, shadowk, D.aircraft[ih].heading, 0, 0, 4 - sub_cb39(farvd));
            }
        }
        sub_bcd7(ih);
        if (D.aircraft[ih].flags & 0x20) {
            D.word_49c6 = D.word_49c6 | 0x20;
        }
        alt = i16(D.aircraft[ih].alt);
        if (!(D.keyFlags & 0x80)) {
            alt = i16(alt - 0x10);
        }
        drawObjectAt(peek_i16(D.aircraftTypes[D.aircraft[ih].type].unk1a, ((D.blipOff > (-0x10) ? 0 : 1)) * 2), D.aircraft[ih].lx, D.aircraft[ih].lz, alt, D.aircraft[ih].heading, D.aircraft[ih].unk12, D.aircraft[ih].unk14, 4 - farvd);
    }
    D.word_49c6 = 0;
    if (best !== (-1)) {
        D.word_3d64 = best;
    }
    if (D.word_3d64 & 0x80) {
        D.word_3d64 = -1;
    }
    for (ih = i16(0); ih < 12; ih = i16(ih + 1)) {
        if (!D.missiles[ih].time) {
            continue;
        }
        projectPoint(D.missiles[ih].x, D.missiles[ih].z, D.missiles[ih].y);
        if (D.blipX === (-1)) {
            continue;
        }
        if (D.blipOff <= (-0x20)) {
            setMfdColor((ih < 8 ? 0x29 : 0xd));
            drawMfdLine(D.blipX, D.blipY, D.blipX, D.blipY);
            continue;
        }
        drawObjectAt(i16(D.missileTypes[D.missiles[ih].type].unk10[0]), (u16(D.missiles[ih].x)) << 5, (u16(D.missiles[ih].z)) << 5, D.missiles[ih].y, D.missiles[ih].heading, D.missiles[ih].pitch, D.missiles[ih].unkC + 0x2000, 3 - sub_cb39(farvd));
    }
    if (D.word_c602 > 0) {
        projectPoint(D.explosionX, D.explosionZ, D.word_c602);
        if ((D.blipOff < 0) && (D.blipOff > (-0x100))) {
            drawObjectAt(0xb, (u16(D.explosionX)) << 5, (u16(D.explosionZ)) << 5, D.word_c602, 0, 0, 0, (D.word_b756 > 0 ? 6 : 5));
        }
    }
    if (((D.keyFlags & 0x80) && (D.keyFlags !== 0x8b)) && (!((D.ourAlt === 0) && D.word_c06e))) {
        D.word_49c6 = D.radarCover[(((u16(D.ourZ)) >> 11) << 4) + ((u16(D.ourX)) >> 11)] & 3;
        drawObjectAt(0x18, D.startX, 0x1000000 - D.startZ, D.ourAlt + 0x10, D.ourHead, D.ourPitch, D.ourRoll, 4);
        if (((u16(D.ourAlt)) < 1000) && (!D.nightMission)) {
            drawObjectAt(0x11, D.startX, 0x1000000 - D.startZ, D.word_c0a2, D.ourHead, 0, 0, 4);
        }
    }
}

export function drawTargetView(shape: number = 0, x: number = 0, z: number = 0, alt: number = 0, head: number = 0, pitch: number = 0, roll: number = 0, mode: number = 0, zoom: number = 0): void {
    shape = i16(shape);
    x = i16(x);
    z = i16(z);
    alt = i16(alt);
    head = i16(head);
    pitch = i16(pitch);
    roll = i16(roll);
    mode = i16(mode);
    zoom = i16(zoom);
    let tmpl: number = 0;
    let lzg: number = 0;
    let p58 = new Int16Array(2);
    let rya: number = 0;
    let p52e = new Int16Array(2);
    let rz: number = 0;
    let p46: number = 0;
    let rx: number = 0;
    let p42: number = 0;
    let hdistj: number = 0;
    let skyColor: number = 0;
    let p36k: number = 0;
    let saved294b: number = 0;
    let rangeg: number = 0;
    let colorIdx: number = 0;
    let pitchAnglee: number = 0;
    let categoryf: number = 0;
    let modelc: number = 0;
    let p22: number = 0;
    let dist: number = 0;
    let t12k: number = 0;
    let bearingj: number = 0;
    let horizonY: number = 0;
    let savedTiltb: number = 0;
    let savedRollf: number = 0;
    let p8j: number = 0;
    let saved348: number = 0;
    let savedRadiusf: number = 0;
    let savedDistZ: number = 0;
    D.word_9d08 = 1;
    modelc = i16(shapeModel(shape));
    D.word_4362 = shape & 0x7f;
    colorIdx = u8(((shape & 0x100 ? D.shapeColorA[D.word_4362] : D.stfltColorA[D.word_4362])) & 7);
    rangeg = i16(D.zoomRanges[colorIdx]);
    D.zoomText[0] = 56 - colorIdx;
    if (!(u8(z | x))) {
        rangeg = i16(rangeg << 1);
    }
    if ((mode === 1) && (zoom === 1)) {
        rangeg = i16(rangeg >> 1);
    }
    if (!D.adiPage) {
        poke_i16(D.altViewParams, (0) * 2, 0);
    } else {
        poke_i16(D.altViewParams, (0) * 2, 1);
    }
    D.word_e554 = mode;
    if (mode === 4) {
        D.word_ded4 = D.missiles[D.lastMissile].heading;
        D.camPitch = D.missiles[D.lastMissile].pitch;
        D.viewX = (u16(D.missiles[D.lastMissile].x)) << 5;
        D.viewZ = 0x100000 - ((u16(D.missiles[D.lastMissile].z)) << 5);
        D.viewAlt = D.missiles[D.lastMissile].y;
    }
    // goto placed (mode 4: the missile's own position)
    if (mode !== 4) {
    if (mode < 2) {
        D.camRoll = 0;
        rx = i16(x - D.ourX);
        rz = i16(z - D.ourZ);
        rya = i16((alt - D.ourAlt) >> 5);
        bearingj = i16(sub_c9d6(rx, -rz));
        pitchAnglee = i16(sub_c9d6(rya, sub_c987(rx, rz)));
        D.word_c576 = dist = i16(sub_c987(rya, sub_c987(rx, rz)));
        D.camRange = (dist >> 4) + 0x190;
        D.camScale = idiv(D.camRange << 5, dist + 1);
        dist = i16(D.camRange << 2);
        D.word_ded4 = bearingj;
        D.camPitch = pitchAnglee;
        hdistj = i16(sub_cb07(pitchAnglee, dist));
        D.extraScaleShift = 0;
        if (zoom < 0) {
            D.extraScaleShift = zoom + 2;
            zoom = i16(0);
        }
        rx = i16(sub_caee(bearingj, hdistj) >> zoom);
        rz = i16((-sub_cb07(bearingj, hdistj)) >> zoom);
        rya = i16(sub_caee(pitchAnglee, dist) >> zoom);
    } else {
        rx = i16((x - D.ourX) << 4);
        rz = i16((z - D.ourZ) << 4);
        rya = i16((alt - D.ourAlt) >> 1);
        D.word_ded4 = D.ourHead;
        D.camPitch = D.word_98ce;
        D.camRoll = D.ourRoll;
        D.camScale = 0x20;
        D.extraScaleShift = 2;
    }
    horizonY = i16((i16((u32((D.camPitch >> 2) * D.camScale)) >>> 5)) + 0x8b);
    if ((horizonY < 0x6e) || (D.camPitch < (-0x1800))) {
        horizonY = i16(0x6e);
    }
    if ((horizonY > 0xa9) || (D.camPitch > 0x1800)) {
        horizonY = i16(0xa9);
    }
    skyColor = i16(0x78);
    categoryf = i16(i8(D.shapeTargetCategory[shape & 0x7f]));
    if (categoryf & 0x10) {
        skyColor = i16(8);
    }
    if (((((categoryf & 0xf) === 0xc) || ((categoryf & 0xf) === 0xd)) || ((categoryf & 0xf) === 9)) || ((categoryf & 0xf) === 0xb)) {
        skyColor = i16(0xfc);
    }
    if (((u16(D.word_c576)) < (u16(rangeg))) || (mode === 3)) {
        D.viewX = D.camX;
        D.viewZ = D.camZ;
        D.viewAlt = D.camAlt;
    } else {
        lzg = i32((u16(z)) << 5);
        t12k = i16(sub_cb07(D.camPitch, rangeg << 5));
        tmpl = i32(sub_caee(D.word_ded4, t12k));
        D.viewX = ((u16(x)) << 5) - tmpl;
        D.viewZ = (0x100000 - sub_cb07(D.word_ded4, t12k)) - lzg;
        D.viewAlt = u16(alt - sub_caee(D.camPitch, rangeg << 5));
    }
    }
    if ((abs(D.camPitch) > 0x4000) || (D.camPitch === (0x8000))) {
        D.camPitch = 0x8000 - D.camPitch;
        D.word_ded4 = D.word_ded4 + 0x8000;
    }
    D.viewAlt = ((i32(D.viewAlt)) < 0x10 ? 0x10 : i32(D.viewAlt));
    saved294b = u8(D.byte_294b);
    D.byte_294b = 0;
    if (D.word_43b2) {
        D.word_7d50 = 0x8160;
    } else {
        D.word_7d50 = 0x7f60;
    }
    if (D.detailLevel < 3) {
        D.word_7d50 = 0x8360;
        poke_i16(D.altViewParams, (2) * 2, 0x88);
        sub_1001_024c(D.altViewParams, 0xa9, 0x6e, 0xf5, 0xa9);
    }
    if ((!peek_i16(ADDR.word_348, (1) * 2)) && (mode !== 4)) {
        if (mode) {
            poke_i16(D.altViewParams, (2) * 2, 0x88);
            if (horizonY !== 0x6e) {
                if (D.detailLevel === 3) {
                    drawGroundBands(horizonY);
                } else {
                    sub_1001_024c(D.altViewParams, 0xa9, 0x6e, 0xf5, horizonY);
                }
            }
            poke_i16(D.altViewParams, (2) * 2, skyColor);
            if (horizonY !== 0xa9) {
                if (((D.detailLevel === 3) && (skyColor !== 8)) && (!D.nightMission)) {
                    drawSkyBands(horizonY, skyColor);
                } else {
                    sub_1001_024c(D.altViewParams, 0xa9, horizonY, 0xf5, 0xa9);
                }
            }
        }
        setup3DTransform(D.altViewParams, -D.word_ded4, D.camPitch, D.camRoll, 0, 0, 0, 0, 0x100 << D.extraScaleShift);
        if (((D.worldObjects[D.word_3d66].flags & 0x80) && (D.worldObjects[D.word_3d66].name !== D.destroyedShape2)) && (D.worldObjects[D.word_3d66].name !== D.destroyedShape1)) {
            modelc = i16(modelc | 0x8000);
        }
        projectSceneObject(modelc, -head, pitch, roll, rx, -rz, rya);
    } else {
        savedRadiusf = i16(D.savedSphereRadius);
        savedDistZ = i16(D.savedSphereDistZ);
        savedTiltb = i16(D.sphereTiltZ);
        savedRollf = i16(D.savedSphereRoll);
        setup3DTransform(D.altViewParams, -D.word_ded4, D.camPitch, 0, 0, 0, D.camAlt, D.word_4360 = 1, 0x100 << D.extraScaleShift);
        saved348 = i16(D.word_348);
        D.word_348 = 1;
        projectObjects(-D.word_ded4, D.camPitch, D.viewX, D.viewZ, i32(D.viewAlt));
        if ((mode === 1) && zoom) {
            rasterize3DWorld();
            setup3DTransform(D.altViewParams, -D.word_ded4, D.camPitch, D.camRoll, 0, 0, 0, 0, D.zoomScales[colorIdx]);
            projectSceneObject(modelc, -head, pitch, roll, rx, -rz, rya);
            if (D.aircraft[D.word_3d64].flags & 0x20) {
                drawQueuedObjects();
                D.drawCount = 0;
                drawPuffs(-head, pitch, roll, rx, -rz, rya);
            }
        } else {
            drawParticles(i16((u32(D.viewX)) >>> 5), 0x8000 - (i16((u32(D.viewZ)) >>> 5)), i16(i32(D.viewAlt)));
        }
        D.word_4360 = 0;
        D.word_348 = saved348;
        D.savedSphereRadius = savedRadiusf;
        D.savedSphereDistZ = savedDistZ;
        D.sphereTiltZ = savedTiltb;
        D.savedSphereRoll = savedRollf;
    }
    rasterize3DWorld();
    D.word_7d50 = 0x7d60;
    if (D.word_9d0c && D.word_9d0e) {
        drv_188(D.altViewParams, 0xd, 0xa, 0x32, 0x28, D.viewSprites[16 - abs(D.word_9d0c)]);
    }
    if (D.word_43b2) {
        sub_c6de(0xa9, 0x6e);
        if (!D.word_480e) {
            drawPanelButton(D.mfdPage1, 0x19, 1);
        }
    } else if (D.word_480e) {
        drawPanelButton(D.mfdPage1, 0x19, 0);
    }
    sub_1001_051f();
    if (mode === 1) {
        strcpy(D.messageBuf, D.strBRG);
        strcat(D.messageBuf, itoa(idiv(u16(D.word_ded4), 0xb6), D.digitBuf, 10));
        drawStringActivePage2(D.messageBuf, 0xb9, 0xa1, (D.word_43b2 ? 0 : D.ilsColor));
        if (peek_i16(ADDR.word_348, (1) * 2)) {
            strcpy(D.messageBuf, D.zoomText);
            drawStringActivePage2(D.messageBuf, 0xec, 0xa3, (D.word_43b2 ? 0 : D.ilsColor));
        }
    }
    D.extraScaleShift = 0;
    D.byte_294b = saved294b;
}
