/* Translated from vgmissl.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, Point16, TileEntry, TileObject } from './vgdata.generated';
import { comm } from './comm';
import { structAssign, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { clampRange, drawPanelButton, findTileTarget, playSound, shapeModel, sub_bbed, sub_bc12, sub_bc77, sub_bcac, sub_c987, sub_c9d6, sub_caee, sub_cb07, sub_cb39, sub_cb62, sub_d7bb } from './vgdraw';
import { addTileEntry, findNearestTileObject } from './vgload';
import { drawNearestTileObject } from './vgmap';
import { blitSprite, clearMfd, damageFactor, drawIls, drawMap, drawMfdLine, drawNavPage, drawNumber, drawNumberRight, drawRect, drawStringActivePage, drawStringActivePage2, drawThreatMap, drawViewDirection, fillMfdRect, plotMapPoint, setIndicator, setMfdColor, showMessage, updateDamageMfd } from './vgmfd';
import { buildObjectName, logEvent } from './vgmissn';
import { alertRadars } from './vgradar';
import { abs, drv_1ec, drv_1fb, drv_313, gfx_setDacAnimCount, itoa, strcat, strcpy, strlen, ultoa } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function missileSeesTarget(idx: number = 0, x: number = 0, z: number = 0, alt: number = 0, kind: number = 0): number {
    idx = i16(idx);
    x = i16(x);
    z = i16(z);
    alt = i16(alt);
    kind = i16(kind);
    let dz: number = 0;
    let dx: number = 0;
    let distg: number = 0;
    let off: number = 0;
    dx = i16(x - D.missiles[idx].x);
    dz = i16(z - D.missiles[idx].z);
    distg = i16(sub_c987(dx, dz));
    D.seekerBearing = sub_c9d6(dx, -dz);
    if (((off = i16(abs(D.seekerBearing - D.missiles[idx].heading))) > 0x1000) && (kind !== 3)) {
        if (((off > 0x6000) && (idx < 8)) && (D.missiles[idx].speed < distg)) {
            D.missiles[idx].time = 0;
        }
        return i16(0);
    }
    if ((kind === 0) && (abs(i16(D.missiles[idx].heading - D.ourHead)) > 0x2000)) {
        return i16(0);
    }
    D.seekerRange = distg;
    return i16(1);
}

export function destroyAircraft(idx: number = 0): void {
    idx = i16(idx);
    let event: number = 0;
    D.lastKilledAircraft = idx;
    if (!(D.aircraft[idx].flags & 0x20)) {
        ++D.aircraftTypes[D.aircraft[idx].type].kills;
        if (D.aircraft[idx].flags & 0x800) {
            --D.word_dece;
        }
        if (idx === D.word_3d6e) {
            D.word_3d6e = -1;
        }
        D.aircraft[idx].flags = D.aircraft[idx].flags | 0x20;
        D.particleSource = -1;
        D.explosionX = D.aircraft[idx].x;
        D.explosionZ = D.aircraft[idx].z;
        D.word_c602 = D.aircraft[idx].alt;
        D.word_b756 = 0x80;
        event = i16(3);
        if ((D.missionTargets[0].unk0 >= 5) && (idx === 0)) {
            targetDestroyed(0);
            event = i16(0x83);
        }
        logEvent(event, ((D.aircraft[idx].flags & 0x4000 ? 0x80 : 0)) + D.aircraft[idx].type);
        if (D.aircraft[idx].speed === 0) {
            D.aircraft[idx].flags = D.aircraft[idx].flags & 0x1c1;
        }
    }
    strcpy(D.messageBuf, D.aircraftTypes[D.aircraft[idx].type].name);
    playSound(5, 2);
    if ((D.word_e2fe === 1) && (idx === D.word_3d64)) {
        D.word_9d0e = 1;
    }
}

export function destroyObject(obj: number = 0): void {
    obj = i16(obj);
    let shapel: number = 0;
    let modell: number = 0;
    let i: number = 0;
    let pad4: number = 0;
    let event: number = 0;
    buildObjectName(obj);
    event = i16(1);
    if (!((i16(D.worldObjects[obj].flags)) & 0x80)) {
        if ((i16(D.worldObjects[obj].flags)) & 0x1000) {
            --D.word_ded2;
        }
        D.foundObject = findNearestTileObject((u16(D.worldObjects[obj].x)) << 5, (0x8000 - (u16(D.worldObjects[obj].z))) << 5);
        if (obj !== 0) {
            if (D.worldObjects[obj].radarType === 0) {
                event = i16(0xc);
            }
            D.worldObjects[obj].flags = D.worldObjects[obj].flags | 0x80;
            D.worldObjects[obj].radarType = i = i16(0);
            for (; i < 2; i = i16(i + 1)) {
                if ((D.missionTargets[i].unk0 === 2) && (D.missionTargets[i].obj === obj)) {
                    targetDestroyed(i);
                    event = i16(event | ((i === 0 ? 0x80 : 0x40)));
                    playSound(4, 2);
                    if (i === 0) {
                        D.word_ded8 = D.word_3660 << 2;
                    } else {
                        D.word_9d0a = D.word_3660 << 2;
                    }
                }
            }
            logEvent(event, obj);
            shapel = i16(sub_bc12(obj));
        } else {
            if (!canDestroyTile(obj)) {
                return;
            }
            ++D.worldBlockC0BA[at(TileObject, D.foundObject).id];
            logEvent(2, at(TileObject, D.foundObject).id);
            modell = i16(shapeModel(D.worldObjects[obj].name));
            shapel = i16((peek_u8(D.shapeFlagTables[modell >> 8], modell & 0xff) & 0x20 ? D.worldObjects[obj].name : (sub_bc77(obj) ? D.destroyedShape2 : D.destroyedShape1)));
            shapel = i16(shapel | 0x100);
            D.worldObjects[obj].name = shapel;
        }
        if (D.foundObject) {
            addTileEntry(D.foundObject, shapel);
        }
    }
    D.particleSource = obj;
    playSound(5, 2);
    if ((D.word_e2fe === 2) && (D.word_3d66 === obj)) {
        D.word_9d0e = 1;
    }
    if (D.word_deda === 0) {
        drawMap(D.ourX, D.ourZ);
    }
    if (D.skillLevel < 2) {
        alertRadars();
    }
}

export function targetDestroyed(t: number = 0): number {
    t = i16(t);
    if (D.statusFlags & (0x4000 >> t)) {
        return i16(0);
    }
    if ((D.missionTargets[t].unk0 === 4) || (D.missionTargets[t].unk0 === 3)) {
        logEvent(((t === 0 ? 0x80 : 0x40)) + 0xb, 0);
    }
    if (t) {
        strcpy(D.messageBuf, D.strSecondTarget);
        D.targetsDone = 1;
        D.statusFlags = D.statusFlags | 0x2000;
    } else {
        strcpy(D.messageBuf, D.strPrimaryTarget);
        D.targetsDone = 2;
        D.statusFlags = D.statusFlags | 0x4000;
    }
    if ((D.statusFlags & 0x6000) === 0x6000) {
        D.targetsDone = 3;
    }
    return i16(1);
}

export function damageSystems(): void {
    let i: number = 0;
    if (!(D.statusFlags & 0x1000)) {
        for (i = i16(0); D.skillLevel >= i; i = i16(i + 1)) {
            D.word_3632 = D.word_3632 | (1 << sub_cb62(8));
            ++D.word_c5c8;
        }
        updateDamageMfd(0x16);
        D.word_98ee = 1;
        playSound(4, 2);
    }
}

export function fireWeapon(): void {
    let sloth: number = 0;
    let weapon: number = 0;
    let i: number = 0;
    let type: number = 0;
    if ((abs(D.ourRoll) > 0x3000) || (D.weaponBays[D.selectedBay].count === 0)) {
        return;
    }
    if (((type = i16(D.weapons[weapon = i16(D.weaponBays[D.selectedBay].type)].missileType)) === 0) || (type === (-1))) {
        return;
    }
    if ((!(D.statusFlags & 4)) && (type !== (-2))) {
        drv_313(0x20);
        showMessage(D.strBayClosed);
        return;
    }
    if ((D.word_2df6 === 0) || ((D.worldObjects[D.approachObject].flags2 & 2) && (D.word_2df6 === 0x80))) {
        drv_313(0x20);
        showMessage(D.strNoAltitude);
        return;
    }
    --D.weaponBays[D.selectedBay].count;
    if (type === (-2)) {
        D.counter3Source = D.counter3Source + 0x76c;
        showMessage(D.strFuelTransfer);
        if (D.word_dfdc === 0x14) {
            drawNavPage();
        }
        return;
    }
    logEvent(4, D.selectedBay);
    sub_d7bb();
    sloth = i16(-1);
    for (i = i16(8); i < 12; i = i16(i + 1)) {
        if (D.missiles[i].time === 0) {
            sloth = i16(i);
        }
    }
    if (sloth !== (-1)) {
        D.missiles[sloth].x = D.ourX;
        D.missiles[sloth].z = D.ourZ;
        D.missiles[sloth].y = D.ourAlt - 0x14;
        D.missiles[sloth].speed = (u16(D.ourSpeed)) >> 10;
        D.missiles[sloth].heading = D.ourHead;
        D.missiles[sloth].pitch = D.ourPitch;
        D.missiles[sloth].unkC = D.ourRoll;
        if ((D.missiles[sloth].time = (i16(idiv(((D.missileTypes[type].range) * D.word_3660) << 5, (D.missileTypes[type].speed >> 6) + 1))) + 6) <= 6) {
            D.missiles[sloth].time = 999;
        }
        D.missiles[sloth].type = type;
        D.missiles[sloth].unk12 = weapon;
        D.missiles[sloth].unk14 = D.missiles[sloth].unk18[0] = D.missiles[sloth].unk18[1] = -1;
        if (type === 0x1b) {
            D.word_43b4 = 0;
        }
        if ((((type === 0x1e) || (type === 0x1d)) || (type === 0x1c)) || (type === 0x26)) {
            D.missiles[sloth].speed = D.missiles[sloth].speed >> 1;
        }
        if (type === 0x1e) {
            D.missiles[sloth].site = sub_bbed() - 0x400;
        }
        if (D.word_3d66 >= 0) {
            if (D.word_e55c) {
                if (((D.missileTypes[type].guidance === 6) || ((D.missileTypes[type].guidance === 4) && (D.worldObjects[D.word_3d66].radarType !== 0))) || ((D.missileTypes[type].guidance === 5) && sub_bcac(D.word_3d66))) {
                    D.missiles[sloth].unk14 = D.word_3d66;
                    D.missiles[sloth].unk18[0] = D.worldObjects[D.word_3d66].x;
                    D.missiles[sloth].unk18[1] = D.worldObjects[D.word_3d66].z;
                }
            } else {
                D.missiles[sloth].unk14 = -1;
            }
        }
        if (type === 0x1d) {
            D.missiles[sloth].pitch = 0xc000;
            D.missiles[sloth].speed = 1;
        }
        D.lastMissile = sloth;
        strcpy(D.messageBuf, D.weapons[weapon].name);
        strcat(D.messageBuf, D.strWeaponFired);
        showMessage(D.messageBuf);
        playSound((D.missileTypes[type].range === 0 ? 0x10 : 0xd), 2);
    }
    if (D.word_dfdc === 0x15) {
        updateDamageMfd(0x15);
    }
}

export function drawTileObjectAt(x: number = 0, z: number = 0, alt: number = 0): void {
    x = i16(x);
    z = i16(z);
    alt = i16(alt);
    drawNearestTileObject((x) << 5, (0x8000 - z) << 5, alt);
}

export function canDestroyTile(obj: number = 0): number {
    obj = i16(obj);
    let unused: number = 0;
    if (((sub_bc77(obj) ? D.destroyedShape2 : D.destroyedShape1)) === at(TileObject, D.foundObject).id) {
        return i16(0);
    }
    if ((at(TileEntry, at(TileObject, D.foundObject).entry).shape & 0x80) && ((at(TileEntry, at(TileObject, D.foundObject).entry).shape & 0x7f) === at(TileObject, D.foundObject).id)) {
        return i16(0);
    }
    return i16(1);
}

export function sub_784a(): void {
    clearMfd(2, 0);
    drawPanelButton(D.mfdPage1, 0x16, 1);
    drawPanelButton(D.mfdPage1, 0x1d, 1);
    drawPanelButton(D.mfdPage1, 0, 1);
    drawPanelButton(D.mfdPage3, 0, 1);
    D.word_409c = 0;
    D.word_dfdc = 0x18;
}

export function updatePanel(): void {
    let shown: number = 0;
    let dz: number = 0;
    let vf: number = 0;
    let dx: number = 0;
    let sxa: number = 0;
    let blinkl: number = 0;
    let pyc: number = 0;
    let sy: number = 0;
    let pxc: number = 0;
    let y2: number = 0;
    let ai: number = 0;
    let x2: number = 0;
    let posg: number = 0;
    let angc: number = 0;
    let y: number = 0;
    D.adiPage = drv_1fb();
    shown = u16(((u16(D.word_2df6)) >= 100 ? (idiv(u16(D.word_2df6), 5)) * 5 : D.word_2df6));
    if (D.cockpitView !== 0) {
        if (D.word_98ee) {
            D.word_98ee = 0;
            if (!(D.keyFlags & 0x80)) {
                setMfdColor(13);
                fillMfdRect(0, 0, 0x13f, 0x59);
                gfx_setDacAnimCount(60);
            }
        }
        if (D.word_409c !== D.word_e2fe) {
            drawPanelButton(D.mfdPage3, D.word_409c, 0);
            drawPanelButton(D.mfdPage3, D.word_e2fe, 1);
            drv_1ec(2, 0x77, 0x5e, 0, 0x77, 0x5e, 0x3b, 9);
            if (D.word_2dfc) {
                drv_1ec(2, 0x77, 0x5e, 1, 0x77, 0x5e, 0x3b, 9);
            }
            D.word_409c = D.word_e2fe;
        }
        D.byte_2956 = 1;
        if (D.keyFlags === 0) {
            if ((D.word_b168 < D.word_e448) && (D.ourAlt !== D.word_c0a2)) {
                drawPanelButton(D.mfdPage1, 4, D.frameCounter & 1);
                drawPanelButton(D.mfdPage2, 4, D.frameCounter & 1);
                drawPanelButton(D.mfdPage3, 4, D.frameCounter & 1);
            } else if (D.panelButtons[4].active) {
                drawPanelButton(D.mfdPage1, 4, 0);
                drawPanelButton(D.mfdPage2, 4, 0);
                drawPanelButton(D.mfdPage3, 4, 0);
            }
            strcpy(D.messageBuf, D.strEmpty2);
            strcat(D.messageBuf, itoa(D.weaponBays[D.selectedBay].count, D.digitBuf, 10));
            strcat(D.messageBuf, D.strSpace);
            strcat(D.messageBuf, D.weapons[D.weaponBays[D.selectedBay].type].name);
            drawStringActivePage(D.messageBuf, (D.byte_294b ? 0x6a : 0x35), 0x55, D.ilsColor);
            if (comm.gameData.field42 === 0) {
                strcpy(D.messageBuf, D.strGun);
                strcat(D.messageBuf, itoa(D.gunRounds, D.digitBuf, 10));
                drawStringActivePage(D.messageBuf, (D.byte_294b ? 0xbc : 0xef), 0x55, D.ilsColor);
            }
            if ((D.word_e2fe === 0) || (D.word_e2fe === 2)) {
                setMfdColor(D.byte_2ca1);
                D.word_c684 = ((D.byte_294b ? 0x3c : 0x34)) + (D.word_98c6 >> 6);
                if (((D.byte_294b === 0) && (D.word_c684 > 10)) && (D.word_c684 < 0x5d)) {
                    blitSprite(0x9a, D.word_c684 - 4, 0x37, 0x4d, 0xb, 7, D.ilsColor);
                }
            }
            if ((D.frameCounter & 1) && ((sub_c987(D.ourX - D.worldObjects[D.homeBase].x, D.ourZ - D.worldObjects[D.homeBase].z) >> 4) > D.counter3Source)) {
                setIndicator(9, 0x11);
            } else {
                setIndicator(9, 3);
            }
            if (D.word_deda === 1) {
                drawThreatMap(D.adiPage);
            }
            if (D.byte_294b === 0) {
                if (D.statusFlags & 0x200) {
                    blinkl = i16(1);
                    if (D.word_b28c) {
                        blinkl = i16(D.frameCounter & 1);
                    }
                    if (blinkl) {
                        setMfdColor(D.ilsColor);
                        drawMfdLine(0x9c, 0x55, 0xa4, 0x55);
                        drawMfdLine(0xa0, 0x52, 0xa0, 0x58);
                    }
                }
                if (D.byte_294a === 0) {
                    setMfdColor((D.nightMission ? 0x2a : 0));
                    if ((vf = i16(clampRange((idiv((D.word_e448 - D.word_b168) * 2, 5)) + 0x1d, 0, 0x39))) !== 0) {
                        drawMfdLine(0x48, 0x51 - vf, 0x48, 0x51);
                    }
                    drawMfdLine(0xf7, 0x34, 0xf7, clampRange(0x34 - (D.word_e55a >> 4), 0x14, 0x51));
                    if ((((!(D.statusFlags & 1)) && (D.frameCounter & 1)) && (comm.gameData.field40 !== 0)) && (D.word_e55a < 0)) {
                        y = i16(((idiv(((i16(D.worldObjects[D.approachObject].flags)) & 0x200 ? 0x100 : 0x80), u16(comm.gameData.field40))) >> 4) + 0x34);
                        setMfdColor(D.ilsColor);
                        drawMfdLine(0xf2, y - 2, 0xf4, y);
                        drawMfdLine(0xf2, y + 2, 0xf4, y);
                    }
                }
                if (D.statusFlags & 0x400) {
                    drawIls();
                }
                if (D.word_e2fe === 1) {
                    sy = i16((D.word_e550 >> (D.byte_294b + 4)) + 0x34);
                    sxa = i16((D.word_e546 >> (D.byte_294b + 4)) + 0x9f);
                    if ((((sxa > 10) && (sxa < 0x135)) && (sy > 8)) && (sy < 0x56)) {
                        blitSprite(sxa - 6, sy - 5, 0x26, 0x4c, 0xd, 0xb, 0xf);
                    }
                    if (D.missileTypes[D.weapons[D.weaponBays[D.selectedBay].type].missileType].guidance === 7) {
                        setMfdColor(D.byte_2ca1);
                        for (ai = i16(0); ai <= 0x100; ai = i16(ai + 0x10)) {
                            angc = i16(ai << 8);
                            x2 = i16(sub_caee(angc, 0x28) + 0x9f);
                            y2 = i16(0x34 - sub_cb07(angc, 0x23));
                            if (ai) {
                                drawMfdLine(x2, y2, pxc, pyc);
                            }
                            pxc = i16(x2);
                            pyc = i16(y2);
                        }
                    }
                }
                drawNumber(D.word_b168, (D.byte_294a ? 0x3a : 0x50), 0x32, D.ilsColor);
                drawNumberRight(shown, (D.byte_294a ? 0x108 : 0xf0), 0x32, D.ilsColor);
                if (D.byte_294a) {
                    if (D.byte_294a === 2) {
                        drawNumber(idiv(u16(D.ourHead), 0xb6), 0x9a, 8, D.ilsColor);
                        drawRect(0x97, 5, 0xa7, 0xf, D.ilsColor);
                    }
                    drawRect(0x37, 0x2f, 0x4f, 0x39, D.ilsColor);
                    drawRect(0xf1, 0x2f, 0x109, 0x39, D.ilsColor);
                }
                if (D.word_3d7a > 1) {
                    drawStringActivePage(D.strAccel, 0x6e, 0x55, D.ilsColor);
                }
                if (D.statusFlags & 0x1000) {
                    drawStringActivePage(D.strTraining, 0xb6, 0x55, D.ilsColor);
                }
                if (!(D.word_3632 & 8)) {
                    dx = i16(at(Point16, ptrAdd(D.worldBlock2E6C, (D.targetsDone) * 4)).x - D.ourX);
                    dz = i16(at(Point16, ptrAdd(D.worldBlock2E6C, (D.targetsDone) * 4)).y - D.ourZ);
                    if ((sub_c987(dx, dz) < 0x200) && (D.targetsDone < 3)) {
                        ++D.targetsDone;
                        strcpy(D.messageBuf, D.strWaypoint2);
                        strcat(D.messageBuf, itoa(D.targetsDone, D.digitBuf, 10));
                        strcat(D.messageBuf, D.strReached);
                        showMessage(D.messageBuf);
                    }
                    D.waypointBearing = sub_c9d6(dx, -dz);
                    posg = i16(clampRange((idiv(i16(D.waypointBearing - D.ourHead) >> 6, 3)) + 0x9f, 0x59, 0xe5));
                    setMfdColor(11);
                    if (D.byte_294a === 2) {
                        drawMfdLine(posg, 0x11, posg, 0x11);
                        drawMfdLine(posg - 1, 0x12, posg + 1, 0x12);
                    } else {
                        drawMfdLine(posg - 2, 0xb, posg, 0xd);
                        drawMfdLine(posg, 0xd, posg + 2, 0xb);
                        drawMfdLine(posg - 2, 0xb, posg + 2, 0xb);
                    }
                }
            } else {
                if (!(D.word_3632 & 8)) {
                    D.waypointBearing = sub_c9d6(at(Point16, ptrAdd(D.worldBlock2E6C, (D.targetsDone) * 4)).x - D.ourX, -(at(Point16, ptrAdd(D.worldBlock2E6C, (D.targetsDone) * 4)).y - D.ourZ));
                    posg = i16(clampRange((idiv(i16(D.waypointBearing - D.ourHead) >> 6, 7)) + 0x9f, 0x82, 0xbc));
                    setMfdColor(11);
                    drawMfdLine(posg, 0x1b, posg, 0x1b);
                    drawMfdLine(posg - 1, 0x1c, posg + 1, 0x1c);
                }
                if (D.byte_294a) {
                    drawNumber(D.word_b168, 0x67, 0x3a, D.ilsColor);
                    drawNumberRight(shown, 0xda, 0x3a, D.ilsColor);
                    if (D.byte_294a === 2) {
                        drawNumber(idiv(u16(D.ourHead), 0xb6), 0x9a, 0x14, D.ilsColor);
                    }
                }
            }
        }
    }
    if ((D.messageTimer !== 0) && (((D.keyFlags === 0) && (D.byte_294b === 0)) || (D.word_365a !== 0))) {
        drawStringActivePage2(D.shownMessage, 0xa0 - ((strlen(D.shownMessage) & (~1)) * 2), 0x14, D.ilsColor);
        --D.messageTimer;
    }
    if (D.keyFlags === 0x42) {
        drv_1ec(2, 0xc4, 0xb9, D.adiPage, 0xc4, 0xb9, 0x1e, 5);
        ultoa(shown, D.numText, 10);
        drawStringActivePage(D.numText, 0xc8, 0xb9, 0x29);
        drv_1ec(D.adiPage, 0xc4, 0xb9, 1 - D.adiPage, 0xc4, 0xb9, 0x1e, 5);
    }
}

export function updateMissiles(): void {
    let objb: number = 0;
    let tgtAltm: number = 0;
    let tgtZd: number = 0;
    let u2cc: number = 0;
    let tgtXf: number = 0;
    let u26: number = 0;
    let dPitch: number = 0;
    let guidancel: number = 0;
    let jb: number = 0;
    let deliveredh: number = 0;
    let ic: number = 0;
    let dHeadf: number = 0;
    let u18n: number = 0;
    let step: number = 0;
    let u14: number = 0;
    let target: number = 0;
    let typeb: number = 0;
    let rangeg: number = 0;
    let dist: number = 0;
    let u8c: number = 0;
    let bearingh: number = 0;
    let seec: number = 0;
    let seene: number = 0;
    structAssign(D.savedObject0, D.worldObjects[0]);
    setIndicator(0, 0);
    setIndicator(1, 0);
    setIndicator(8, (D.word_ded6 && (D.frameCounter & 1) ? 0x11 : 3));
    if (D.decoys[0].timer) {
        tgtXf = i16(D.decoys[0].x);
        tgtZd = i16(D.decoys[0].z);
    } else {
        tgtXf = i16(D.ourX);
        tgtZd = i16(D.ourZ);
    }
    for (ic = i16(0); ic < 12; ic = i16(ic + 1)) {
        if (!D.missiles[ic].time) {
            continue;
        }
        bearingh = i16(seec = i16(0));
        guidancel = i16(D.missileTypes[typeb = i16(D.missiles[ic].type)].guidance);
        if (ic < 8) {
            tgtAltm = i16(D.ourAlt);
            seec = i16(missileSeesTarget(ic, tgtXf, tgtZd, tgtAltm, guidancel));
            rangeg = u16(D.seekerRange);
            bearingh = i16(D.seekerBearing);
            if ((((D.statusFlags & 0x10) && (guidancel > 0)) || ((D.statusFlags & 0x20) && (guidancel <= 0))) || ((D.word_3d62 < D.word_9f64) && (D.missiles[ic].type !== 0x21))) {
                if (((u16((D.skillLevel << 8) + 0x180) < rangeg) || (guidancel === 1)) || (guidancel === (-1))) {
                    bearingh = i16(D.missiles[ic].heading);
                    seec = i16(0);
                }
            }
            for (jb = i16(1); jb < 4; jb = i16(jb + 1)) {
                if (((D.decoys[jb].type === 1) && (guidancel <= 0)) || ((D.decoys[jb].type === 2) && (((guidancel === 1) || (guidancel === 2)) || ((guidancel === 3) && (abs(abs(i8((bearingh - D.ourHead) >> 8)) - 0x40) < (-((D.skillLevel * 12) - 0x40))))))) {
                    if ((seene = i16(missileSeesTarget(ic, D.decoys[jb].x, D.decoys[jb].z, D.ourAlt, guidancel))) !== 0) {
                        bearingh = i16(seene);
                        seec = i16(0);
                    }
                }
            }
            if (rangeg > 0x200) {
                if ((D.missiles[ic].site > 2) && (!(D.worldObjects[D.missiles[ic].site].flags & 0x10))) {
                    seec = i16(0);
                }
                if ((D.missiles[ic].site <= 0) && (!(D.aircraft[-D.missiles[ic].site].flags & 8))) {
                    seec = i16(0);
                }
            }
            if (((D.missileTypes[typeb].speed >> 6) > D.missiles[ic].speed) && (D.frameCounter & 1)) {
                ++D.missiles[ic].speed;
            }
        } else {
            rangeg = u16(0x7fff);
            if (guidancel === 7) {
                for (jb = i16(0); jb < D.aircraftCount; jb = i16(jb + 1)) {
                    if ((D.aircraft[jb].flags & 2) && D.aircraft[jb].speed) {
                        seene = i16(missileSeesTarget(ic, D.aircraft[jb].x, D.aircraft[jb].z, D.aircraft[jb].alt, guidancel));
                        if (((u16(D.seekerRange)) < rangeg) && seene) {
                            bearingh = i16(D.seekerBearing);
                            rangeg = u16(D.seekerRange);
                            target = i16(jb);
                            tgtAltm = i16(D.aircraft[jb].alt);
                            seec = i16(1);
                            if (rangeg < 0x180) {
                                D.aircraft[jb].flags = D.aircraft[jb].flags | 0x10;
                            }
                        }
                    }
                }
            }
            if (((D.missileTypes[typeb].speed >> 6) > D.missiles[ic].speed) && (D.frameCounter & 1)) {
                ++D.missiles[ic].speed;
                bearingh = i16(D.missiles[ic].heading);
            }
            if ((((guidancel === 4) || (guidancel === 6)) || (guidancel === 5)) && (D.missiles[ic].unk14 !== (-1))) {
                if (((jb = i16(D.missiles[ic].unk14)) === 0) && ((D.missiles[ic].unk18[0] !== D.worldObjects[0].x) || (D.missiles[ic].unk18[1] !== D.worldObjects[0].z))) {
                    findTileTarget(D.missiles[ic].unk18[0], D.missiles[ic].unk18[1]);
                    D.worldObjects[0].flags = (D.worldObjects[0].flags & ~0xffff) | ((0) & 0xffff);
                }
                if ((seene = i16(missileSeesTarget(ic, D.worldObjects[jb].x, D.worldObjects[jb].z, 0, guidancel))) !== 0) {
                    bearingh = i16(D.seekerBearing);
                    rangeg = u16(D.seekerRange);
                    target = i16(jb);
                    tgtAltm = i16(0);
                    seec = i16(1);
                }
            }
            if ((typeb === 0x1c) && (D.word_3d66 !== (-1))) {
                if ((seene = i16(missileSeesTarget(ic, D.worldObjects[D.word_3d66].x, D.worldObjects[D.word_3d66].z, 0, guidancel))) !== 0) {
                    bearingh = i16(D.seekerBearing);
                    rangeg = u16(D.seekerRange);
                    target = i16(D.word_3d66);
                    tgtAltm = i16(0);
                    seec = i16(1);
                }
            }
        }
        if ((((seec && (ic < 8)) && (abs(D.seekerBearing - D.missiles[ic].heading) < 0x1000)) && (!(D.word_3632 & 1))) && (!D.decoys[0].timer)) {
            if ((guidancel <= 0) && (D.frameCounter & 2)) {
                setIndicator(1, 0x29);
            }
            if ((guidancel !== 0) && (!(D.frameCounter & 2))) {
                setIndicator(0, 0x11);
            }
            if ((!(D.frameCounter & 3)) && ((u16(D.missiles[ic].speed << 4)) > rangeg)) {
                playSound(9, 1);
            }
        }
        if (bearingh && seec) {
            dHeadf = i16(bearingh - D.missiles[ic].heading);
            if (ic < 8) {
                dHeadf = i16(clampRange(dHeadf, (0xff - D.skillLevel) << 8, (D.skillLevel + 1) << 8));
            }
            dHeadf = i16(clampRange(dHeadf, -(D.missileTypes[typeb].turn << 7), D.missileTypes[typeb].turn << 7));
            D.missiles[ic].heading = D.missiles[ic].heading + (idiv(dHeadf << 2, D.word_3660));
            D.missiles[ic].unkC = dHeadf << 1;
            if ((ic < 8) && (rangeg < 0x400)) {
                bearingh = i16(sub_c9d6((tgtAltm - D.missiles[ic].y) >> 4, abs(rangeg)));
            } else {
                bearingh = i16(sub_c9d6(((tgtAltm - D.missiles[ic].y) >> 5) + ((abs(rangeg) > 0x140 ? abs(rangeg) >> 3 : 0)), abs(rangeg)));
            }
            dPitch = i16(bearingh - D.missiles[ic].pitch);
            if (ic < 8) {
                dPitch = i16(clampRange(dPitch, ((-1) - D.skillLevel) << 9, (D.skillLevel + 1) << 9));
            }
            dPitch = i16(clampRange(dPitch, -(D.missileTypes[typeb].turn << 8), D.missileTypes[typeb].turn << 8));
            D.missiles[ic].pitch = D.missiles[ic].pitch + (idiv(dPitch << 2, D.word_3660));
        } else if ((D.missiles[ic].pitch > 0) && (typeb !== 0x1e)) {
            D.missiles[ic].pitch = D.missiles[ic].pitch - (idiv(sub_cb39(D.missiles[ic].pitch) << 11, D.word_3660));
        }
        if ((typeb === 0x1c) && (D.missiles[ic].pitch > (-0x800))) {
            D.missiles[ic].pitch = -0x800;
        }
        if ((typeb === 0x1e) || (D.missiles[ic].y === 1)) {
            D.missiles[ic].pitch = D.missiles[ic].pitch - (idiv(0x800, D.word_3660));
            if (D.missiles[ic].site > D.missiles[ic].pitch) {
                D.missiles[ic].pitch = D.missiles[ic].site;
            }
        }
        step = i16(idiv(sub_cb07(D.missiles[ic].pitch, D.missiles[ic].speed) << 2, D.word_3660));
        D.missiles[ic].x = D.missiles[ic].x + sub_caee(D.missiles[ic].heading, step);
        D.missiles[ic].z = D.missiles[ic].z - sub_cb07(D.missiles[ic].heading, step);
        D.missiles[ic].y = D.missiles[ic].y + sub_caee(D.missiles[ic].pitch, idiv(D.missiles[ic].speed << 7, D.word_3660));
        --D.missiles[ic].time;
        D.posVisibleFlag = (D.posVisibleFlag & ~0xff) | ((0) & 0xff);
        if (!((ic ^ D.frameCounter) & 3)) {
            drawTileObjectAt(D.missiles[ic].x, D.missiles[ic].z, D.missiles[ic].y);
        }
        if ((D.missiles[ic].y < 0) || (i8(D.posVisibleFlag))) {
            D.impactX = D.missiles[ic].x;
            D.impactZ = D.missiles[ic].z;
            D.impactAlt = D.missiles[ic].y;
            D.word_9d0c = -6;
            D.missiles[ic].time = 0;
            drawViewDirection();
            strcpy(D.messageBuf, D.weapons[D.missiles[ic].unk12].name);
            if (((typeb === 0x1e) || (typeb === 0x1d)) || (typeb === 0x1c)) {
                if (D.missiles[ic].type !== 0x26) {
                    playSound(5, 2);
                    strcat(D.messageBuf, D.strMisses);
                    if (((objb = i16(findTileTarget(D.impactX, D.impactZ))) !== (-1)) && (!(D.worldObjects[objb].flags & 0x80))) {
                        dist = u16(sub_c987(D.impactX - (i16(at(TileObject, D.foundObject).x >> 5)), D.impactZ - (0x8000 - (i16(at(TileObject, D.foundObject).y >> 5)))));
                        if ((u16(idiv(damageFactor(D.missiles[ic].unk12, objb) << 6, D.skillLevel + 2))) > dist) {
                            destroyObject(objb);
                            strcat(D.messageBuf, D.strDestroyedBy);
                            strcat(D.messageBuf, D.weapons[D.missiles[ic].unk12].name);
                            D.word_9d0c = 0x10;
                            D.impactAlt = 0;
                        }
                    }
                    showMessage(D.messageBuf);
                    dist = u16(sub_c987(D.ourX - D.missiles[ic].x, D.ourZ - D.missiles[ic].z) + ((u16(D.ourAlt)) >> 5));
                    if ((u16(D.skillLevel << 5)) > dist) {
                        damageSystems();
                        strcpy(D.messageBuf, D.strBlastDamage);
                    }
                } else {
                    for (jb = i16(deliveredh = i16(0)); jb < 2; jb = i16(jb + 1)) {
                        dist = u16(D.missionTargets[jb].obj);
                        if ((((u16(sub_c987(D.missiles[ic].x - D.worldObjects[dist].x, D.missiles[ic].z - D.worldObjects[dist].z))) < 0x100) && (D.missionTargets[jb].unk0 === 3)) && (D.missionTime < D.word_de88)) {
                            showMessage(D.strEquipmentDelivered);
                            targetDestroyed(jb);
                            deliveredh = i16(1);
                        }
                    }
                    if (!deliveredh) {
                        showMessage(D.strBadDrop);
                    }
                }
            } else if (ic >= 8) {
                strcat(D.messageBuf, D.strGroundImpact);
                showMessage(D.messageBuf);
            }
        }
        if (((u16(idiv(D.missiles[ic].speed << 3, D.word_3660))) > ((abs(tgtAltm - D.missiles[ic].y) >> 5) + rangeg)) && seec) {
            if (ic < 8) {
                if (D.missiles[ic].time > (D.word_3660 << 2)) {
                    D.impactX = D.missiles[ic].x;
                    D.impactZ = D.missiles[ic].z;
                    D.impactAlt = D.missiles[ic].y;
                    D.word_9d0c = 0x10;
                    D.missiles[ic].time = D.word_3660 << 1;
                    if (!D.decoys[0].timer) {
                        strcpy(D.messageBuf, D.strHitBy);
                        strcat(D.messageBuf, D.missileTypes[typeb].name);
                        showMessage(D.messageBuf);
                        damageSystems();
                        if (!(D.statusFlags & 0x1000)) {
                            logEvent(5, typeb);
                        }
                    }
                }
            } else {
                if (guidancel === 7) {
                    D.impactX = D.missiles[ic].x = D.aircraft[target].x;
                    D.impactZ = D.missiles[ic].z = D.aircraft[target].z;
                    D.impactAlt = D.missiles[ic].y = D.aircraft[target].alt;
                    D.word_9d0c = 0x10;
                    D.missiles[ic].time = D.word_3660 << 1;
                    destroyAircraft(target);
                } else {
                    drawViewDirection();
                    D.impactX = D.worldObjects[target].x;
                    D.impactZ = D.worldObjects[target].z;
                    D.impactAlt = D.missiles[ic].time = 0;
                    D.word_9d0c = 0x10;
                    if (damageFactor(D.missiles[ic].unk12, target) > sub_cb62(4)) {
                        destroyObject(target);
                    } else {
                        strcpy(D.messageBuf, D.strIneffective);
                    }
                    D.word_3d62 = D.word_b286;
                    D.alertX = D.impactX;
                    D.alertZ = D.impactZ;
                    D.alertAlt = 3000;
                }
                strcat(D.messageBuf, D.strHitBy2);
                strcat(D.messageBuf, D.missileTypes[typeb].name);
                showMessage(D.messageBuf);
            }
        }
        if (((ic < 8) && D.missiles[ic].time) && (D.frameCounter & 1)) {
            plotMapPoint(D.missiles[ic].x, D.missiles[ic].z, 0x11); // through a 3-argument pointer: big is what is on the stack
        }
    }
    structAssign(D.worldObjects[0], D.savedObject0);
}
