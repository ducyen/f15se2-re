/* Translated from egtacmap.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { gfx } from '../c/gfx';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { renderMapTerrain } from './eg3dmap';
import { loadColorPalette } from './eg3dview';
import { resetSimObjectLocks } from './egframe';
import { clampRange, computeBearing, cosMul, sinMul } from './egmath';
import { drawCenteredLabelBox } from './egstubs';
import { blitSprite, cacheScopePanel, drawTacticalMap, restoreScopePanel } from './egui';
import { drawClipLineGlobal, fillSpanRect, gfx_calcRowAddr, gfx_copyRect, gfx_drawString, gfx_getDisplayPage, gfx_nop23, gfx_setBlitOffset, gfx_setColor, gfx_setDacAnimCount, gfx_setFadeSteps, gfx_setPageN, gfx_switchColor, int86, itoa, strcat, strcpy, strlen, strupr } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function clearStatusPanel(): void {
    drawPanelText(2, "", 0);
}

export function renderHudFrame(unused: number = 0): void {
    unused = i16(unused);
    let climbMarkerY: number = 0;
    let angleFixed: number = 0;
    let waypointMarkerX: number = 0;
    let circleX: number = 0;
    let angle: number = 0;
    let circleY: number = 0;
    let prevX: number = 0;
    let speedBarLen: number = 0;
    let prevY: number = 0;
    let markerX: number = 0;
    let deltaX: number = 0;
    let markerY: number = 0;
    let deltaY: number = 0;
    let seekerShift: number = 0;
    D.g_drawPage = gfx_getDisplayPage();
    deltaX = i16(D.waypoints[D.waypointIndex].mapX - D.g_viewX_);
    deltaY = i16(D.waypoints[D.waypointIndex].mapY - D.g_viewY_);
    D.g_waypointBearing = computeBearing(deltaX, -deltaY);
    if (D.g_hudVisible !== 0) {
        if (D.g_damageTakenFlag !== 0) {
            D.g_damageTakenFlag = 0;
            if (!(D.g_viewMode & 0x80)) {
                setDrawColor(0xd);
                fillRectBoth(0, 0, 319, 96);
                gfx_setDacAnimCount(60);
            }
        }
        D.g_hudDrawnFlag = 1;
        if ((D.g_viewMode === 0) && (D.g_halfScaleRender === 0)) {
            if (!comm.commData.setupUseJoy) {
                setDrawColor(0);
                drawViewportLine(277, 83, 293, 83);
                drawViewportLine(293, 83, 293, 95);
                drawViewportLine(293, 95, 277, 95);
                drawViewportLine(277, 95, 277, 83);
                drawViewportLine(285, 89, 285, 89);
                setDrawColor(0xf);
                markerX = i16(((D.joyAxes[0] - 120) >> 4) + 285);
                markerY = i16((((D.joyAxes[1] * 3) - 360) >> 6) + 89);
                drawViewportLine(markerX - 1, markerY, markerX + 1, markerY);
                drawViewportLine(markerX, markerY + 1, markerX, markerY - 1);
            }
            if (D.g_playerPlaneFlags & 0x200) {
                setDrawColor(0xf);
                drawViewportLine(156, 89, 164, 89);
                drawViewportLine(160, 86, 160, 92);
            }
            setDrawColor((D.g_nightMode !== 0 ? 4 : 0));
            speedBarLen = i16(clampRange((idiv((D.g_cornerSpeed - D.g_knots) * 2, 5)) + 29, 0, 61));
            if (speedBarLen) {
                drawViewportLine(72, 85 - speedBarLen, 72, 85);
            }
            drawViewportLine(247, 56, 247, clampRange(-((D.g_climbRate >> 4) - 56), 20, 85));
            if (((((D.g_playerPlaneFlags & 1) === 0) && ((D.frameTick & 1) !== 0)) && (comm.gameData.unk4 !== 0)) && (D.g_climbRate < 0)) {
                climbMarkerY = i16(((idiv((D.g_planeTable.planes[D.g_closestThreatIndex].flags & 0x200 ? 0x100 : 0x80), comm.gameData.unk4)) >> 4) + 56);
                setDrawColor(0xf);
                drawViewportLine(242, climbMarkerY - 2, 244, climbMarkerY);
                drawViewportLine(242, climbMarkerY + 2, 244, climbMarkerY);
            }
            if (((D.g_knots < D.g_cornerSpeed) && (D.g_groundAltitude !== D.g_viewZ)) && (D.frameTick & 1)) {
                drawStringActivePage("stall warning", 132, 30, 0xf);
            }
            if ((D.g_currentWeaponType === 0) || (D.g_currentWeaponType === 2)) {
                setDrawColor(7);
                D.g_flightPathMarkerY = (D.g_rollPitchTrim >> 6) + 56;
                if ((D.g_flightPathMarkerY > 10) && (D.g_flightPathMarkerY < 111)) {
                    blitSprite(154, D.g_flightPathMarkerY - 4, 0x94, 21, 11, 7, 0xf);
                }
            }
            if (D.g_currentWeaponType === 1) {
                seekerShift = i8(D.g_halfScaleRender + 4);
                markerX = i16((D.g_aamSeekerX >> seekerShift) + 159);
                markerY = i16((D.g_aamSeekerY >> seekerShift) + 56);
                if ((((markerX > 10) && (markerX < 309)) && (markerY > 8)) && (markerY < 91)) {
                    blitSprite(markerX - 6, markerY - 5, 0x91, 0x4, 0xd, 0xb, 0xe);
                }
                if (D.sams[D.missiles[D.missleSpec[D.missileSpecIndex].weaponIdx].specIndex].weaponClass === 7) {
                    setDrawColor(((u8(D.gfxModeUnset)) !== 0 ? 0xf : 7));
                    for (angle = i16(0); angle <= 0x100; angle = i16(angle + 0x10)) {
                        angleFixed = i16(angle << 8);
                        circleX = i16(sinMul(angleFixed, 40) + 159);
                        circleY = i16(-(cosMul(angleFixed, 35) - 56));
                        if (angle !== 0) {
                            drawViewportLine(circleX, circleY, prevX, prevY);
                        }
                        prevX = i16(circleX);
                        prevY = i16(circleY);
                    }
                }
            }
            drawNumber(D.g_knots, 80, 54, 0xf);
            if (D.g_altitude <= 20000) {
                drawNumber((D.g_altitude < 100 ? D.g_altitude : (idiv(D.g_altitude, 5)) * 5), 228, 54, 0xf);
            }
            if (D.g_timeAccelMode > 1) {
                drawStringBothPages("ACCEL", 150, 4, 0xf);
            }
            if (D.g_playerPlaneFlags & 0x1000) {
                drawStringBothPages("TRAINING", 234, 16, 0xf);
            }
            if (D.g_autopilotAltitude !== 0) {
                drawStringBothPages("AUTOPILOT", 236, 90, 0xf);
            }
            waypointMarkerX = i16(clampRange((idiv(i16(D.g_waypointBearing - D.g_ourHead) >> 6, 3)) + 159, 89, 229));
            setDrawColor(0xb);
            drawViewportLine(waypointMarkerX - 2, 15, waypointMarkerX, 17);
            drawViewportLine(waypointMarkerX, 17, waypointMarkerX + 2, 15);
            drawViewportLine(waypointMarkerX - 2, 15, waypointMarkerX + 2, 15);
        }
        drawTacticalMap(D.g_drawPage);
    }
    if ((D.g_hudMsgTimer !== 0) && (((D.g_viewMode === 0) && (D.g_halfScaleRender === 0)) || (D.g_directorMode !== 0))) {
        drawStringActivePage(D.tempString, (-(((strlen(D.tempString)) >> 1) - 40)) * 4, 24, 0xf);
        --D.g_hudMsgTimer;
        if (D.g_autopilotEngaged === 1) {
            drawStringActivePage("Press any key to play", 120, 1, (D.g_nightMode !== 0 ? 0xe : 0));
        }
    }
    if (((D.g_dirMsgTimer !== 0) && (D.g_viewMode === 0)) && (D.g_halfScaleRender === 0)) {
        drawStringActivePage(D.string_3C04A, (-(((strlen(D.string_3C04A)) >> 1) - 40)) * 4, 90, 0xf);
        --D.g_dirMsgTimer;
    }
}

export function setActivePanel(panelId: number = 0): void {
    panelId = i16(panelId);
    let p: number = 0;
    let a: number = 0;
    let b: number = 0;
    let c: number = 0;
    let d: number = 0;
    let e: number = 0;
    let f: number = 0;
    let g: number = 0;
    let h: number = 0;
    let i: number = 0;
    if (D.g_hudVisible === 0) {
        return;
    }
    switch (panelId) {
    case 0x13:
        strcpy(D.strBuf, "TrackCam ");
        switch (D.g_viewHeadingOffset) {
        case 0:
            strcat(D.strBuf, "Ahead");
            break;
        case 0x8000:
            strcat(D.strBuf, "Rear");
            break;
        case 0x4000:
            strcat(D.strBuf, "Right");
            break;
        case 0xc000:
            strcat(D.strBuf, "Left");
            break;
        }
        drawPanelText(2, D.strBuf, 3);
        break;
    }
    D.g_activePanelMode = panelId;
}

export function refreshActivePanel(panelId: number = 0): void {
    panelId = i16(panelId);
    let p: number = 0;
    if (panelId === D.g_activePanelMode) {
        setActivePanel(panelId);
    }
}

export function initTacMapView(): void {
    D.g_mapMode = 0;
    D.g_scopeClipLeft = 24;
    D.g_scopeClipRight = 96;
    D.g_scopeClipTop = 112;
    D.g_scopeClipBottom = 168;
    D.g_scopeCenterX = 72;
    D.g_scopeCenterY = 56;
    zoomIn();
}

export function redrawTacMap(centerX: number = 0, centerY: number = 0): void {
    centerX = i16(centerX);
    centerY = i16(centerY);
    let screenX: number = 0;
    let screenY: number = 0;
    let idx: number = 0;
    let c: number = 0;
    let savedPage: number = 0;
    D.g_mapMode = 0;
    if (D.g_hudVisible === 0) {
        return;
    }
    drawPanelText(1, "Map", 0);
    idx = i16(72 << (9 - D.g_mapZoomLevel));
    D.g_mapCenterX = clampRange(sinMul(D.g_ourHead, 0x4000 >> D.g_mapZoomLevel) + centerX, idx, 0x7fff - idx);
    idx = i16((idiv(56 << (9 - D.g_mapZoomLevel), 3)) * 4);
    D.g_mapCenterY = clampRange(centerY - cosMul(D.g_ourHead, 0x4000 >> D.g_mapZoomLevel), idx, 0x7fff - idx);
    loadColorPalette((comm.commData.gfxModeNum !== 0 ? 0 : 3));
    gfx_setFadeSteps(19);
    renderMapTerrain(D.g_mapTerrainMode, idiv(D.g_mapCenterX, 2), -((idiv(D.g_mapCenterY, 2)) - 0x4000), 9 - D.g_mapZoomLevel);
    if (comm.gameData.theater < 2) {
        gfx_setFadeSteps(12);
    } else {
        gfx_setFadeSteps(16);
    }
    const rX = new Int16Array(1), rY = new Int16Array(1);
    savedPage = i16(D.g_drawPage);
    D.g_drawPage = gfx_getDisplayPage();
    for (idx = i16(1); idx < D.g_planeCount; idx = i16(idx + 1)) {
        if (((D.g_planeTable.planes[idx].active !== 0) && (!(D.g_planeTable.planes[idx].flags & 0x80))) && objectToScreen(D.g_planeTable.planes[idx].mapX, D.g_planeTable.planes[idx].mapY, rX, rY)) {
            blitSprite(rX[0] - 1, rY[0] - 1, 0xa4, 0, 4, 4, 0);
        }
        if ((((D.g_planeTable.planes[idx].flags & 0x481) === 0x401) || (D.g_planeTable.planes[idx].flags & 0x200)) && objectToScreen(D.g_planeTable.planes[idx].mapX, D.g_planeTable.planes[idx].mapY, rX, rY)) {
            blitSprite(rX[0] - 1, rY[0] - 1, ((u8(D.gfxModeUnset)) !== 0 ? 0xac : 0xb0), 0, 4, 4, 0);
        }
    }
    for (idx = i16(0); idx < 2; idx = i16(idx + 1)) {
        if ((!(D.g_playerPlaneFlags & (0x4000 >> idx))) && objectToScreen(D.waypoints[idx + 1].mapX, D.waypoints[idx + 1].mapY, rX, rY)) {
            blitSprite(rX[0] - 1, rY[0] - 1, ((u8(D.gfxModeUnset)) !== 0 ? 0xb4 : 0xa8), 0, 4, 4, 0);
        }
    }
    D.g_drawPage = savedPage;
    if ((i8(gfx_getDisplayPage())) === 0) {
        cacheScopePanel();
    } else {
        gfx_copyRect(peek_i16(D.g_pageBack, 0), 24, 112, peek_i16(D.g_pageOffscreen, 0), 24, 112, 72, 56);
    }
    restoreScopePanel();
    resetSimObjectLocks();
}

export function zoomIn(): void {
    if (D.g_viewMode & 0x80) {
        --D.g_externalCamDist;
    } else {
        if ((D.g_mapMode === 0) && (D.g_mapZoomLevel < 9)) {
            ++D.g_mapZoomLevel;
            redrawTacMap(D.g_viewX_, D.g_viewY_);
        }
        if (D.g_mapMode === 1) {
            ++D.g_radarScopeRange;
        }
    }
}

export function zoomOut(): void {
    if (D.g_viewMode & 0x80) {
        ++D.g_externalCamDist;
    } else {
        if ((D.g_mapMode === 0) && (D.g_mapZoomLevel > 2)) {
            --D.g_mapZoomLevel;
            redrawTacMap(D.g_viewX_, D.g_viewY_);
        }
        if ((D.g_mapMode === 1) && (D.g_radarScopeRange !== 0)) {
            --D.g_radarScopeRange;
        }
    }
}

export function mapXToScreen(mapX: number = 0): number {
    mapX = i16(mapX);
    return i16((i16(mapX - D.g_mapCenterX) >> (10 - D.g_mapZoomLevel)) + 60);
}

export function mapYToScreen(mapY: number = 0): number {
    mapY = i16(mapY);
    return i16(((((i16(mapY - D.g_mapCenterY) >> (10 - D.g_mapZoomLevel)) * 3) >> 1) >> 1) + 140);
}

export function plotMapObject(mapX: number = 0, mapY: number = 0, color: number = 0, big: number = 0): number {
    mapX = i16(mapX);
    mapY = i16(mapY);
    color = i16(color);
    big = i16(big);
    let screenX: number = 0;
    let screenY: number = 0;
    if ((D.g_mapMode !== 0) || (D.g_hudVisible === 0)) {
        return i16(0);
    }
    screenX = i16(mapXToScreen(mapX));
    screenY = i16(mapYToScreen(mapY));
    if (((((color !== (-1)) && (screenX >= D.g_scopeClipLeft)) && (screenX < (D.g_scopeClipRight - 1))) && (screenY >= D.g_scopeClipTop)) && (screenY < (D.g_scopeClipBottom - 1))) {
        drawMapPoint(screenX, screenY, color);
        if (big !== 0) {
            drawMapPoint(screenX + 1, screenY, color);
            drawMapPoint(screenX, screenY + 1, color);
            drawMapPoint(screenX + 1, screenY + 1, color);
        }
        return i16(0);
    } else {
        return i16(1);
    }
}

export function objectToScreen(mapX: number = 0, mapY: number = 0, outScreenX: any = 0, outScreenY: any = 0): number {
    mapX = i16(mapX);
    mapY = i16(mapY);
    if (D.g_hudVisible === 0) {
        return i16(0);
    }
    poke_i16(outScreenX, 0, mapXToScreen(mapX));
    poke_i16(outScreenY, 0, mapYToScreen(mapY));
    if ((((D.g_scopeClipLeft < (peek_i16(outScreenX, 0))) && ((D.g_scopeClipRight - 1) > (peek_i16(outScreenX, 0)))) && (D.g_scopeClipTop < (peek_i16(outScreenY, 0)))) && ((D.g_scopeClipBottom - 1) > (peek_i16(outScreenY, 0)))) {
        return i16(1);
    } else {
        return i16(0);
    }
}

export function readMapPixelColor(mapX: number = 0, mapY: number = 0): number {
    mapX = i16(mapX);
    mapY = i16(mapY);
    let screenX: number = 0;
    let screenY: number = 0;
    let color: number = 0;
    if (D.g_mapMode !== 0) {
        return i16(0);
    }
    screenX = i16(mapXToScreen(mapX));
    screenY = i16(mapYToScreen(mapY));
    screenX = i16(clampRange(screenX, D.g_scopeClipLeft, D.g_scopeClipRight));
    screenY = i16(clampRange(screenY, D.g_scopeClipTop, D.g_scopeClipBottom));
    color = i16(-1);
    if ((((screenX > D.g_scopeClipLeft) && (screenX < D.g_scopeClipRight)) && (screenY > D.g_scopeClipTop)) && (screenY < D.g_scopeClipBottom)) {
        color = i16(readScreenPixel(screenX, screenY));
    }
    return i16(color);
}

export function drawMapRangeArc(centerX: number = 0, centerY: number = 0, radius: number = 0, color: number = 0, connectLines: number = 0, startAngle: number = 0, endAngle: number = 0): void {
    centerX = i16(centerX);
    centerY = i16(centerY);
    radius = i16(radius);
    color = i16(color);
    connectLines = i16(connectLines);
    startAngle = i16(startAngle);
    endAngle = i16(endAngle);
    let angleFixed: number = 0;
    let x: number = 0;
    let angle: number = 0;
    let prevX: number = 0;
    let y: number = 0;
    let e: number = 0;
    let prevY: number = 0;
    if (endAngle < startAngle) {
        startAngle = i16(startAngle + 0x100);
    }
    setDrawColor(color);
    for (angle = i16(startAngle); angle <= endAngle; angle = i16(angle + 0x10)) {
        angleFixed = i16((u8(angle)) << 8);
        x = i16(sinMul(angleFixed, radius) + centerX);
        y = i16(centerY - cosMul(angleFixed, radius));
        if ((u16(x)) > 0xc000) {
            x = i16(0);
        }
        if ((u16(y)) > 0xc000) {
            y = i16(0);
        }
        if ((angle !== startAngle) && (connectLines !== 0)) {
            drawMapLine(x, y, prevX, prevY);
        } else {
            plotMapObject(x, y, color, 0);
        }
        prevX = i16(x);
        prevY = i16(y);
    }
}

export function drawMapLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    drawClippedLineRegion(mapXToScreen(x1), mapYToScreen(y1), mapXToScreen(x2), mapYToScreen(y2), D.g_scopeClipLeft, D.g_scopeClipRight, D.g_scopeClipTop, D.g_scopeClipBottom, 1);
}

export function drawFullscreenLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    drawClippedLineRegion(x1, y1, x2, y2, 0, 319, 0, 199, 1);
}

export function drawViewportLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    let height: number = 0;
    let width: number = 0;
    width = i16((peek_i16(D.g_pageFront, (10) * 2) - peek_i16(D.g_pageFront, (9) * 2)) + 1);
    height = i16((peek_i16(D.g_pageFront, (8) * 2) - peek_i16(D.g_pageFront, (7) * 2)) + 1);
    gfx_setBlitOffset(gfx_calcRowAddr(peek_i16(D.g_pageFront, (9) * 2), peek_i16(D.g_pageFront, (7) * 2)));
    D.g_clipMaxX = width - 1;
    D.g_clipMaxY = height - 1;
    gfx_setColor(peek_i16(D.g_pageFront, (2) * 2));
    D.g_lineX1 = x1;
    D.g_lineY1 = y1;
    D.g_lineX2 = x2;
    D.g_lineY2 = y2;
    drawClipLineGlobal();
    gfx_nop23();
}

export function drawClippedLineRegion(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0, clipLeft: number = 0, clipRight: number = 0, clipTop: number = 0, clipBottom: number = 0, drawBothPages: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    clipLeft = i16(clipLeft);
    clipRight = i16(clipRight);
    clipTop = i16(clipTop);
    clipBottom = i16(clipBottom);
    drawBothPages = i16(drawBothPages);
    let height: number = 0;
    let width: number = 0;
    width = i16((clipRight - clipLeft) + 1);
    height = i16((clipBottom - clipTop) + 1);
    gfx_setBlitOffset(gfx_calcRowAddr(clipLeft, clipTop));
    D.g_clipMaxX = width - 1;
    D.g_clipMaxY = height - 1;
    gfx_setColor(peek_i16(D.g_pageFront, (2) * 2));
    D.g_lineX1 = x1 - clipLeft;
    D.g_lineY1 = y1 - clipTop;
    D.g_lineX2 = x2 - clipLeft;
    D.g_lineY2 = y2 - clipTop;
    drawClipLineGlobal();
    gfx_nop23();
    if (drawBothPages !== 0) {
        D.g_drawPage = gfx_getDisplayPage();
        gfx_setPageN(((D.g_drawPage === 0) ? 1 : 0));
        gfx_setColor(peek_i16(D.g_pageFront, (2) * 2));
        D.g_lineX1 = x1 - clipLeft;
        D.g_lineY1 = y1 - clipTop;
        D.g_lineX2 = x2 - clipLeft;
        D.g_lineY2 = y2 - clipTop;
        drawClipLineGlobal();
        gfx_setPageN(((D.g_drawPage !== 0) ? 1 : 0));
        gfx_nop23();
    }
    D.g_clipMaxX = 319;
    D.g_clipMaxY = 199;
    gfx_setBlitOffset(0);
}

export function drawScreenLineOnePage(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    drawClippedLineRegion(x1, y1, x2, y2, 0, 319, 0, 199, 0);
}

export function drawHudViewLine(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    if (D.g_halfScaleRender !== 0) {
        if (comm.gameData.unk4 < 2) {
            drawViewportLine(x1, y1, x2, y2);
        } else {
            drawClippedLineRegion(x1, y1, x2, y2, 104, 216, 62, 96, 0);
        }
    } else if (D.g_missionStatus !== 0) {
        drawClippedLineRegion(x1, y1, x2, y2, 48, 271, 15, 96, 0);
    } else {
        drawViewportLine(x1, y1, x2, y2);
    }
}

export function setDrawColor(color: number = 0): void {
    color = i16(color);
    poke_i16(D.g_pageFront, (2) * 2, color);
    poke_i16(D.g_pageBack, (2) * 2, color);
}

export function fillRectBoth(x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = i16(x2);
    y2 = i16(y2);
    fillSpanRect(D.g_pageFront, x1, y1, x2, y2);
    fillSpanRect(D.g_pageBack, x1, y1, x2, y2);
}

export function drawColorPoint(screenX: number = 0, screenY: number = 0, color: number = 0): void {
    screenX = i16(screenX);
    screenY = i16(screenY);
    color = i16(color);
    setDrawColor(color);
    drawFullscreenLine(screenX, screenY, screenX, screenY);
}

export function drawMapPoint(x: number = 0, y: number = 0, color: number = 0): void {
    x = i16(x);
    y = i16(y);
    color = i16(color);
    setDrawColor(color);
    drawFullscreenLine(x, y, x, y);
}

export function switchIndicatorColor(indicatorIdx: number = 0, color: number = 0): void {
    indicatorIdx = i16(indicatorIdx);
    color = i16(color);
    if (D.g_hudVisible === 0) {
        return;
    }
    if ((peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (7) * 2), 0)) !== color) {
        gfx_switchColor(D.g_pageFront, peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (3) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (4) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (5) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (6) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (7) * 2), 0), color);
        gfx_switchColor(D.g_pageBack, peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (3) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (4) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (5) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (6) * 2), 0), peek_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (7) * 2), 0), color);
        poke_i16(ptrAdd(ptrAdd(D.g_tacmapIndicators, (indicatorIdx * 5) * 2), (7) * 2), 0, color);
    }
}

export function drawPanelText(panel: number = 0, text: any = 0, color: number = 0): void {
    panel = i16(panel);
    color = i16(color);
    fillPanelBox(panel, color);
    drawCenteredLabelBox(panel, text);
}

export function fillPanelBox(panelId: number = 0, color: number = 0): void {
    panelId = i16(panelId);
    color = i16(color);
    setDrawColor(color);
    if (panelId === 1) {
        fillRectBoth(24, 112, 96, 168);
    }
    if (panelId === 2) {
        fillRectBoth(120, 104, 199, 175);
    }
    if (panelId === 3) {
        fillRectBoth(232, 128, 304, 184);
    }
}

export function drawStringBothPages(text: any = 0, screenX: number = 0, screenY: number = 0, color: number = 0): void {
    screenX = i16(screenX);
    screenY = i16(screenY);
    color = i16(color);
    drawStringCentered(D.g_pageFront, text, screenX, screenY, color);
    drawStringCentered(D.g_pageBack, text, screenX, screenY, color);
}

export function drawStringActivePage(text: any = 0, screenX: number = 0, screenY: number = 0, color: number = 0): void {
    screenX = i16(screenX);
    screenY = i16(screenY);
    color = i16(color);
    if (D.g_drawPage === 0) {
        drawStringCentered(D.g_pageFront, text, screenX, screenY, color);
    } else {
        drawStringCentered(D.g_pageBack, text, screenX, screenY, color);
    }
}

export function drawStringCentered(strStruct: any = 0, text: any = 0, screenX: number = 0, screenY: number = 0, color: number = 0): void {
    screenX = i16(screenX);
    screenY = i16(screenY);
    color = i16(color);
    poke_i16(strStruct, (6) * 2, 0);
    poke_i16(strStruct, (4) * 2, screenX);
    poke_i16(strStruct, (5) * 2, screenY);
    poke_i16(strStruct, (2) * 2, color);
    gfx_drawString(strStruct, strupr(text), strlen(text));
}

export function drawNumber(value: number = 0, x: number = 0, y: number = 0, color: number = 0): void {
    value = i16(value);
    x = i16(x);
    y = i16(y);
    color = i16(color);
    let buf = new Int8Array(20);
    itoa(value, buf, 10);
    drawStringBothPages(buf, x, y, color);
}

export function readScreenPixel(screenX: number = 0, screenY: number = 0): number {
    screenX = i16(screenX);
    screenY = i16(screenY);
    return gfx.readPixel(0, screenX, screenY);
}

export function hudMessage(src: any = 0): void {
    strcpy(D.tempString, src);
    D.g_hudMsgTimer = D.g_frameRateScaling * 3;
}

export function setTimedMessage(message: any = 0): void {
    strcpy(D.string_3C04A, message);
    D.g_dirMsgTimer = D.g_frameRateScaling * 3;
}

export function missileTargetCompat(weaponType: number = 0, objIdx: number = 0): number {
    weaponType = i16(weaponType);
    objIdx = i16(objIdx);
    return i16(D.g_targetCompatTable[(weaponType * 13) + ((i8(D.g_shapeTargetCategory[D.g_planeTable.planes[objIdx].nameIndex & 0x7f])) & 0xf)]);
}
