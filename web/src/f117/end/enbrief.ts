/* Translated from enbrief.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, MapEvent, Plane, WorldObject } from './endata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { missionScore } from './enaward';
import { drawImage, drawTextShadow, drawTextShadow2, fadeIn, fadeOut, layoutText, menuItemAt, pollMenuInput, queuePalette, readFile, runMenu, setMouse, waitFrames } from './enui';
import { drawLine, drv_6a8a, drv_6b16, drv_6bb1, fillBox, loadPicToPage, sprintf, strcat, strcpy } from './enext';
void D; void ADDR; void mem; void comm; void at;

export async function debriefScreen(): Promise<void> {
    D.hoverItem = 0;
    fadeOut(1);
    loadPicToPage(D.strBreficonPic, 2);
    loadPicToPage(D.strBrefscrnPic, 3);
    loadPicToPage(D.theaterPics[comm.gameData.theater], 4);
    readFile(D.strBrefscrnPal, D.palette);
    drv_6a8a(3, 0, 0, 0, 0, 0, 0x140, 0xc8);
    drv_6a8a(3, 0, 0, 1, 0, 0, 0x140, 0xc8);
    fadeIn(1);
    drv_6b16();
    (await waitFrames(0x3c));
    buildMapMarkers();
    drv_6a8a(4, 0, 0, 1, 0, 0, 0x140, 0xa9);
    drv_6a8a(4, 0, 0, 0, 0, 0, 0x140, 0xa9);
    (await drawMapMarkers(0));
    drawImage(D.fillRect, 0xe5, 0x32, D.imgBox);
    drawImage(D.textCtx, 0xe5, 0x32, D.imgBox);
    drv_6a8a(1, 0, 0, 4, 0, 0, 0x140, 0xa9);
    D.hoverItem = 0;
    setMouse(0x110, 0x38);
}

export async function debriefLoop(): Promise<void> {
    let score: number = 0;
    let idx: number = 0;
    let done: number = 0;
    (await debriefScreen());
    idx = i16((await replayEvents(0)));
    done = i8(0);
    do {
        switch (u8((await runMenu(D.debriefMenu)))) {
        case 1:
            idx = i16((await replayEvents(idx)));
            break;
        case 2:
        case 0x63:
            done = i8(1);
            break;
        }
    } while (!done);
    score = u16(missionScore(0x100));
    if (comm.commData.field30 === 0) {
        comm.gameData.lastMission = score;
        if (u16(comm.gameData.bestMission) < score) {
            comm.gameData.bestMission = score;
        }
        comm.gameData.score = comm.gameData.score + score;
    } else {
        comm.gameData.lastMission = 0;
    }
}

export function debriefHover(): void {
    let item: number = 0;
    item = u8(menuItemAt(D.debriefMenu.items, D.debriefMenu.count));
    if (D.hoverItem !== item) {
        if (D.hoverItem !== 0) {
            queuePalette(0x100 - D.hoverItem, D.rgbNormal, 1);
        }
        if (item !== 0) {
            queuePalette(0x100 - item, D.rgbHover, 1);
        }
    }
    D.hoverItem = item;
}

export async function drawMapMarkers(wait: number = 0): Promise<void> {
    wait = i8(wait);
    let img: number = 0;
    let obj: any = 0;
    let x: number = 0;
    let y: number = 0;
    let i: number = 0;
    let x2: number = 0;
    for (i = u16(0); i < u16(D.markerCount); i = u16(i + 1)) {
        if (!wait) {
            wait = i8((await pollMenuInput(8)));
            drv_6bb1(0x1c);
        }
        obj = D.worldObjects[D.markerInfo[i].obj];
        x = i16(D.markerX[i]);
        y = i16(D.markerY[i]);
        if (D.markerInfo[i].pair === 0) {
            img = u16((at(WorldObject, obj).unitType !== 0 ? (at(WorldObject, obj).targetFlags & 8 ? D.imgShip : D.imgSite) : D.imgAirbase));
            drawImage(D.textCtx, x, y, img);
            drawImage(D.fillRect, x, y, img);
        } else {
            x2 = i16((x = i16(x - 1)) + 3);
            drawImage(D.textCtx, x, y, D.imgSite);
            drawImage(D.textCtx, x2, y, D.imgAirbase);
            drawImage(D.fillRect, x, y, D.imgSite);
            drawImage(D.fillRect, x2, y, D.imgAirbase);
        }
    }
}

export function buildMapMarkers(): void {
    let p: any = 0;
    let q: any = 0;
    let i: number = 0;
    let j: number = 0;
    let mx: number = 0;
    let my: number = 0;
    p = D.worldObjects;
    D.markerCount = i = u16(0);
    for (; i < u16(D.readItemSize); i = u16(i + 1), p = ptrAdd(p, +16)) {
        if (((at(WorldObject, p).unitType === 0) && (!(at(WorldObject, p).targetFlags & 1))) && (!(at(WorldObject, p).targetFlags & 0x200))) {
            continue;
        }
        if (at(WorldObject, p).targetFlags & 0x800) {
            continue;
        }
        if (at(WorldObject, p).unitType !== 0) {
            at(WorldObject, p).targetFlags = at(WorldObject, p).targetFlags & (~0x4000);
        }
        if ((at(WorldObject, p).targetFlags & 8) && (!(at(WorldObject, p).targetFlags & 0x400))) {
            j = u16(D.readItemSize);
        } else {
            for (q = D.worldObjects, j = u16(0); j < u16(D.readItemSize); j = u16(j + 1), q = ptrAdd(q, +16)) {
                if (((at(WorldObject, q).unitType === 0) && (!(at(WorldObject, q).targetFlags & 1))) && (!(at(WorldObject, q).targetFlags & 0x200))) {
                    continue;
                }
                if (at(WorldObject, q).targetFlags & 0x800) {
                    continue;
                }
                if ((at(WorldObject, q).unitRef === at(WorldObject, p).unitRef) && (j !== i)) {
                    break;
                }
            }
        }
        if (j === D.readItemSize) {
            mx = u16(idiv(at(WorldObject, p).x_coord, 0x92));
            my = u16(idiv(at(WorldObject, p).y_coord, 0xc3));
        } else if (j > i) {
            mx = u16(idiv(at(WorldObject, q).x_coord + at(WorldObject, p).x_coord, 0x124));
            my = u16(idiv(at(WorldObject, q).y_coord + at(WorldObject, p).y_coord, 0x186));
        }
        if (j > i) {
            D.markerX[D.markerCount] = mx - 1;
            D.markerY[D.markerCount] = my - 2;
            D.markerInfo[D.markerCount].obj = i;
            if (j < u16(D.readItemSize)) {
                D.markerInfo[D.markerCount].pair = j;
            } else {
                D.markerInfo[D.markerCount].pair = 0;
            }
            ++D.markerCount;
        }
    }
}

export async function replayEvents(from: number = 0): Promise<number> {
    from = i16(from);
    let ev: any = 0;
    let kind: number = 0;
    let stop: number = 0;
    let nx: number = 0;
    let ny: number = 0;
    if (from !== 0) {
        clearEventIcon();
    }
    ev = D.mapEvents[from];
    stop = i8(0);
    do {
        kind = u8(at(MapEvent, ev).kind & 0x3f);
        if (kind === 9) {
            stop = i8(0);
        } else if ((comm.gameData.field3a === 2) && ((kind === 7) || (kind === 6))) {
            stop = i8(0);
        } else {
            stop = i8(1);
        }
        if (from === 0) {
            D.lineX = mapX(at(MapEvent, ev).x);
            D.lineY = mapY(at(MapEvent, ev).y);
        } else if (kind !== 0) {
            nx = i16(mapX(at(MapEvent, ev).x));
            ny = i16(mapY(at(MapEvent, ev).y));
            drawLine(D.fillRect, D.lineX, D.lineY, nx, ny, 0);
            drawLine(D.textCtx, D.lineX, D.lineY, nx, ny, 0);
            D.lineX = nx;
            D.lineY = ny;
        }
        showEventTime(from);
        (await waitFrames(8));
        if (!stop) {
            ev = ptrAdd(ev, +6);
            from = i16(from + 1);
        }
    } while (!stop);
    if (kind !== 0) {
        showEventIcon(ev, from);
        showEventText(ev, ((__t) => (from = i16(__t + 1), __t))(from));
    } else {
        drv_6a8a(4, 0, 0, 0, 0, 0, 0x140, 0xa9);
        drv_6a8a(4, 0, 0, 1, 0, 0, 0x140, 0xa9);
        showEventTime(from = i16(0));
    }
    return i16(from);
}

export function showEventIcon(ev: any = 0, idx: number = 0): void {
    idx = i16(idx);
    let t: number = 0;
    let icon: number = 0;
    switch (at(MapEvent, ev).kind & 0x3f) {
    case 1:
        if (D.worldObjects[at(MapEvent, ev).obj & 0x7f].targetFlags & 8) {
            icon = u16(0xf);
        } else {
            icon = u16(0);
        }
        break;
    case 3:
        icon = u16(1);
        break;
    case 2:
    case 12:
        icon = u16(2);
        break;
    case 5:
        icon = u16(3);
        break;
    case 7:
        icon = u16(4);
        break;
    case 6:
        icon = u16(5);
        break;
    case 4:
        icon = u16(6);
        break;
    case 8:
        if (idx === 0) {
            icon = u16(8);
        } else if (comm.commData.flightEnd === 3) {
            icon = u16(7);
        } else if (comm.commData.flightEnd === 1) {
            icon = u16(0xe);
        } else if (D.endTerrain === 0) {
            icon = u16(0xb);
        } else {
            icon = u16(0xd);
        }
        break;
    case 10:
        icon = u16(0xa);
        break;
    case 11:
        if (at(MapEvent, ev).kind & 0x80) {
            t = i16(0);
        } else if (at(MapEvent, ev).kind & 0x40) {
            t = i16(1);
        }
        if (D.missionTable[D.targets[t].missionNum].missionType === 3) {
            icon = u16(9);
        } else {
            icon = u16(0xc);
        }
        break;
    }
    D.iconX = mapX(at(MapEvent, ev).x);
    D.iconY = mapY(at(MapEvent, ev).y);
    if ((D.iconX < 0x73) && (D.iconY < 0x59)) {
        D.iconX = D.iconX + 10;
        D.iconY = D.iconY + 10;
    } else if ((D.iconX >= 0x73) && (D.iconY < 0x59)) {
        D.iconX = D.iconX - 0x3a;
        D.iconY = D.iconY + 10;
    } else if ((D.iconX >= 0x73) && (D.iconY >= 0x59)) {
        D.iconX = D.iconX - 0x3a;
        D.iconY = D.iconY - 0x28;
    } else {
        D.iconX = D.iconX + 10;
        D.iconY = D.iconY - 0x28;
    }
    drv_6a8a(1, D.iconX, D.iconY, 2, 0, 0xa0, 0x30, 0x28);
    drv_6a8a(2, (icon % 6) * 0x30, (idiv(icon, 6)) * 0x28, 1, D.iconX, D.iconY, 0x30, 0x28);
    drv_6a8a(1, D.iconX, D.iconY, 0, D.iconX, D.iconY, 0x30, 0x28);
}

export function showEventText(ev: any = 0, idx: number = 0): void {
    idx = i16(idx);
    let plane: any = 0;
    let name_: any = 0;
    let buf = new Int8Array(128);
    let place: any = 0;
    let obj: number = 0;
    let wo: any = 0;
    obj = i16(at(MapEvent, ev).obj & 0x7f);
    wo = D.worldObjects[obj];
    plane = D.planes[obj];
    if (at(MapEvent, ev).kind & 0x80) {
        name_ = D.strPrimaryObjective;
    } else if (at(MapEvent, ev).kind & 0x40) {
        name_ = D.strSecondaryObjective;
    } else {
        name_ = D.wldOffsets[u8(at(WorldObject, wo).objectIdx)];
    }
    switch (at(MapEvent, ev).kind & 0x3f) {
    case 1:
    case 12:
        if ((D.wldReadBuf7[at(WorldObject, wo).objectIdx & 0x7f] & 0xf) === 0xd) {
            sprintf(buf, D.strFmtDamaged, D.wldOffsets[at(WorldObject, wo).unitRef]);
        } else if (at(WorldObject, wo).unitRef !== 0) {
            sprintf(buf, D.strFmtAtDestroyed, name_, D.wldOffsets[at(WorldObject, wo).unitRef]);
        } else {
            sprintf(buf, D.strFmtDestroyed, name_);
        }
        break;
    case 3:
        sprintf(buf, D.strFmtShotDown, at(Plane, plane).name, at(Plane, plane).nickname);
        break;
    case 2:
        if (at(MapEvent, ev).kind & 0x80) {
            strcpy(buf, D.strPrimaryDestroyed);
        } else if (at(MapEvent, ev).kind & 0x40) {
            strcpy(buf, D.strSecondaryDestroyed);
        } else if ((D.wldReadBuf7[obj] & 0xf) === 0xd) {
            sprintf(buf, D.strFmtDamaged2, D.wldOffsets[obj]);
        } else {
            sprintf(buf, D.strFmtDestroyed2, D.wldOffsets[obj]);
        }
        break;
    case 11:
        strcpy(buf, D.strCargoDelivered);
        if (at(MapEvent, ev).kind & 0x80) {
            strcat(buf, D.strPrimaryAchieved);
        } else if (at(MapEvent, ev).kind & 0x40) {
            strcat(buf, D.strSecondaryAchieved);
        }
        break;
    case 10:
        if (at(WorldObject, wo).unitRef !== 0) {
            sprintf(buf, D.strFmtAtPhotographed, name_, D.wldOffsets[at(WorldObject, wo).unitRef]);
        } else {
            sprintf(buf, D.strFmtPhotographed, name_);
        }
        break;
    case 5:
        sprintf(buf, D.strFmtHitBy, D.samNames[obj]);
        break;
    case 7:
        if (at(WorldObject, wo).unitRef !== 0) {
            sprintf(buf, D.strFmtTrack, D.wldOffsets[at(WorldObject, wo).unitRef], name_);
        } else {
            sprintf(buf, D.strFmtRadarTrack, name_);
        }
        break;
    case 6:
        sprintf(buf, D.strFmtVisualId, at(Plane, plane).name, at(Plane, plane).nickname);
        break;
    case 4:
        sprintf(buf, D.strFmtReleased, D.weaponNames[comm.commData.weaponType[obj]]);
        break;
    case 8:
        if (idx === 0) {
            place = D.wldOffsets[(D.worldObjects[D.targets[0].baseIdx].unitRef !== 0 ? D.worldObjects[D.targets[0].baseIdx].unitRef : u8(D.worldObjects[D.targets[0].baseIdx].objectIdx))];
            sprintf(buf, D.strFmtTakeoff, place);
        } else {
            strcpy(buf, D.strMissionEnd);
            switch (comm.commData.flightEnd) {
            case 1:
                strcat(buf, D.strCrashed);
                break;
            case 2:
                if ((comm.commData.field28 === 0) && (D.endTerrain !== 0)) {
                    strcat(buf, D.strGoodBailout);
                } else if ((comm.commData.field28 === 0) && (D.endTerrain === 0)) {
                    strcat(buf, D.strCaptured);
                } else {
                    strcat(buf, D.strBailedDied);
                }
                break;
            case 3:
                strcat(buf, D.strGoodLanding);
                break;
            }
        }
        break;
    }
    D.textCtx.f4 = 0xe2;
    fillBox(D.textCtx, 0x8c, 0xb4, 0xee, 0xc3);
    D.textCtx.fc = 3;
    D.textCtx.f4 = 0xf;
    D.textCtx.f6 = 8;
    layoutText(D.textCtx, buf, 0x8c, 0xb4, 0x6a, 8, 1);
    drv_6a8a(1, 0x8c, 0xb4, 0, 0x8c, 0xb4, 0x6e, 0x10);
}

export function showEventTime(idx: number = 0): void {
    idx = i16(idx);
    let buf = new Int8Array(64);
    let tbuf = new Int8Array(16);
    D.textCtx.f4 = 0xe2;
    fillBox(D.textCtx, 0x4b, 0xb4, 0xf8, 0xc3);
    D.textCtx.fc = 3;
    D.textCtx.f4 = 0xf;
    D.textCtx.f6 = 8;
    sprintf(buf, D.strFmtTime, formatEventTime(D.mapEvents[idx].time, tbuf));
    drawTextShadow2(D.textCtx, buf, 0x4e, 0xb4);
    sprintf(buf, D.strFmtScore, missionScore(idx));
    drawTextShadow2(D.textCtx, buf, 0x4e, 0xbc);
    if (idx !== 0) {
        drawTextShadow(D.textCtx, D.strInFlight, 0xc3, 0xb8);
    }
    drv_6a8a(1, 0x4b, 0xb4, 0, 0x4b, 0xb4, 0xae, 0x11);
}

export function clearEventIcon(): void {
    drv_6a8a(2, 0, 0xa0, 1, D.iconX, D.iconY, 0x30, 0x28);
    drv_6a8a(2, 0, 0xa0, 0, D.iconX, D.iconY, 0x30, 0x28);
}

export function mapX(x: number = 0): number {
    x = u16(x);
    return u16(idiv(x << 7, 0x92));
}

export function mapY(y: number = 0): number {
    y = u16(y);
    return u16(idiv(y << 7, 0xc3));
}

export function formatEventTime(t: number = 0, out: any = 0): any {
    t = u16(t);
    let m: number = 0;
    t = u16(t + (((D.targets[0].missionNum + D.targets[1].missionNum) & 0xf) << 8));
    strcpy(out, D.strTimeZero);
    poke_i8(out, 0, peek_i8(out, 0) + comm.commData.nightMission);
    poke_i8(out, 1, peek_i8(out, 1) + ((idiv(t, 0x708)) % 10));
    poke_i8(out, 1, peek_i8(out, 1) + ((comm.commData.nightMission ? 8 : 6)));
    if (peek_i8(out, 1) > 57) {
        poke_i8(out, 1, peek_i8(out, 1) - 10);
        poke_i8(out, 0, peek_i8(out, 0) + 1);
    }
    m = i16((idiv(t, 30)) % 60);
    poke_i8(out, 3, peek_i8(out, 3) + (idiv(m, 10)));
    poke_i8(out, 4, peek_i8(out, 4) + (m % 10));
    m = i16((t << 1) % 60);
    poke_i8(out, 6, peek_i8(out, 6) + (idiv(m, 10)));
    poke_i8(out, 7, peek_i8(out, 7) + (m % 10));
    return out;
}
