/* Translated from vgradar.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { clampRange, playSound, sub_c987, sub_c9d6, sub_caee, sub_cb07, sub_cb1b, sub_cb62, sub_d7bb } from './vgdraw';
import { drawMapArc, drawNavPage, drawPanelBar, drawRoute, plotMapPoint, restoreMapArea, saveMapArea, showMessage } from './vgmfd';
import { drawTileObjectAt } from './vgmissl';
import { buildObjectName, logEvent } from './vgmissn';
import { handleKey } from './vgview';
import { abs, strcat, strcpy } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function radarSignal(x: number = 0, z: number = 0, alt: number = 0, type: number = 0, bearingOut: any = 0, rangeOut: any = 0): number {
    x = i16(x);
    z = i16(z);
    alt = i16(alt);
    type = i16(type);
    let signal: number = 0;
    let dz: number = 0;
    let dxa: number = 0;
    let range: number = 0;
    let bearing: number = 0;
    let unused: number = 0;
    let aspect: number = 0;
    if ((type === 0) || (type === (-1))) {
        return i16(0);
    }
    range = u16((u16(sub_c987(dxa = i16(D.ourX - x), dz = i16(D.ourZ - z)))) >> 6);
    signal = i16(i16(idiv(((D.radarTypes[type].range) - range) * ((D.radarCover[(((u16(D.ourZ)) >> 11) << 4) + ((u16(D.ourX)) >> 11)] & 0xc) * (((D.skillLevel * 2) + D.radarTypes[type].power) + 1)), D.radarTypes[type].range)));
    bearing = i16(sub_c9d6(dxa, -dz));
    aspect = i16(i8(abs(i16(bearing - D.ourHead)) >> 8));
    if (aspect > 0x40) {
        aspect = i16(0x80 - aspect);
    }
    if (D.radarTypes[type].flags & 1) {
        aspect = i16(((0x60 - aspect) * ((u16(D.ourSpeed)) >> 5)) >> 9);
    }
    signal = i16((((aspect + 0x20) >> 1) * (signal >> 1)) >> 4);
    if ((u16(abs(alt - D.ourAlt) >> 10)) > range) {
        signal = i16(0);
    }
    if ((signal + D.ourSignature) > 100) {
        sub_d7bb();
    }
    poke_i16(bearingOut, 0, bearing);
    poke_u16(rangeOut, 0, range);
    if (comm.gameData.field42) {
        signal = i16(signal >> 1);
    }
    return i16(signal);
}

export function startWarning(): void {
    D.warningTimer = D.word_3660 * 2;
    playSound(8, 1);
}

export function alertRadars(): void {
    let i: number = 0;
    D.word_3d62 = D.word_b286;
    if (D.decoys[0].timer) {
        D.alertX = D.decoys[0].x;
        D.alertZ = D.decoys[0].z;
    } else {
        D.alertX = D.ourX;
        D.alertZ = D.ourZ;
    }
    D.alertAlt = D.ourAlt;
    D.alertHead = D.ourHead;
    D.word_c0b6 = 0xff;
    for (i = i16(0); i < D.word_e540; i = i16(i + 1)) {
        if (D.worldObjects[i].radarType) {
            D.worldObjects[i].alert = clampRange(D.worldObjects[i].alert, ((D.word_3656 + D.skillLevel) - 1) << 4, 0xff);
        }
    }
}

export function updateSignature(): void {
    let bank: number = 0;
    handleKey(D.word_de90);
    bank = i16(abs(sub_cb1b(i8(D.ourRoll >> 8))));
    if (bank >= 0x40) {
        bank = i16(-(bank - 0x80));
    }
    if (comm.gameData.field42) {
        D.ourSignature = i8(sub_c9d6((D.skillLevel + 1) << 7, 0x800) >> 8);
        D.ourSignature = D.ourSignature + (((u16(D.ourSpeed)) >> 10) + (bank >> 1));
        if (((D.statusFlags ? 0 : 1)) & 1) {
            D.ourSignature = D.ourSignature + 20;
        }
    } else {
        D.ourSignature = i8(sub_c9d6((idiv(u16(D.ourAlt), 3)) * (u16(D.skillLevel + 1)), 0x800) >> 8);
        D.ourSignature = D.ourSignature + (((u16(D.ourSpeed)) >> 10) + (bank >> 1));
    }
    if (D.statusFlags & 4) {
        D.ourSignature = D.ourSignature + 0x18;
    }
    if (D.statusFlags & 0x10) {
        D.ourSignature = D.ourSignature + 0x10;
    }
}

export function updateRadars(): void {
    let unused4a: number = 0;
    let i: number = 0;
    let unused3: number = 0;
    let unused2: number = 0;
    let scalem: number = 0;
    let unused1: number = 0;
    if (((D.radarLock === 0) || (D.shownSignature !== D.ourSignature)) && D.cockpitView) {
        drawPanelBar(clampRange(100 - (D.shownSignature = D.ourSignature), 0, 99), 1, 0, 10);
        drawPanelBar(-clampRange(D.ourSignature, 0, 99), 0x2a, 0, 10);
        if ((D.radarLock === 0) && (D.word_deda === 0)) {
            if (D.word_dfdc === 0x14) {
                drawNavPage();
            }
            D.word_c13a = 0;
            D.word_c13c = 0x100;
        }
    }
    for (i = i16(0); i < D.word_98fc; i = i16(i + 1)) {
        if (((D.worldObjects[i].radarType !== 0) && (!(D.worldObjects[i].flags & 0x80))) && (((((D.word_c600 < 0x80 ? (D.word_3656 * 2) + 1 : (D.word_3656 * 2) + 3)) >= ((-((D.frameCounter >> 10) * i)) & 7)) || (D.worldObjects[i].alert !== 0)) || (D.worldObjects[i].flags2 & 1))) {
            if ((--D.worldObjects[i].timer) <= 0) {
                D.worldObjects[i].timer = (idiv(D.word_3660 << 8, (D.worldObjects[i].alert >> 2) + 0x10)) + i;
            }
            if ((D.worldObjects[i].timer === 4) && (D.radarLock < 0)) {
                radarSweep(i);
                D.worldObjects[i].flags = D.worldObjects[i].flags | 2;
            }
        } else {
            D.worldObjects[i].flags = D.worldObjects[i].flags & (~2);
        }
    }
    if ((((D.word_deda === 0) && (D.radarLock > 0)) && D.cockpitView) && (D.lockStrength > 1)) {
        if (D.detailLevel) {
            scalem = i16((i16(idiv((clampRange(D.word_3660 - D.radarLock, 1, D.word_3660)) * D.lockStrength, D.word_3660))) << 6);
        } else {
            scalem = i16(D.lockStrength << 6);
            D.lockStrength = 0;
        }
        if (D.lockedRadar >= 0) {
            plotMapPoint(D.worldObjects[D.lockedRadar].x, D.worldObjects[D.lockedRadar].z, (D.radarLock & 1 ? 15 : 0), 1);
            drawMapArc(D.worldObjects[D.lockedRadar].x, D.worldObjects[D.lockedRadar].z, scalem, D.word_9872, D.word_e54c, D.word_c13a, D.word_c13c);
        } else {
            plotMapPoint(D.aircraft[(-D.lockedRadar) - 1].x, D.aircraft[(-D.lockedRadar) - 1].z, (D.radarLock & 1 ? 15 : 0), 1);
            drawMapArc(D.aircraft[(-D.lockedRadar) - 1].x, D.aircraft[(-D.lockedRadar) - 1].z, scalem, D.word_9872, D.word_e54c, D.word_c13a, D.word_c13c);
        }
    }
    --D.radarLock;
}

export function radarSweep(i: number = 0): void {
    i = i16(i);
    let signala: number = 0;
    let pad1i = new Int16Array(2);
    let slotm: number = 0;
    let typem: number = 0;
    let shown: number = 0;
    const range__ = new Uint16Array(1);
    let pad2a = new Int16Array(3);
    const bearing__ = new Int16Array(1);
    let pad3 = new Int16Array(10);
    typem = i16(D.worldObjects[i].radarType);
    signala = i16(radarSignal(D.worldObjects[i].x, D.worldObjects[i].z, 0, typem, bearing__, range__));
    D.lockColor = 0;
    if (signala > 0) {
        shown = i16(signala);
        if (shown > 99) {
            shown = i16(99);
        }
        D.lockColor = 0x2a;
        if ((signala + D.ourSignature) > 50) {
            D.lockColor = 0x29;
        }
        if ((signala + D.ourSignature) > 100) {
            D.lockColor = 0x11;
        }
        drawPanelBar(shown, D.lockColor, 1, 4);
        D.lockStrength = i16(idiv((signala + D.ourSignature) * (range__[0]), 100));
        D.radarLock = D.word_3660;
        D.lockedRadar = i;
        D.word_e54c = D.radarTypes[typem].flags & 1;
        if (D.worldObjects[i].alert) {
            D.word_c13a = (i8(bearing__[0] >> 8)) - 0x20;
            D.word_c13c = (i8(bearing__[0] >> 8)) + 0x20;
        }
        D.word_9872 = D.lockColor;
        if (!(D.worldObjects[i].flags & 4)) {
            if ((D.word_deda === 0) && D.cockpitView) {
                restoreMapArea();
                plotMapPoint(D.worldObjects[i].x, D.worldObjects[i].z, 0, 1);
                saveMapArea();
                if (D.word_dfdc === 0x14) {
                    drawRoute();
                }
            }
            D.worldObjects[i].flags = D.worldObjects[i].flags | 4;
            buildObjectName(i);
            strcat(D.messageBuf, D.strDetected);
            showMessage(D.messageBuf);
        }
    }
    if ((signala + D.ourSignature) > 100) {
        startWarning();
        D.worldObjects[i].alert = D.worldObjects[i].alert + ((((D.word_3656 + D.skillLevel) + 1) << 4) >> ((((D.statusFlags & 0x10) !== 0) ? 1 : 0)));
        if (D.worldObjects[i].alert > 0xff) {
            D.worldObjects[i].alert = 0xff;
        }
        if (((!(D.worldObjects[i].flags2 & 1)) && (D.decoys[0].timer === 0)) && (D.worldObjects[i].alert > 0x7f)) {
            alertRadars();
        }
        if ((((D.word_b054 <= D.skillLevel) && (D.worldObjects[i].alert > 0xc0)) && (typem !== 0x15)) && (D.word_98f2 > 0x500)) {
            ++D.word_ded6;
            if ((!(D.worldObjects[i].flags2 & 0x10)) && (D.worldObjects[i].alert >= 0xfa)) {
                D.worldObjects[i].flags2 = D.worldObjects[i].flags2 | 0x10;
                ++D.word_ded2;
                buildObjectName(i);
                strcat(D.messageBuf, D.strRadarId);
                showMessage(D.messageBuf);
                playSound(8, 1);
                logEvent(7, i);
            } else {
                slotm = i16(i & 7);
                if ((D.missiles[slotm].time === 0) && (range__[0] < u16(D.missileTypes[typem].range))) {
                    D.missiles[slotm].x = D.worldObjects[i].x + 8;
                    D.missiles[slotm].z = D.worldObjects[i].z;
                    D.missiles[slotm].y = 0;
                    D.missiles[slotm].speed = 1;
                    D.missiles[slotm].heading = bearing__[0];
                    D.missiles[slotm].pitch = 0x4000;
                    D.missiles[slotm].time = i16(idiv(((D.missileTypes[typem].range) * D.word_3660) << 4, D.missiles[slotm].speed));
                    D.missiles[slotm].type = typem;
                    D.missiles[slotm].site = i;
                    buildObjectName(i);
                    strcat(D.messageBuf, D.strFiring);
                    strcat(D.messageBuf, D.missileTypes[typem].name);
                    showMessage(D.messageBuf);
                    ++comm.commData.field2c;
                }
            }
        }
        D.worldObjects[i].flags = D.worldObjects[i].flags | 0x10;
    } else {
        D.worldObjects[i].flags = D.worldObjects[i].flags & (~0x10);
        if ((D.worldObjects[i].alert = D.worldObjects[i].alert - 0x10) < 0) {
            D.worldObjects[i].alert = 0;
        }
    }
}

export function launchInfantrySam(): void {
    let dz: number = 0;
    let dx: number = 0;
    let slotb: number = 0;
    let unused: number = 0;
    if (D.missionTime & 0xf) {
        return;
    }
    if (!(D.radarCover[(((u16(D.ourZ)) >> 11) << 4) + ((u16(D.ourX)) >> 11)] & 0x10)) {
        return;
    }
    if (D.word_9874) {
        return;
    }
    slotb = i16((D.missionTime & 0x70) >> 4);
    if (D.missiles[slotb].time) {
        return;
    }
    D.missiles[slotb].x = sub_cb62(0x800) + (D.ourX & 0xf800);
    D.missiles[slotb].z = sub_cb62(0x800) + (D.ourZ & 0xf800);
    dx = i16(D.ourX - D.missiles[slotb].x);
    dz = i16(D.ourZ - D.missiles[slotb].z);
    if ((u16(sub_c987(dx, dz))) <= (u16((4 - D.skillLevel) << 8))) {
        return;
    }
    D.missiles[slotb].y = 0;
    D.missiles[slotb].speed = D.missileTypes[0x21].speed >> 6;
    D.missiles[slotb].heading = sub_c9d6(dx, -dz);
    D.missiles[slotb].pitch = 0x2000;
    D.missiles[slotb].time = i16(idiv(((D.word_3660) * D.missileTypes[0x21].range) << 4, D.missiles[slotb].speed));
    D.missiles[slotb].type = 0x21;
    D.missiles[slotb].site = 1;
    strcpy(D.messageBuf, D.missileTypes[0x21].name);
    strcat(D.messageBuf, D.strFired);
    showMessage(D.messageBuf);
    alertRadars();
}

export function launchAircraft(idx: number = 0, obj: number = 0): void {
    idx = i16(idx);
    obj = i16(obj);
    let type: number = 0;
    type = i16(D.aircraft[idx].type);
    D.aircraft[idx].heading = (D.runwayDir === 1 ? 0 : 0x8000);
    if (D.worldObjects[obj].flags2 & 2) {
        D.aircraft[idx].x = (D.runwayDir * 3) + D.worldObjects[obj].x;
        D.aircraft[idx].z = -((D.runwayDir * 12) - D.worldObjects[obj].z);
        D.aircraft[idx].alt = 0x8c;
        D.aircraft[idx].speed = 100;
        D.aircraft[idx].heading = D.aircraft[idx].heading - 0x400;
    } else {
        D.aircraft[idx].x = D.worldObjects[obj].x;
        D.aircraft[idx].z = (D.runwayDir * 30) + D.worldObjects[obj].z;
        D.aircraft[idx].alt = 12;
        D.aircraft[idx].speed = 10;
    }
    D.aircraft[idx].lx = (u16(D.aircraft[idx].x)) << 5;
    D.aircraft[idx].lz = (u16(D.aircraft[idx].z)) << 5;
    D.aircraft[idx].unk14 = D.aircraft[idx].unk12 = 0;
    D.aircraft[idx].flags = D.aircraft[idx].flags | 0x403;
    D.aircraft[idx].home = obj;
    D.aircraft[idx].timer = i16(idiv(((D.aircraftTypes[type].unk14) * D.word_3660) << 11, D.aircraftTypes[type].unk12));
    if (D.word_3d6e === (-1)) {
        D.aircraft[idx].flags = D.aircraft[idx].flags & (~0x100);
    }
    buildObjectName(obj);
    strcat(D.messageBuf, D.strDash);
    strcat(D.messageBuf, D.aircraftTypes[D.aircraft[idx].type].name);
    strcat(D.messageBuf, D.strTakingOff);
    if ((D.aircraftCount - 4) > idx) {
        showMessage(D.messageBuf);
    }
}

export function aircraftRadarSweep(idx: number = 0): void {
    idx = i16(idx);
    let pad4f: number = 0;
    let signala: number = 0;
    let pad3g = new Int16Array(2);
    let slotm: number = 0;
    let typem: number = 0;
    let shown: number = 0;
    const range__ = new Uint16Array(1);
    let pad2a = new Int16Array(2);
    const bearing__ = new Int16Array(1);
    let pad1 = new Int16Array(4);
    signala = i16(radarSignal(D.aircraft[idx].x, D.aircraft[idx].z, D.aircraft[idx].alt, typem = i16(D.aircraftTypes[D.curAircraftType].radarType), bearing__, range__));
    D.lockColor = 0x2a;
    if (signala > 0) {
        D.lockStrength = i16(idiv((signala + D.ourSignature) * (range__[0]), 100));
        if (!(D.radarTypes[typem].flags & 2)) {
            D.word_c13a = (i8(D.aircraft[idx].heading >> 8)) - 0x30;
            D.word_c13c = (i8(D.aircraft[idx].heading >> 8)) + 0x30;
            if (abs(-(D.aircraft[idx].heading - bearing__[0])) > 0x30ff) {
                signala = i16(0);
            }
        }
        if (D.aircraft[idx].flags & 8) {
            D.word_c13a = (i8(bearing__[0] >> 8)) - 0x20;
            D.word_c13c = (i8(bearing__[0] >> 8)) + 0x20;
        }
        D.lockColor = ((signala + D.ourSignature) > 100 ? 15 : 11);
        shown = i16(signala);
        if (shown > 99) {
            shown = i16(99);
        }
        drawPanelBar(shown, D.lockColor, 6, 9);
        D.radarLock = D.word_3660;
        D.lockedRadar = (-1) - idx;
        D.word_9872 = D.lockColor;
        D.word_e54c = D.radarTypes[typem].flags & 1;
    }
    if ((signala + D.ourSignature) > 100) {
        startWarning();
        D.aircraft[idx].alert = D.aircraft[idx].alert + ((((D.word_3656 + D.skillLevel) + 2) << 4) >> ((((D.statusFlags & 0x10) !== 0) ? 1 : 0)));
        if (D.aircraft[idx].alert > 0xc0) {
            ++D.word_ded6;
            D.aircraft[idx].flags = D.aircraft[idx].flags | 0x4000;
            alertRadars();
            if ((!(D.aircraft[idx].flags & 0x800)) && ((u16(8 >> D.nightMission)) > range__[0])) {
                D.aircraft[idx].flags = D.aircraft[idx].flags | 0x800;
                ++D.word_dece;
                strcpy(D.messageBuf, D.strVisualId);
                strcat(D.messageBuf, D.aircraftTypes[D.curAircraftType].name);
                showMessage(D.messageBuf);
                playSound(7, 1);
                logEvent(6, D.curAircraftType);
            }
            slotm = i16(idx & 7);
            if ((((((D.word_b054 >= (D.skillLevel * 2)) && (D.missiles[slotm].time === 0)) && (abs(bearing__[0] - D.aircraft[idx].heading) < 0x1800)) && (u16(D.missileTypes[typem = i16(D.aircraft[idx].missileType)].range) > range__[0])) && ((u16((4 - D.skillLevel) << 1)) < range__[0])) && (typem !== 0)) {
                D.missiles[slotm].x = D.aircraft[idx].x;
                D.missiles[slotm].z = D.aircraft[idx].z;
                D.missiles[slotm].y = D.aircraft[idx].alt - 0x19;
                D.missiles[slotm].speed = D.missileTypes[typem].speed >> 6;
                D.missiles[slotm].heading = D.aircraft[idx].heading;
                D.missiles[slotm].pitch = D.aircraft[idx].unk12;
                D.missiles[slotm].unkC = D.aircraft[idx].unk14;
                D.missiles[slotm].time = i16(idiv(((D.missileTypes[typem].range) * D.word_3660) << 5, D.missiles[slotm].speed));
                D.missiles[slotm].type = typem;
                D.missiles[slotm].site = -idx;
                strcpy(D.messageBuf, D.missileTypes[typem].name);
                strcat(D.messageBuf, D.strFiredBy);
                strcat(D.messageBuf, D.aircraftTypes[D.curAircraftType].name);
                showMessage(D.messageBuf);
                ++comm.commData.field2c;
            }
        }
        if (!(D.aircraft[idx].flags & 8)) {
            playSound(7, 1);
        }
        D.aircraft[idx].flags = D.aircraft[idx].flags | 8;
    } else {
        D.aircraft[idx].flags = D.aircraft[idx].flags & (~8);
        D.aircraft[idx].alert = D.aircraft[idx].alert - 0x20;
    }
    D.aircraft[idx].alert = clampRange(D.aircraft[idx].alert, 0, 0xff);
}

export function updateAircraft(): void {
    let color: number = 0;
    let kc: number = 0;
    let talti: number = 0;
    let h2d: number = 0;
    let tz: number = 0;
    let dz: number = 0;
    let rollc: number = 0;
    let tx: number = 0;
    let dx: number = 0;
    let dpg: number = 0;
    let sloti: number = 0;
    let ve: number = 0;
    let jjg: number = 0;
    let ja: number = 0;
    let u24: number = 0;
    let i: number = 0;
    let spd: number = 0;
    let u1ej: number = 0;
    let mode: number = 0;
    let bestf: number = 0;
    let dist: number = 0;
    let u14i: number = 0;
    let hk: number = 0;
    let a1a: number = 0;
    let objh: number = 0;
    let brgh: number = 0;
    let a2: number = 0;
    let brgUs: number = 0;
    let skb: number = 0;
    let u4g: number = 0;
    let pitchh: number = 0;
    if ((!(D.frameCounter & 1)) && (D.particleSource === (-1))) {
        D.particles[(D.frameCounter & 0x1e) >> 1].a = 0;
    }
    D.gunRoundTable[((D.frameCounter & 0xc) >> 2) + D.gunRoundSlots].x = 0;
    D.word_b054 = D.word_94f2;
    for (i = i16(D.word_94f2 = 0); i < D.aircraftCount; i = i16(i + 1)) {
        if (D.aircraft[i].flags & 1) {
            D.curAircraftType = D.aircraft[i].type;
            if ((D.aircraft[i].flags & 2) && D.aircraft[i].speed) {
                mode = i16(0);
                if (!(D.aircraft[i].flags & 4)) {
                    if (D.word_3d62 && ((!(D.aircraft[i].flags & 0x140)) || (D.word_3d62 > D.word_9f64))) {
                        tx = i16(D.alertX);
                        tz = i16(D.alertZ);
                        talti = i16(D.alertAlt);
                        mode = i16(1);
                        if (D.decoys[0].timer) {
                            tx = i16(D.decoys[0].x);
                            tz = i16(D.decoys[0].z);
                            talti = i16(clampRange(D.ourAlt, 1000, 30000));
                        }
                    } else {
                        mode = i16(3);
                        if ((D.aircraft[i].flags & 0x100) && (D.word_3d6e !== (-1))) {
                            tx = i16(sub_caee((((i & 7) << 11) + D.aircraft[D.word_3d6e].heading) - 0x1800, D.aircraft[D.word_3d6e].speed) + D.aircraft[D.word_3d6e].x);
                            tz = i16(D.aircraft[D.word_3d6e].z - sub_cb07((((i & 7) << 11) + D.aircraft[D.word_3d6e].heading) - 0x1800, D.aircraft[D.word_3d6e].speed));
                            talti = i16(((i & 7) << 6) + D.aircraft[D.word_3d6e].alt);
                        } else {
                            if ((!((i8((i << 3) + D.missionTime)) & 0xbf)) && (!(D.aircraft[i].flags & 0x40))) {
                                bestf = i16(0x7fff);
                                brgUs = i16(sub_c9d6(D.ourX - D.aircraft[i].x, D.aircraft[i].z - D.ourZ));
                                for (ja = i16(0); ja < 8; ja = i16(ja + 1)) {
                                    objh = i16(sub_cb62(D.worldObjectCount) + 1);
                                    if (D.worldObjects[objh].flags2 & 4) {
                                        continue;
                                    }
                                    kc = i16(brgUs - sub_c9d6(D.worldObjects[objh].x - D.aircraft[i].x, D.aircraft[i].z - D.worldObjects[objh].z));
                                    if (abs(kc) >= bestf) {
                                        continue;
                                    }
                                    bestf = i16(abs(kc));
                                    D.aircraft[i].home = objh;
                                    if (((4 - D.skillLevel) << 12) > bestf) {
                                        break;
                                    }
                                }
                                if ((((u16(sub_c987(D.ourX - D.aircraft[i].x, D.ourZ - D.aircraft[i].z))) & 0xffc0) > 0x5780) && (i !== 0)) {
                                    D.aircraft[i].flags = D.aircraft[i].flags & 0x1c1;
                                    D.aircraft[i].timer = 0;
                                }
                            }
                            objh = i16(D.aircraft[i].home);
                            tx = i16(D.worldObjects[objh].x);
                            tz = i16(D.worldObjects[objh].z);
                            talti = i16(clampRange(D.ourAlt + 1000, 5000, 20000));
                        }
                    }
                } else {
                    tx = i16(D.worldObjects[D.aircraft[i].home].x);
                    if (D.aircraft[i].flags & 0x200) {
                        tz = i16(D.worldObjects[D.aircraft[i].home].z);
                        tx = i16(D.worldObjects[D.aircraft[i].home].x - ((D.aircraft[i].x - D.worldObjects[D.aircraft[i].home].x) << 1));
                        talti = i16((((abs(D.aircraft[i].x - D.worldObjects[D.aircraft[i].home].x) + (i16(D.worldObjects[D.aircraft[i].home].flags))) & 0x200 ? 0 : -0x80)) + 0x8c);
                    } else {
                        tz = i16((D.runwayDir * 0x280) + D.worldObjects[D.aircraft[i].home].z);
                        talti = i16(sub_c987(D.aircraft[i].x - tx, D.aircraft[i].z - tz) + 2000);
                    }
                    mode = i16(2);
                }
                if ((mode === 3) && (D.aircraft[i].flags & 8)) {
                    tx = i16(D.ourX);
                    tz = i16(D.ourZ);
                    talti = i16(D.aircraft[i].alt);
                }
                dx = i16(tx - D.aircraft[i].x);
                dz = i16(tz - D.aircraft[i].z);
                brgh = i16(sub_c9d6(dx, -dz));
                dist = u16(sub_c987(dx, dz));
                pitchh = i16(clampRange(sub_c9d6((talti - D.aircraft[i].alt) >> 5, dist), -0x2000, 0x1000));
                if ((mode === 1) && (dist < 0x400)) {
                    ++D.word_94f2;
                    if (((((dist < 0x200) && (!(D.frameCounter & 3))) && (D.word_3d62 > D.word_9f64)) && (abs(D.aircraft[i].heading - brgh) < 0x400)) && (abs(D.aircraft[i].unk12 - pitchh) < 0x400)) {
                        sloti = i16(((D.frameCounter & 0xc) >> 2) + D.gunRoundSlots);
                        ve = i16(idiv(0xe0, D.word_3660));
                        D.gunRoundTable[sloti].dy = sub_caee(-D.aircraft[i].unk12, ve) << 5;
                        ve = i16(sub_cb07(D.aircraft[i].unk12, ve));
                        D.gunRoundTable[sloti].dx = sub_caee(D.aircraft[i].heading, ve);
                        D.gunRoundTable[sloti].dz = -sub_cb07(D.aircraft[i].heading, ve);
                        D.gunRoundTable[sloti].x = D.aircraft[i].x;
                        D.gunRoundTable[sloti].z = D.aircraft[i].z;
                        D.gunRoundTable[sloti].y = D.aircraft[i].alt;
                    }
                    skb = i16(clampRange((i & 3) + D.skillLevel, 0, 2));
                    if (!i) {
                        skb = i16(1);
                    }
                    hk = i16(D.aircraft[i].heading);
                    if (abs(D.aircraft[i].unk14) < 0x4000) {
                        hk = i16(hk + (D.aircraft[i].unk14 >> 2));
                    }
                    a1a = i16(((brgh - hk) >> 13) & 7);
                    hk = i16(D.ourHead);
                    if (abs(D.ourRoll) < 0x4000) {
                        hk = i16(hk + (D.ourRoll >> 1));
                    }
                    a2 = i16((((D.aircraft[i].heading - hk) >> 13) + 4) & 7);
                    rollc = i16(D.maneuverTable[((skb) * 8 + a2) * 8 + a1a] << 12);
                    if (D.maneuverTable[((skb) * 8 + a2) * 8 + a1a] === 0x100) {
                        pitchh = i16(0x6000);
                        rollc = i16(((D.frameCounter & 0xf800) << 4) - 0x4000);
                    }
                    if (D.maneuverTable[((skb) * 8 + a2) * 8 + a1a] === 0x200) {
                        pitchh = i16(0xa000);
                        rollc = i16(0x4000 - ((D.frameCounter & 0xf800) << 4));
                    }
                    if ((pitchh === (0xa000)) && ((3000 - (D.aircraft[i].unk12 >> 3)) > D.aircraft[i].alt)) {
                        pitchh = i16(D.aircraft[i].unk12 + 0x1000);
                    }
                    if (abs(D.aircraft[i].unk14) > 0x4000) {
                        pitchh = i16(rollc = i16(0));
                    }
                } else {
                    rollc = i16(clampRange(brgh - D.aircraft[i].heading, -0x2000, 0x2000) << 1);
                    if ((mode === 1) && ((D.skillLevel << 1) < D.word_b054)) {
                        rollc = i16(0x3000);
                    }
                }
                if (((mode === 1) && (D.worldObjects[D.approachObject].flags2 & 4)) && (D.word_98f2 < 0x780)) {
                    rollc = i16(0x3000);
                }
                rollc = i16(clampRange(rollc, -(D.aircraftTypes[D.curAircraftType].unk16 << 12), D.aircraftTypes[D.curAircraftType].unk16 << 12));
                rollc = i16(clampRange(rollc - D.aircraft[i].unk14, -(D.aircraftTypes[D.curAircraftType].unk16 << 8), D.aircraftTypes[D.curAircraftType].unk16 << 8));
                if (D.aircraft[i].flags & 0x400) {
                    if (D.aircraft[i].speed < 150) {
                        D.aircraft[i].unk12 = 0;
                    } else {
                        D.aircraft[i].unk12 = D.aircraft[i].unk12 + 0x100;
                    }
                    rollc = i16(0);
                    if (D.aircraftTypes[D.curAircraftType].unk12 > D.aircraft[i].speed) {
                        D.aircraft[i].speed = D.aircraft[i].speed + (idiv(40, D.word_3660));
                    } else if (D.aircraft[i].alt > 300) {
                        D.aircraft[i].flags = D.aircraft[i].flags & (~0x400);
                    }
                }
                if (D.aircraft[i].flags & 0x30) {
                    rollc = i16(0x400);
                }
                if (!((D.frameCounter ^ i) & 3)) {
                    drawTileObjectAt(D.aircraft[i].x, D.aircraft[i].z, D.aircraft[i].alt);
                    if (i8(D.posVisibleFlag)) {
                        D.aircraft[i].flags = D.aircraft[i].flags | 0x2000;
                    } else {
                        D.aircraft[i].flags = D.aircraft[i].flags & (~0x2000);
                    }
                }
                if (D.aircraft[i].flags & 0x2000) {
                    pitchh = i16(0x3000);
                }
                D.aircraft[i].unk14 = D.aircraft[i].unk14 + (idiv(rollc << 2, D.word_3660));
                D.aircraft[i].heading = D.aircraft[i].heading + (idiv(D.aircraft[i].unk14 >> 3, D.word_3660));
                dpg = i16(pitchh - D.aircraft[i].unk12);
                if (D.aircraft[i].flags & 0x20) {
                    dpg = i16(-0x200);
                    if (!(D.frameCounter & 1)) {
                        kc = i16((D.frameCounter & 0x1e) >> 1);
                        D.particles[kc].a = D.aircraft[i].x;
                        D.particles[kc].b = D.aircraft[i].z;
                        D.particles[kc].c = D.aircraft[i].alt;
                        D.lastParticle = kc;
                        for (jjg = i16(D.particles[kc].d = 0); jjg < 16; jjg = i16(jjg + 1)) {
                            if ((kc !== jjg) && D.particles[jjg].a) {
                                ++D.particles[jjg].d;
                            }
                        }
                    }
                }
                if (((D.aircraft[i].unk12 < 0) && (D.aircraft[i].alt < (200 - sub_caee(D.aircraft[i].unk12, 2000)))) && (!(D.aircraft[i].flags & 0x220))) {
                    dpg = i16(0x400);
                }
                dpg = i16(clampRange(dpg, -0x400, 0x400));
                D.aircraft[i].unk12 = D.aircraft[i].unk12 + (idiv(dpg << 2, D.word_3660));
                if (abs(D.aircraft[i].unk12) > 0x4000) {
                    D.aircraft[i].heading = D.aircraft[i].heading + 0x8000;
                    D.aircraft[i].unk14 = D.aircraft[i].unk14 + 0x8000;
                    D.aircraft[i].unk12 = 0x8000 - D.aircraft[i].unk12;
                }
                D.aircraft[i].flags = D.aircraft[i].flags & (~0x10);
                ve = i16(i16(((D.aircraft[i].speed) * (u16(0x8000 - D.aircraft[i].unk12))) >> 15));
                spd = i16(ve - (abs(sub_caee(D.aircraft[i].unk14, ve)) >> 1));
                if ((mode === 1) && (D.skillLevel >= D.word_b054)) {
                    spd = i16(spd + (spd >> 1));
                }
                spd = i16(idiv(spd << 2, D.word_3660));
                spd = i16(spd >> 2);
                h2d = i16(sub_cb07(D.aircraft[i].unk12, spd));
                D.aircraft[i].lx = D.aircraft[i].lx + sub_caee(D.aircraft[i].heading, h2d);
                D.aircraft[i].lz = D.aircraft[i].lz - sub_cb07(D.aircraft[i].heading, h2d);
                D.aircraft[i].alt = D.aircraft[i].alt + sub_caee(D.aircraft[i].unk12, spd);
                D.aircraft[i].x = i16(D.aircraft[i].lx >> 5);
                D.aircraft[i].z = i16(D.aircraft[i].lz >> 5);
                if (D.aircraft[i].alt > 30000) {
                    D.aircraft[i].unk12 = 0;
                }
                if (D.aircraft[i].alt < 0) {
                    D.aircraft[i].flags = D.aircraft[i].flags & ((i ? 0x1c1 : 0));
                    D.impactX = D.aircraft[i].x;
                    D.impactZ = D.aircraft[i].z;
                    D.impactAlt = D.aircraft[i].alt;
                    D.word_9d0c = -16;
                    if (i === D.word_3d64) {
                        D.word_3d64 = -1;
                    }
                }
                if ((dist < 0x10) && (mode === 2)) {
                    buildObjectName(D.aircraft[i].home);
                    strcat(D.messageBuf, D.strDashSep);
                    strcat(D.messageBuf, D.aircraftTypes[D.curAircraftType].name);
                    if (D.aircraft[i].flags & 0x200) {
                        D.aircraft[i].flags = D.aircraft[i].flags | 0x1000;
                        strcat(D.messageBuf, D.strLanding);
                    } else {
                        D.aircraft[i].flags = D.aircraft[i].flags | 0x200;
                        strcat(D.messageBuf, D.strOnFinal);
                    }
                    if ((D.aircraftCount - 4) > i) {
                        showMessage(D.messageBuf);
                    }
                }
                if (D.aircraft[i].flags & 0x1000) {
                    D.aircraft[i].unk14 = D.aircraft[i].unk12 = 0;
                    D.aircraft[i].heading = (D.runwayDir === 1 ? 0 : 0x8000);
                    D.aircraft[i].alt = (((i16(D.worldObjects[D.approachObject].flags)) & 0x200 ? 0 : -0x80)) + 0x8c;
                    if (D.aircraft[i].speed > 0) {
                        D.aircraft[i].speed = D.aircraft[i].speed - (idiv(60, D.word_3660));
                    } else {
                        D.aircraft[i].flags = D.aircraft[i].flags & 0x1c1;
                        if ((i === 0) && (D.missionTargets[0].unk0 >= 5)) {
                            D.aircraft[i].flags = 0;
                        }
                    }
                    if (((D.aircraftCount - 4) <= i) && (D.aircraft[i].speed < 100)) {
                        D.aircraft[i].flags = D.aircraft[i].flags & 0x1c1;
                        D.aircraft[i].flags = D.aircraft[i].flags | 0x406;
                    }
                }
                if (!(--D.aircraft[i].timer)) {
                    D.aircraft[i].flags = D.aircraft[i].flags | 4;
                    bestf = i16(0x7fff);
                    for (ja = i16(3); ja < D.word_e540; ja = i16(ja + 1)) {
                        if ((((i16(D.worldObjects[ja].flags)) & 0x101) === 1) && ((kc = i16(sub_c987(D.aircraft[i].x - D.worldObjects[ja].x, D.aircraft[i].z - D.worldObjects[ja].z))) < bestf)) {
                            D.aircraft[i].home = ja;
                            bestf = i16(kc);
                        }
                    }
                }
                if (D.aircraft[i].flags & 2) {
                    color = i16(0x29);
                    if (((i === 0) && (D.missionTargets[0].unk0 >= 5)) && (D.frameCounter & 1)) {
                        color = i16(0);
                    }
                    if (D.detailLevel || (i === 0)) {
                        plotMapPoint(D.aircraft[i].x, D.aircraft[i].z, color, 1);
                    }
                    if (((D.frameCounter % (D.word_3660 << 4)) === ((((i & 8) >> 3) + ((i & 7) << 1)) * D.word_3660)) && (!(D.aircraft[i].flags & 0x20))) {
                        aircraftRadarSweep(i);
                    }
                }
            } else {
                if (((!(((D.missionTime >> (D.word_3656 + 4)) ^ i) & 7)) && ((D.aircraftCount - 4) > i)) && (i !== 0)) {
                    objh = i16(sub_cb62(D.word_e540));
                    if ((((D.word_3d62 > D.word_9f64) || (D.aircraft[i].flags & 0x80)) && (((i16(D.worldObjects[objh].flags)) & 0x181) === 1)) && (D.aircraft[i].type === D.worldObjects[objh].alert)) {
                        dx = i16(D.alertX - D.worldObjects[objh].x);
                        dz = i16(D.alertZ - D.worldObjects[objh].z);
                        dist = u16((u16(sub_c987(dx, dz))) >> 6);
                        if ((u16(D.aircraftTypes[D.curAircraftType].unk14)) > dist) {
                            launchAircraft(i, objh);
                        }
                    }
                }
            }
        }
    }
}
