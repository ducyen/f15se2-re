/* Translated from egui.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { cosMul, sinMul } from './egmath';
import { drawClippedLineRegion, drawScreenLineOnePage, setDrawColor } from './egtacmap';
import { fillSpanRect, gfx_blitSpriteClipped, gfx_blitSpriteOpaque, gfx_copyRect } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function drawTacticalMap(page: number = 0): void {
    page = i8(page);
    let startX: number = 0;
    let code: number = 0;
    let startY: number = 0;
    let altBand: number = 0;
    let altDiff: number = 0;
    let gridX: number = 0;
    let i: number = 0;
    let gridY: number = 0;
    let radius: number = 0;
    let gridLo: number = 0;
    let gridStep: number = 0;
    radius = i16(D.g_radarScopeRange + 1);
    setDrawColor(0);
    fillSpanRect((page === 0 ? D.g_pageFront : D.g_pageBack), 120, 104, 199, 175);
    setDrawColor(8);
    gridStep = i16(1);
    if ((D.g_radarScopeRange < 2) && (D.g_detailLevel !== 0)) {
        gridStep = i16((1 << (2 - (u8(D.g_radarScopeRange)))) + 1);
    }
    gridLo = i16(1 - gridStep);
    gridX = i16(D.g_viewX_ & 0xf800);
    gridY = i16(D.g_viewY_ & 0xf800);
    i = i16(gridLo * 2);
    while ((gridStep * 2) >= i) {
        projectMapPoint((i * 0x400) + gridX, gridY + 0x1c00);
        startX = i16(D.vtxScratch.vproj.x.lo);
        startY = i16(D.vtxScratch.vproj.y.lo);
        projectMapPoint((i * 0x400) + gridX, gridY - 0x1800);
        drawClippedLineRegion(startX, startY, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 120, 199, 104, 175, 0);
        i = i16(i + 2);
    }
    i = i16(gridLo * 2);
    while ((gridStep * 2) >= i) {
        projectMapPoint(gridX + 0x1c00, (i * 0x400) + gridY);
        startX = i16(D.vtxScratch.vproj.x.lo);
        startY = i16(D.vtxScratch.vproj.y.lo);
        projectMapPoint(gridX - 0x1800, (i * 0x400) + gridY);
        drawClippedLineRegion(startX, startY, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 120, 199, 104, 175, 0);
        i = i16(i + 2);
    }
    for (i = i16(0); i < D.g_groundUnitCount; i = i16(i + 1)) {
        if ((D.g_simObjects[i].flags.b[0] & 2) && (D.g_simObjects[i].speed !== 0)) {
            projectMapPoint(D.g_simObjects[i].posX, D.g_simObjects[i].posY);
            if (D.g_projDepth !== (-1)) {
                if ((D.g_currentWeaponType === 1) && (i === D.g_airTargetLock)) {
                    drawMapMarkerBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 7);
                }
                if ((D.g_scopeSweepTimer > 0) && (i === (0xffff - D.g_threatLabelTarget))) {
                    drawMapMarkerBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, D.g_scopeArcColor);
                }
                code = i16((D.g_simObjects[i].heading.w - D.g_ourHead) + 0x800);
                altDiff = i16(D.g_simObjects[i].alt - D.g_viewZ);
                altBand = i16(0);
                if (altDiff < (-1000)) {
                    altBand = i16(1);
                }
                if (altDiff > 1000) {
                    altBand = i16(2);
                }
                blitGaugeSprite((code >> 12) & 0xf, altBand, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
            }
        }
    }
    for (i = i16(0); i < 12; i = i16(i + 1)) {
        if (D.g_projectiles[i].ttl !== 0) {
            projectMapPoint(D.g_projectiles[i].mapX, D.g_projectiles[i].mapY);
            if (D.g_projDepth !== (-1)) {
                if (D.sams[D.g_projectiles[i].specIdx].weaponClass <= 0) {
                    setDrawColor(0xc);
                } else {
                    setDrawColor(0xe);
                }
                if (D.sams[D.g_projectiles[i].specIdx].weaponClass === 3) {
                    setDrawColor(((i8(D.gfxModeUnset)) !== 0 ? 8 : 0xd));
                }
                if (!(D.g_projectiles[i].alt & 1)) {
                    setDrawColor(7);
                }
                if (i >= 8) {
                    setDrawColor(0xf);
                }
                code = i16(D.g_projectiles[i].worldX - D.g_ourHead);
                drawScreenLineOnePage(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, D.vtxScratch.vproj.x.lo - sinMul(code, radius), cosMul(code, radius) + D.vtxScratch.vproj.y.lo);
            }
        }
    }
    for (i = i16(0); i < D.g_planeCount; i = i16(i + 1)) {
        if (!(D.g_planeTable.planes[i].flags & 0x80)) {
            projectMapPoint(D.g_planeTable.planes[i].mapX, D.g_planeTable.planes[i].mapY);
            if (D.g_projDepth !== (-1)) {
                if ((D.g_currentWeaponType === 2) && (i === D.g_groundTargetLock)) {
                    drawMapMarkerBox(D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo, 7);
                }
                code = i16(5);
                if (D.g_planeTable.planes[i].flags & 0x201) {
                    code = i16(((((-D.g_ourHead) + 0x1000) >> 13) & 3) + 8);
                }
                if (D.g_planeTable.planes[i].active !== 0) {
                    code = i16(1);
                }
                if (D.g_planeTable.planes[i].flags & 8) {
                    code = i16(7);
                }
                if ((i === D.g_targetSlots[0].planeIndex) || (i === D.g_targetSlots[1].planeIndex)) {
                    code = i16(6);
                }
                blitGaugeSprite(code, 3, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
            }
        }
    }
    projectMapPoint(D.g_viewX_, D.g_viewY_);
    if (D.g_projDepth !== (-1)) {
        blitGaugeSprite(0, 3, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
    }
    for (i = i16(0); i < 4; i = i16(i + 1)) {
        if (D.mapEvents[i].ttl !== 0) {
            projectMapPoint(D.mapEvents[i].mapX, D.mapEvents[i].mapY);
            if (D.g_projDepth !== (-1)) {
                switch (D.mapEvents[i].type) {
                case 1:
                    blitGaugeSprite(2, 3, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
                    break;
                case 2:
                    blitGaugeSprite(3, 3, D.vtxScratch.vproj.x.lo, D.vtxScratch.vproj.y.lo);
                    break;
                }
            }
        }
    }
}

export function drawMapMarkerBox(centerX: number = 0, centerY: number = 0, color: number = 0): void {
    centerX = i16(centerX);
    centerY = i16(centerY);
    color = i16(color);
    setDrawColor(color);
    drawScreenLineOnePage(D.vtxScratch.vproj.x.lo - 4, D.vtxScratch.vproj.y.lo - 3, D.vtxScratch.vproj.x.lo + 4, D.vtxScratch.vproj.y.lo - 3);
    drawScreenLineOnePage(D.vtxScratch.vproj.x.lo + 4, D.vtxScratch.vproj.y.lo - 3, D.vtxScratch.vproj.x.lo + 4, D.vtxScratch.vproj.y.lo + 3);
    drawScreenLineOnePage(D.vtxScratch.vproj.x.lo + 4, D.vtxScratch.vproj.y.lo + 3, D.vtxScratch.vproj.x.lo - 4, D.vtxScratch.vproj.y.lo + 3);
    drawScreenLineOnePage(D.vtxScratch.vproj.x.lo - 4, D.vtxScratch.vproj.y.lo + 3, D.vtxScratch.vproj.x.lo - 4, D.vtxScratch.vproj.y.lo - 3);
}

export function projectMapPoint(mapX: number = 0, mapY: number = 0): void {
    mapX = i16(mapX);
    mapY = i16(mapY);
    let scaledX: number = 0;
    let scaledY: number = 0;
    let shift: number = 0;
    D.g_projDepth = 0;
    shift = i8(7 - (i8(D.g_radarScopeRange)));
    // 16-bit int: the difference wraps before the shift (grid ends past 0x7fff near the map edge)
    scaledX = i16(i16(mapX - D.g_viewX_) >> shift);
    scaledY = i16(i16(D.g_viewY_ - mapY) >> shift);
    D.vtxScratch.vproj.x.lo = cosMul(D.g_ourHead, scaledX) - sinMul(D.g_ourHead, scaledY);
    D.vtxScratch.vproj.y.lo = cosMul(D.g_ourHead, scaledY) + sinMul(D.g_ourHead, scaledX);
    D.vtxScratch.vproj.x.lo = D.vtxScratch.vproj.x.lo + 160;
    D.vtxScratch.vproj.y.lo = (-D.vtxScratch.vproj.y.lo) + 152;
    if ((D.vtxScratch.vproj.x.lo < 124) || (D.vtxScratch.vproj.x.lo > 195)) {
        D.g_projDepth = -1;
    }
    if ((D.vtxScratch.vproj.y.lo < 107) || (D.vtxScratch.vproj.y.lo > 172)) {
        D.g_projDepth = -1;
    }
}

export function blitGaugeSprite(srcCol: number = 0, srcRow: number = 0, destX: number = 0, destY: number = 0): void {
    srcCol = i16(srcCol);
    srcRow = i16(srcRow);
    destX = i16(destX);
    destY = i16(destY);
    D.gaugeSpriteParams.bufPtr = D.gfxBufPtr;
    D.gaugeSpriteParams.srcX = (srcCol * 8) + 1;
    D.gaugeSpriteParams.srcY = (srcRow * 8) + 31;
    D.gaugeSpriteParams.page = ((D.g_drawPage !== 0) ? 1 : 0);
    D.gaugeSpriteParams.dstX = destX - 3;
    D.gaugeSpriteParams.dstY = destY - 3;
    D.gaugeSpriteParams.width = 7;
    D.gaugeSpriteParams.height = 7;
    gfx_blitSpriteClipped(D.gaugeSpriteParams);
}

export function blitSprite(destX: number = 0, destY: number = 0, srcX: number = 0, srcY: number = 0, spriteWidth: number = 0, spriteHeight: number = 0, transparent: number = 0): void {
    destX = i16(destX);
    destY = i16(destY);
    srcX = i16(srcX);
    srcY = i16(srcY);
    spriteWidth = i16(spriteWidth);
    spriteHeight = i16(spriteHeight);
    transparent = i16(transparent);
    D.blitSpriteParams.bufPtr = D.gfxBufPtr;
    D.blitSpriteParams.srcX = srcX;
    D.blitSpriteParams.srcY = srcY;
    D.blitSpriteParams.page = ((D.g_drawPage !== 0) ? 1 : 0);
    D.blitSpriteParams.dstX = destX;
    D.blitSpriteParams.dstY = destY;
    D.blitSpriteParams.width = spriteWidth;
    D.blitSpriteParams.height = spriteHeight;
    D.blitSpriteParams.pad19[0] = i8(transparent);
    if (transparent !== 0) {
        D.blitSpriteParams.flags = 1;
        gfx_blitSpriteClipped(D.blitSpriteParams);
        return;
    }
    D.blitSpriteParams.flags = 0x10;
    gfx_blitSpriteOpaque(D.blitSpriteParams);
}

export function cacheScopePanel(): void {
    gfx_copyRect(peek_i16(D.g_pageFront, 0), 24, 112, peek_i16(D.g_pageOffscreen, 0), 24, 112, 73, 57);
}

export function restoreScopePanel(): void {
    gfx_copyRect(peek_i16(D.g_pageOffscreen, 0), 24, 112, peek_i16(D.g_pageFront, 0), 24, 112, 73, 57);
    gfx_copyRect(peek_i16(D.g_pageFront, 0), 24, 112, peek_i16(D.g_pageBack, 0), 24, 112, 73, 57);
}

export function captureScopePanel(): void {
    gfx_copyRect(peek_i16(D.g_pageOffscreen, 0), 24, 112, (D.g_drawPage ? peek_i16(D.g_pageBack, 0) : peek_i16(D.g_pageFront, 0)), 24, 112, 73, 57);
}
