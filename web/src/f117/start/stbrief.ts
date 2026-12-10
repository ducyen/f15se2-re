/* Translated from stbrief.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, MenuItem, Target, TextCtx, WorldObject } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { missionGenerate } from './stgen';
import { waitMenuChoice } from './stinput';
import { sub_0f4e } from './stload';
import { drawText, fadeIn, fadeOut, hideCursor, loadPicture, menuItemAt, queuePalette, runMenu, setMouse } from './stscreen';
import { describeTarget, drawImage, drawMapCircle, drawMapLabel, drawMapLine, drawTextCentered, layoutText, restoreBoxRect, showTextBox, waitButton } from './stui';
import { drv_6a8a, drv_6bb1, fillBox, sprintf, strcat, strlen, sub_826c, waitFrame } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function briefingScreen(): Promise<number> {
    let i: number = 0;
    let unused: number = 0;
    let c: number = 0;
    let itema: number = 0;
    (await sub_0f4e());
    for (; ; ) {
        switch (c = i16((await runMenu(D.briefMenu)))) {
        case 1:
            D.mapView = 1;
            break;
        case 2:
            D.mapView = 2;
            break;
        case 3:
            D.mapView = 3;
            break;
        case 4:
            for (i = u16(0); i < D.briefTargetCount; i = u16(i + 1)) {
                if (at(WorldObject, ptrAdd(D.worldObjects, (D.briefTargets[(i) * 2 + 0]) * 16)).unitType !== 0) {
                    at(WorldObject, ptrAdd(D.worldObjects, (D.briefTargets[(i) * 2 + 0]) * 16)).targetFlags = at(WorldObject, ptrAdd(D.worldObjects, (D.briefTargets[(i) * 2 + 0]) * 16)).targetFlags | 0x4000;
                }
                if (at(WorldObject, ptrAdd(D.worldObjects, (D.briefTargets[(i) * 2 + 1]) * 16)).unitType !== 0) {
                    at(WorldObject, ptrAdd(D.worldObjects, (D.briefTargets[(i) * 2 + 1]) * 16)).targetFlags = at(WorldObject, ptrAdd(D.worldObjects, (D.briefTargets[(i) * 2 + 1]) * 16)).targetFlags | 0x4000;
                }
            }
            (await drawBriefMap(1));
            break;
        case 5:
            for (i = u16(0); i < D.briefTargetCount; i = u16(i + 1)) {
                if (D.worldObjects[D.briefTargets[(i) * 2 + 0]].unitType !== 0) {
                    D.worldObjects[D.briefTargets[(i) * 2 + 0]].targetFlags = D.worldObjects[D.briefTargets[(i) * 2 + 0]].targetFlags & (~0x4000);
                }
                if (D.worldObjects[D.briefTargets[(i) * 2 + 1]].unitType !== 0) {
                    D.worldObjects[D.briefTargets[(i) * 2 + 1]].targetFlags = D.worldObjects[D.briefTargets[(i) * 2 + 1]].targetFlags & (~0x4000);
                }
            }
            (await drawBriefMap(1));
            break;
        case 6:
            (await missionOrders());
            break;
        case 7:
            hideCursor();
            return i16(3);
        case 8:
            D.flag_d2a2 = 0;
            (await briefingSetup());
            break;
        case 0x63:
            hideCursor();
            return i16(0);
        case 0x120:
            if (D.mapView !== 1) {
                break;
            }
            itema = u8(menuItemAt(D.briefMenu.items, D.briefMenu.count));
            if (itema > 8) {
                restoreBoxRect();
            }
            D.rangeMax = D.rangeMax ^ 1;
            (await drawBriefMap(1));
            if (itema > 8) {
                showSiteInfo(itema - 9);
            }
            break;
        default:
            if (D.briefMenu.count > c) {
                if (D.worldObjects[D.briefTargets[(c - 9) * 2 + 0]].unitType !== 0) {
                    D.worldObjects[D.briefTargets[(c - 9) * 2 + 0]].targetFlags = D.worldObjects[D.briefTargets[(c - 9) * 2 + 0]].targetFlags ^ 0x4000;
                }
                if (D.worldObjects[D.briefTargets[(c - 9) * 2 + 1]].unitType !== 0) {
                    D.worldObjects[D.briefTargets[(c - 9) * 2 + 1]].targetFlags = D.worldObjects[D.briefTargets[(c - 9) * 2 + 1]].targetFlags ^ 0x4000;
                }
                restoreBoxRect();
                (await drawBriefMap(1));
                queuePalette(c + 0xb7, ptrAdd(D.rgb11ac, 3), 1);
                showSiteInfo(c - 9);
            }
            break;
        }
        if (D.shownView !== D.mapView) {
            if (D.shownView !== 0) {
                queuePalette(0x100 - D.shownView, D.rgb11c4, 1);
            }
            queuePalette(0x100 - D.mapView, ptrAdd(D.rgb11c4, 3), 1);
            D.shownView = D.mapView;
            (await drawBriefMap(1));
        }
    }
}

export function briefHover(): void {
    let kd: number = 0;
    let item: number = 0;
    let unused: number = 0;
    item = u8(menuItemAt(D.briefMenu.items, D.briefMenu.count));
    if (item !== D.byte_d096) {
        showHelpText(item);
        if (D.byte_d096 !== 0) {
            if (D.byte_d096 > 8) {
                restoreBoxRect();
                kd = i16(D.byte_d096 - 9);
                if ((D.worldObjects[D.briefTargets[(kd) * 2 + 0]].unitType !== 0) || (D.worldObjects[D.briefTargets[(kd) * 2 + 1]].unitType !== 0)) {
                    queuePalette(D.byte_d096 + 0xb7, ptrAdd(D.palette, (D.byte_d096 + 0xb7) * 3), 1);
                }
            } else if (D.mapView !== D.byte_d096) {
                queuePalette(0x100 - D.byte_d096, D.rgb11c4, 1);
            }
        }
        if (item !== 0) {
            if (item > 8) {
                showSiteInfo(kd = i16(item - 9));
                if ((D.worldObjects[D.briefTargets[(kd) * 2 + 0]].unitType !== 0) || (D.worldObjects[D.briefTargets[(kd) * 2 + 1]].unitType !== 0)) {
                    queuePalette(item + 0xb7, ptrAdd(D.rgb11ac, 3), 1);
                }
            } else if (D.mapView !== item) {
                queuePalette(0x100 - item, D.bytes11be, 1);
            }
        }
    }
    D.byte_d096 = item;
}

export async function briefingSetup(): Promise<void> {
    drv_6a8a(3, 0, 0, 0, 0, 0, 0x140, 0xc8);
    drv_6a8a(3, 0, 0, 1, 0, 0, 0x140, 0xc8);
    copyStruct(ptrAdd(D.palette, 0xff * 3), copyStruct(ptrAdd(D.palette, 0xfe * 3), copyStruct(ptrAdd(D.palette, 0xfd * 3), D.rgb11c4, 3), 3), 3);
    copyStruct(ptrAdd(D.palette, (0x100 - D.mapView) * 3), ptrAdd(D.rgb11c4, 3), 3);
    (await fadeIn(1));
    (await waitMenuChoice(10));
    if (D.flag_d2a2 === 0) {
        showTextBox(D.strDecoding, 0xa0, 0x64, 4, 1, 0xa0);
        missionGenerate();
        (await waitMenuChoice(0x46));
        restoreBoxRect();
    }
    buildTargetList();
    drv_6a8a(4, 0, 0, 1, 0, 0, 0x140, 0xa9);
    drv_6a8a(4, 0, 0, 0, 0, 0, 0x140, 0xa9);
    (await drawBriefMap(0));
    D.flag_d2a2 = 1;
    showHelpText(0);
    D.byte_d096 = 0;
}

export async function drawBriefMap(flag: number = 0): Promise<void> {
    flag = i8(flag);
    drv_6a8a(4, 0, 0, 1, 0, 0, 0x140, 0xa9);
    flag = i8((await drawTargetMarkers(flag)));
    (await drawRoute(flag));
    switch (D.mapView) {
    case 1:
    case 2:
        drawSiteRanges();
        break;
    case 3:
        drawForces();
        break;
    }
    drawImage(D.textCtx, 0xe5, 0x32, D.imgCompass);
    (await waitFrame());
    drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xa9);
}

export async function drawRoute(flag: number = 0): Promise<void> {
    flag = i8(flag);
    let t1xb: number = 0;
    let namen: any = 0;
    let starta: any = 0;
    let t2i: any = 0;
    let t1j: any = 0;
    let syc: number = 0;
    let land: any = 0;
    let bufb = new Int8Array(256);
    let lyj: number = 0;
    let sxd: number = 0;
    let lxk: number = 0;
    let ctx: any = 0;
    let t2y: number = 0;
    let t1y: number = 0;
    let t2x: number = 0;
    starta = D.worldObjects[D.targets[0].baseIdx];
    t1j = D.worldObjects[D.targets[0].targetIdx];
    t2i = D.worldObjects[D.targets[1].targetIdx];
    land = D.worldObjects[D.targets[1].baseIdx];
    sxd = i16(idiv(at(WorldObject, starta).x_coord, 0x92));
    syc = i16(idiv(at(WorldObject, starta).y_coord, 0xc3));
    t1xb = i16(idiv(at(WorldObject, t1j).x_coord, 0x92));
    t1y = i16(idiv(at(WorldObject, t1j).y_coord, 0xc3));
    t2x = i16(idiv(at(WorldObject, t2i).x_coord, 0x92));
    t2y = i16(idiv(at(WorldObject, t2i).y_coord, 0xc3));
    lxk = i16(idiv(at(WorldObject, land).x_coord, 0x92));
    lyj = i16(idiv(at(WorldObject, land).y_coord, 0xc3));
    drawImage(D.fillRect, sxd - 1, syc - 2, D.imgBase);
    drawImage(ctx = D.textCtx, sxd - 1, syc - 2, D.imgBase);
    if (flag === 0) {
        namen = D.wldOffsets[(at(WorldObject, starta).unitRef ? at(WorldObject, starta).unitRef : u8(at(WorldObject, starta).objectIdx))];
        sprintf(bufb, D.fmtDepart1, namen, D.timeStr1);
        showTextBox(bufb, sxd, syc + 0x18, 3, 1, 0x78);
        flag = i8((await waitMenuChoice(0xf0)));
        restoreBoxRect();
    }
    flag = i8((await drawMapLine(sxd, syc, t1xb, t1y, flag)));
    drawImage(D.fillRect, t1xb - 1, t1y - 1, D.imgTarget);
    drawImage(D.textCtx, t1xb - 1, t1y - 1, D.imgTarget);
    if (flag === 0) {
        describeTarget(D.targets[0], bufb);
        showTextBox(bufb, t1xb, t1y + 0x18, 3, 1, 0x78);
        flag = i8((await waitMenuChoice(0xf0)));
        restoreBoxRect();
    }
    flag = i8((await drawMapLine(t1xb, t1y, t2x, t2y, flag)));
    drawImage(D.fillRect, t2x - 1, t2y - 1, D.imgTarget);
    drawImage(D.textCtx, t2x - 1, t2y - 1, D.imgTarget);
    if (flag === 0) {
        describeTarget(D.targets[1], bufb);
        showTextBox(bufb, t2x, t2y + 0x18, 3, 1, 0x78);
        flag = i8((await waitMenuChoice(0xf0)));
        restoreBoxRect();
    }
    flag = i8((await drawMapLine(t2x, t2y, lxk, lyj, flag)));
    drawImage(D.fillRect, lxk - 1, lyj - 2, D.imgBase);
    drawImage(D.textCtx, lxk - 1, lyj - 2, D.imgBase);
    if (flag === 0) {
        namen = D.wldOffsets[(at(WorldObject, land).unitRef ? at(WorldObject, land).unitRef : u8(at(WorldObject, land).objectIdx))];
        sprintf(bufb, D.fmtLand1, namen);
        showTextBox(bufb, lxk, lyj + 0x18, 3, 1, 0x78);
        flag = i8((await waitMenuChoice(0xf0)));
        restoreBoxRect();
    }
    at(TextCtx, ctx).f4 = 1;
    at(TextCtx, ctx).fc = 4;
    if (D.targets[0].baseIdx === D.targets[1].baseIdx) {
        drawMapLabel(D.strLabelTL, starta, t1j, t2i);
    } else {
        drawMapLabel(D.strLabelT, starta, t1j, t2i);
        drawMapLabel(D.strLabelL, land, t1j, t2i);
    }
    drawMapLabel(D.strLabel1, t1j, starta, t2i);
    drawMapLabel(D.strLabel2, t2i, t1j, land);
}

export function drawSiteRanges(): void {
    let woc: any = 0;
    let i: number = 0;
    let rd: number = 0;
    let doppler: number = 0;
    let colora: number = 0;
    colora = i16(0xc0);
    for (i = u16(0); i < D.briefTargetCount; i = u16(i + 1), colora = i16(colora + 1)) {
        woc = D.worldObjects[D.briefTargets[(i) * 2 + 0]];
        if (at(WorldObject, woc).unitType === 0) {
            woc = D.worldObjects[D.briefTargets[(i) * 2 + 1]];
        }
        if (at(WorldObject, woc).unitType === 0) {
            continue;
        }
        if (D.mapView === 2) {
            rd = i16(D.samTypes[at(WorldObject, woc).unitType].range << 6);
            doppler = i16(1);
        } else {
            rd = i16(((D.rangeMax === 1 ? D.radarTypes[at(WorldObject, woc).unitType].range : idiv(D.radarTypes[at(WorldObject, woc).unitType].range * D.radarTypes[at(WorldObject, woc).unitType].mult, 16))) << 6);
            if (D.radarTypes[at(WorldObject, woc).unitType].flags & 1) {
                doppler = i16(1);
            } else {
                doppler = i16(0);
            }
        }
        if (at(WorldObject, woc).targetFlags & 0x40) {
            copyStruct(ptrAdd(D.palette, colora * 3), D.rgb11ac, 3);
        } else {
            copyStruct(ptrAdd(D.palette, colora * 3), ptrAdd(D.rgb11ac, 0xf), 3);
        }
        if (at(WorldObject, woc).targetFlags & 0x4000) {
            drawMapCircle(at(WorldObject, woc).x_coord, at(WorldObject, woc).y_coord, rd, colora, doppler);
        }
    }
    queuePalette(0xc0, ptrAdd(D.palette, 0xc0 * 3), D.briefTargetCount);
}

export async function drawTargetMarkers(flag: number = 0): Promise<number> {
    flag = i8(flag);
    let x2: number = 0;
    let i: number = 0;
    let y: number = 0;
    let x: number = 0;
    let wo: any = 0;
    let sega: number = 0;
    for (i = u16(0); i < D.briefTargetCount; i = u16(i + 1)) {
        if (flag === 0) {
            flag = i8((await waitMenuChoice(8)));
            drv_6bb1(0x1c);
        }
        wo = D.worldObjects[D.briefTargets[(i) * 2 + 0]];
        x = i16(D.briefMenu.items[8 + i].x1 + 6);
        y = i16(D.briefMenu.items[8 + i].y1 + 5);
        if (D.briefTargets[(i) * 2 + 1] !== 0) {
            if (D.mapView === 1) {
                sega = u16(D.imgRadar);
                x = i16(x - 2);
                x2 = i16(x + 5);
            } else {
                sega = u16(D.imgSite);
                x = i16(x - 1);
                x2 = i16(x + 3);
            }
            drawImage(D.textCtx, x, y, sega);
            drawImage(D.textCtx, x2, y, D.imgAirbase);
            if (flag === 0) {
                drawImage(D.fillRect, x, y, sega);
                drawImage(D.fillRect, x2, y, D.imgAirbase);
            }
        } else {
            if (at(WorldObject, wo).unitType !== 0) {
                if (at(WorldObject, wo).targetFlags & 8) {
                    sega = u16(D.imgShip);
                } else if (D.mapView === 1) {
                    sega = u16(D.imgRadar);
                    x = i16(x - 1);
                } else {
                    sega = u16(D.imgSite);
                }
            } else {
                sega = u16(D.imgAirbase);
            }
            drawImage(D.textCtx, x, y, sega);
            if (flag === 0) {
                drawImage(D.fillRect, x, y, sega);
            }
        }
    }
    return i16(flag);
}

export function drawForces(): void {
    let rowf: number = 0;
    let col: number = 0;
    let msg: number = 0;
    msg = i8(0x64);
    for (col = u16(0); col < 16; col = u16(col + 1)) {
        for (rowf = u16(0); rowf < 16; rowf = u16(rowf + 1)) {
            if (D.terrainGrid[(rowf) * 16 + col] & 0x10) {
                msg = i8(0x65);
                drawImage(D.textCtx, col = u16(idiv(col * 0x7ff, 0x92)), rowf = u16(idiv(rowf * 0x7ff, 0xc3)), D.imgForces);
            }
        }
    }
    showHelpText(msg);
}

export function showHelpText(what: number = 0): void {
    what = i16(what);
    let msgh: any = 0;
    let ctx: any = 0;
    D.textCtx.f4 = 0xe2;
    fillBox(ctx = D.textCtx, 0x57, 0xb4, 0xea, 0xc4);
    D.textCtx.fc = 4;
    D.textCtx.f4 = 0xf;
    D.textCtx.f6 = 8;
    switch (what) {
    case 1:
        msgh = D.strHelpRadar;
        break;
    case 2:
        msgh = D.strHelpSam;
        break;
    case 6:
        msgh = D.strHelpOrders;
        break;
    case 3:
        msgh = D.strHelpForces;
        break;
    case 4:
        msgh = D.strHelpAll;
        break;
    case 5:
        msgh = D.strHelpErase;
        break;
    case 7:
        msgh = D.strHelpArm;
        break;
    case 8:
        msgh = D.strHelpNew;
        break;
    case 0x65:
        msgh = D.strForces;
        break;
    case 0x64:
        msgh = D.strNoForces;
        break;
    default:
        msgh = D.strHelpEscape;
        break;
    }
    layoutText(ctx, msgh, 0x57, 0xb4, 0x92, 8, 1);
    drv_6a8a(1, 0x57, 0xb4, 0, 0x57, 0xb4, 0x92, 0x10);
}

export function showSiteInfo(k: number = 0): void {
    k = i16(k);
    let radar: any = 0;
    let rh: number = 0;
    let sg: any = 0;
    let j: number = 0;
    let line = new Int8Array(80);
    let basej: any = 0;
    let text = new Int8Array(256);
    radar = basej = 0;
    for (j = i16(0); j < 2; j = i16(j + 1)) {
        if (D.worldObjects[D.briefTargets[(k) * 2 + j]].unitType !== 0) {
            radar = D.worldObjects[D.briefTargets[(k) * 2 + j]];
        }
        if (D.worldObjects[D.briefTargets[(k) * 2 + j]].targetFlags & 1) {
            basej = D.worldObjects[D.briefTargets[(k) * 2 + j]];
        }
    }
    text[0] = 0;
    if (basej !== 0) {
        strcat(text, D.strAirbaseData);
        sg = D.wldOffsets[(at(WorldObject, basej).unitRef ? at(WorldObject, basej).unitRef : u8(at(WorldObject, basej).objectIdx))];
        sprintf(line, D.fmtLoc1, sg);
        strcat(text, line);
        strcat(text, (at(WorldObject, basej).targetFlags & 0x100 ? D.strNeutral1 : (at(WorldObject, basej).targetFlags & 0x400 ? D.strFriendly : D.strHostile)));
        if (at(WorldObject, basej).patrolCount !== 0) {
            sprintf(line, D.fmtFgtrType, D.planes[at(WorldObject, basej).occupantType].name);
            strcat(text, line);
            sprintf(line, D.fmtSqdrns, at(WorldObject, basej).patrolCount);
            strcat(text, line);
        }
    }
    if (radar !== 0) {
        if (basej !== 0) {
            strcat(text, D.strNewline);
        }
        strcat(text, D.strRadarData);
        if (basej === 0) {
            sg = D.wldOffsets[(at(WorldObject, radar).unitRef ? at(WorldObject, radar).unitRef : u8(at(WorldObject, radar).objectIdx))];
            sprintf(line, D.fmtLoc2, sg);
            strcat(text, line);
            if (at(WorldObject, radar).targetFlags & 0x100) {
                strcat(text, D.strNeutral2);
            }
        }
        if (D.radarTypes[at(WorldObject, radar).unitType].flags & 1) {
            sg = D.strDoppler;
        } else {
            sg = D.strPulse;
        }
        sprintf(line, D.fmtType, D.radarTypes[at(WorldObject, radar).unitType].name, sg);
        strcat(text, line);
        if (D.rangeMax === 1) {
            rh = i16(D.radarTypes[at(WorldObject, radar).unitType].range);
            sg = D.strMax;
        } else {
            rh = i16(idiv(D.radarTypes[at(WorldObject, radar).unitType].range * D.radarTypes[at(WorldObject, radar).unitType].mult, 16));
            sg = D.strAvg;
        }
        sprintf(line, D.fmtRdrRng, rh, sg);
        strcat(text, line);
        sprintf(line, D.fmtMslRng, D.samTypes[at(WorldObject, radar).unitType].range);
        strcat(text, line);
        if (at(WorldObject, radar).targetFlags & 0x40) {
            strcat(text, D.strRepair);
        }
        if (at(WorldObject, radar).targetFlags & 0x20) {
            strcat(text, D.strOffAir);
        }
    }
    showTextBox(text, D.mouseX + 0x10, D.mouseY - 0x10, 3, 0, 0x78);
}

export function buildTargetList(): void {
    let j: number = 0;
    let wo2a: any = 0;
    let i: number = 0;
    let my: number = 0;
    let mxa: number = 0;
    let wo: any = 0;
    let itema: any = 0;
    itema = ptrAdd(D.briefMenu.items[0], 8 * 8); // &briefMenu.items[8]: past the declared items[1]
    wo = D.worldObjects;
    for (i = u16(D.briefTargetCount = 0); u16(D.readItemSize) > i; i = u16(i + 1), wo = ptrAdd(wo, +16)) {
        if ((((at(WorldObject, wo).unitType !== 0) || (at(WorldObject, wo).targetFlags & 1)) || (at(WorldObject, wo).targetFlags & 0x200)) && (!(at(WorldObject, wo).targetFlags & 0x800))) {
            if (at(WorldObject, wo).unitType !== 0) {
                at(WorldObject, wo).targetFlags = at(WorldObject, wo).targetFlags & (~0x4000);
            }
            if ((at(WorldObject, wo).targetFlags & 8) && (!(at(WorldObject, wo).targetFlags & 0x400))) {
                j = u16(D.readItemSize);
            } else {
                for (wo2a = D.worldObjects, j = u16(0); j < u16(D.readItemSize); j = u16(j + 1), wo2a = ptrAdd(wo2a, +16)) {
                    if ((((((at(WorldObject, wo2a).unitType !== 0) || (at(WorldObject, wo2a).targetFlags & 1)) || (at(WorldObject, wo2a).targetFlags & 0x200)) && (!(at(WorldObject, wo2a).targetFlags & 0x800))) && (at(WorldObject, wo2a).unitRef === at(WorldObject, wo).unitRef)) && (j !== i)) {
                        break;
                    }
                }
            }
            if (j === D.readItemSize) {
                mxa = u16(idiv(at(WorldObject, wo).x_coord, 0x92));
                my = u16(idiv(at(WorldObject, wo).y_coord, 0xc3));
            } else if (j > i) {
                mxa = u16(idiv(at(WorldObject, wo2a).x_coord + at(WorldObject, wo).x_coord, 0x124));
                my = u16(idiv(at(WorldObject, wo2a).y_coord + at(WorldObject, wo).y_coord, 0x186));
            }
            if (j > i) {
                if (mxa >= 7) {
                    at(MenuItem, itema).x1 = mxa - 7;
                } else {
                    at(MenuItem, itema).x1 = 0;
                }
                if (my >= 7) {
                    at(MenuItem, itema).y1 = my - 7;
                } else {
                    at(MenuItem, itema).y1 = 0;
                }
                at(MenuItem, itema).x2 = at(MenuItem, itema).x1 + 0xe;
                at(MenuItem, itema).y2 = at(MenuItem, itema).y1 + 0xe;
                D.briefTargets[(D.briefTargetCount) * 2 + 0] = i;
                if (j < u16(D.readItemSize)) {
                    D.briefTargets[(D.briefTargetCount) * 2 + 1] = j;
                } else {
                    D.briefTargets[(D.briefTargetCount) * 2 + 1] = 0;
                }
                itema = ptrAdd(itema, +8);
                ++D.briefTargetCount;
            }
        }
    }
    D.briefMenu.count = D.briefTargetCount + 8;
}

export async function missionOrders(): Promise<void> {
    let namen: any = 0;
    let titlem: any = 0;
    let padj: number = 0;
    let bufb = new Int8Array(100);
    let ctx: any = 0;
    loadPicture(3, 4);
    ctx = D.briefCtx;
    D.briefCtx.f6 = -1;
    namen = D.wldOffsets[(D.worldObjects[D.targets[0].baseIdx].unitRef ? D.worldObjects[D.targets[0].baseIdx].unitRef : u8(D.worldObjects[D.targets[0].baseIdx].objectIdx))];
    at(TextCtx, ctx).fc = 4;
    at(TextCtx, ctx).f4 = 0;
    drawTextCentered(ctx, D.str416th, 0xa8, 0x25);
    switch (comm.gameData.field3c) {
    case 0:
        titlem = D.strAirCombatOrders;
        break;
    case 1:
        titlem = D.strGroundStrikeOrders;
        break;
    case 2:
        titlem = D.strAirTrainingOrders;
        break;
    case 3:
        titlem = D.strGroundTrainingOrders;
        break;
    }
    drawTextCentered(ctx, titlem, 0xa8, 0x2d);
    at(TextCtx, ctx).fc = 3;
    sprintf(bufb, D.fmtPilot, D.rankNames[comm.gameData.rank], D.pilots[comm.gameData.pilotIdx].name);
    drawTextCentered(ctx, bufb, 0xa8, 0x36);
    sprintf(bufb, D.fmtDash, namen);
    formatDate(ptrAdd(bufb, strlen(bufb)));
    drawText(ctx, bufb, 0x26, 0x43);
    drawTargetSummary(ctx, 0);
    drawTargetSummary(ctx, 1);
    (await fadeOut(1));
    sub_826c(3);
    drv_6a8a(4, 0, 0, 0, 0, 0, 0x140, 0xc8);
    (await fadeIn(1));
    if ((await waitButton()) !== 2) {
        loadPicture(9, 4);
        drv_6a8a(0, 0x26, 0xba, 4, 0x26, 0, 0x104, 0xe);
        drawText(ctx, D.strFlightPlan, 0x26, 0x12);
        sprintf(bufb, D.fmtDepart2, namen, D.timeStr1);
        drawText(ctx, bufb, 0x26, 0x1e);
        layoutText(ctx, D.briefingText, 0x26, 0x2a, 0x104, 8, 0);
        at(TextCtx, ctx).f4 = 0;
        at(TextCtx, ctx).f6 = -1;
        namen = D.wldOffsets[(D.worldObjects[D.targets[0].baseIdx].unitRef ? D.worldObjects[D.targets[1].baseIdx].unitRef : u8(D.worldObjects[D.targets[1].baseIdx].objectIdx))];
        sprintf(bufb, D.fmtLand2, namen);
        drawText(ctx, bufb, 0x26, 0x46);
        drawText(ctx, D.strRoe, 0x26, 0x56);
        layoutText(ctx, D.roeTexts[comm.gameData.field3a], 0x26, 0x5e, 0x104, 8, 0);
        drawText(ctx, D.strSuggested, 0x26, 0x8c);
        drawText(ctx, D.weaponNames[i8(D.commField38)], 0x40, 0x94);
        drawText(ctx, D.weaponNames[i8(D.commField3a)], 0xb4, 0x94);
        if (comm.gameData.field42 === 0) {
            drawText(ctx, D.weaponNames[i8(D.commField3c)], 0x40, 0x9c);
            drawText(ctx, D.weaponNames[i8(D.commField3e)], 0xb4, 0x9c);
        }
        sprintf(bufb, D.fmtFuel, comm.commData.flightTime);
        drawText(ctx, bufb, 0x26, 0xa8);
        (await fadeOut(1));
        drv_6a8a(4, 0, 0, 0, 0, 0, 0x140, 0xc8);
        (await fadeIn(1));
        (await waitButton());
    }
    (await fadeOut(1));
    loadPicture(comm.gameData.theater + 0x10, 4);
    drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
    sub_826c(2);
    copyStruct(ptrAdd(D.palette, (0x100 - D.mapView) * 3), ptrAdd(D.rgb11c4, 3), 3);
    D.byte_d096 = 0;
    (await fadeIn(1));
    setMouse(0x110, 0x86);
}

export function drawTargetSummary(ctx: any = 0, which: number = 0): void {
    which = u16(which);
    let t: any = 0;
    let text = new Int8Array(256);
    let y: number = 0;
    t = D.targets[which];
    at(TextCtx, ctx).fc = 3;
    at(TextCtx, ctx).f4 = 0;
    if (which === 0) {
        drawText(ctx, D.strPrimarySummary, 0x26, y = i16(0x4e));
    } else {
        drawText(ctx, D.strSecondarySummary, 0x26, y = i16(0x8c));
    }
    layoutText(ctx, D.objectiveTexts[at(Target, t).missionNum], 0x26, y + 8, 0x104, 7, 0);
    y = i16(at(TextCtx, ctx).y + 2);
    at(TextCtx, ctx).f4 = 4;
    drawText(ctx, D.strObjective, 0x26, y);
    at(TextCtx, ctx).f4 = 0;
    describeTarget(t, text);
    layoutText(ctx, text, 0x26, y + 8, 0x104, 6, 0);
}

export function formatDate(out: any = 0): any {
    let year: number = 0;
    let month: number = 0;
    let day: number = 0;
    month = u16(D.theaterMonth[comm.gameData.theater]);
    year = u16(D.theaterYear[comm.gameData.theater]);
    day = u16(D.theaterDay[comm.gameData.theater] + comm.gameData.field36);
    while (u16(D.monthDays[month]) < day) {
        day = u16(day - D.monthDays[month]);
        month = u16(month + 1);
    }
    if (month > 12) {
        month = u16(month - 12);
        year = u16(year + 1);
    }
    sprintf(out, D.fmtDate, D.monthNames[month], day, year);
    return out;
}
