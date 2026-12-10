/* Translated from eg3dmap.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileObject, TileSceneObject } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { setViewPosition, setViewRotation } from './eg3dcam';
import { process3dg } from './eg3dgrid';
import { scaleCoordToLod } from './eg3dproj';
import { setupViewport } from './eg3dvp';
import { drawProjectionSphere } from './egsphere';
import { X, abs, gfx_calcRowAddr, gfx_nop23, gfx_setBlitOffset, gfx_setBlitOffset2, memcpy, renderSortedListFar, transformModelVerticesFar } from './egext';
import { beginScene, drawMapTileObject, testInsideSolid } from './eg3dhost';
void D; void ADDR; void mem; void comm; void at;

export function findNearestTileObject(worldX: number = 0, worldY: number = 0): any {
    let p: number = 0;
    let q: number = 0;
    let a: number = 0;
    let r: number = 0;
    let b: number = 0;
    let c: number = 0;
    let d: number = 0;
    let e: number = 0;
    let f: number = 0;
    let g: number = 0;
    let h: number = 0;
    let i: number = 0;
    let j: number = 0;
    let k: number = 0;
    let l: number = 0;
    let m: number = 0;
    let n: number = 0;
    let o: number = 0;
    D.nearestTile.dist = 0x7fff;
    for (c = i16(1); c <= 2; c = i16(c + 1)) {
        for (e = i16(0); e < 9; e = i16(e + 1)) {
            m = scaleCoordToLod(c, worldX);
            i = i16(m >>> 12);
            r = i16(m & 0xfff);
            m = scaleCoordToLod(c, worldY);
            k = i16(m >>> 12);
            d = i16(m & 0xfff);
            a = i16(D.g_neighborSampling.gridX[e]);
            b = i16(D.g_neighborSampling.gridY[e]);
            o = i16((D.g_neighborSampling.lut[a] - r) + 0x800);
            p = i16((D.g_neighborSampling.lut[b] - d) + 0x800);
            n = i16(process3dg(c, i = i16(i + a), k = i16(k + b)));
            if (n !== (-1)) {
                D.g_curTileEntry = D.matrix3dt_2[(c) * 32 + n];
                for (f = i16(0); D.matrix3dt[(c) * 32 + n] > u16(f); f = i16(f + 1)) {
                    if (D.g_shapeTargetCategory[at(TileSceneObject, D.g_curTileEntry).shape & 0x7f] !== 0) {
                        h = i16(o + at(TileSceneObject, D.g_curTileEntry).x);
                        j = i16(at(TileSceneObject, D.g_curTileEntry).y + p);
                        q = i16(abs(h) + abs(j));
                        if (c === 1) {
                            q = i16(q >> 2);
                        } else {
                            h = i16(h << 2);
                            j = i16(j << 2);
                        }
                        g = i16(at(TileSceneObject, D.g_curTileEntry).shape);
                        if (((at(TileSceneObject, D.g_curTileEntry).shape & 0x80) !== 0) && (lookupTileEntry(c, f, i, k) !== 0)) {
                            g = i16(D.g_dynTileEntries[D.g_tileEntryIdx].shape);
                        }
                        if (q < D.nearestTile.dist) {
                            const model = D.buf3d3[g] & 0xffff;
                            if (peek_i16(X.g_world3dData, model) !== 0 || peek_i8(X.g_world3dData, model + 2) !== 0 || D.g_render3DTiles !== 0) {
                                D.nearestTile.lod = u8(c);
                                D.nearestTile.subIndex = u8(f);
                                D.nearestTile.tileX = u8(i);
                                D.nearestTile.tileY = u8(k);
                                D.nearestTile.entry = D.g_curTileEntry;
                                D.nearestTile.id = g;
                                D.nearestTile.dist = q;
                                D.nearestTile.x = worldX + (h);
                                D.nearestTile.y = worldY + (j);
                            }
                        }
                    }
                    D.g_curTileEntry = ptrAdd(D.g_curTileEntry, +7);
                }
            }
        }
    }
    if (D.nearestTile.dist !== 0x7fff) {
        return ADDR.nearestTile; // its near address, as the C returns &nearestTile (a struct here would be stored as 0)
    }
    return 0;
}

export function addTileEntry(rec: any = 0, value: number = 0, tag: number = 0): void {
    value = i16(value);
    tag = i8(tag);
    at(TileObject, rec).shapeOff = value;
    at(TileObject, rec).flag = tag;
    memcpy(D.g_dynTileEntries[D.g_tileEntryCount++], addrOf(at(TileObject, rec), 'lod'), 8);
    at(TileSceneObject, at(TileObject, rec).entry).shape = at(TileSceneObject, at(TileObject, rec).entry).shape | 0x80;
}

export function lookupTileEntry(lod: number = 0, subIndex: number = 0, tileX: number = 0, tileY: number = 0): number {
    lod = i16(lod);
    subIndex = i16(subIndex);
    tileX = i16(tileX);
    tileY = i16(tileY);
    for (D.g_tileEntryIdx = D.g_tileEntryCount - 1; D.g_tileEntryIdx >= 0; --D.g_tileEntryIdx) {
        if ((((D.g_dynTileEntries[D.g_tileEntryIdx].lod === lod) && (D.g_dynTileEntries[D.g_tileEntryIdx].subIndex === subIndex)) && (D.g_dynTileEntries[D.g_tileEntryIdx].tileX === tileX)) && (D.g_dynTileEntries[D.g_tileEntryIdx].tileY === tileY)) {
            return i16(D.g_dynTileEntries[D.g_tileEntryIdx].value);
        }
    }
    return i16(0);
}

export function drawNearestTileObject(coord1: number = 0, coord2: number = 0, coord3: number = 0): void {
    D.g_posVisibleFlag = D.g_posVisibleFlag & ~0xff;
    D.nearestTile.dist = 0x7fff;
    const lod = 4;
    let scaled = scaleCoordToLod(lod, coord1);
    const tileX = i16(scaled >>> 12);
    const fracX = i16(scaled & 0xfff);
    scaled = scaleCoordToLod(lod, coord2);
    const tileY = i16(scaled >>> 12);
    const fracY = i16(scaled & 0xfff);
    D.g_viewPosZ = i16(scaleCoordToLod(lod, coord3));
    const xOff = i16(0x800 - fracX);
    const yOff = i16(0x800 - fracY);
    D.g_viewPosX = fracX - 0x800;
    D.g_viewPosY = fracY - 0x800;
    const cell = i16(process3dg(lod, tileX, tileY));
    let entry = 0;
    if (cell !== -1) {
        D.g_curTileEntry = D.matrix3dt_2[lod * 32 + cell];
        for (let subIdx = 1; subIdx < D.matrix3dt[lod * 32 + cell]; subIdx++) {
            const relX = i16(at(TileSceneObject, D.g_curTileEntry).x + xOff);
            const relY = i16(at(TileSceneObject, D.g_curTileEntry).y + yOff);
            D.g_objDistance = abs(relX) + abs(relY);
            if (D.nearestTile.dist > D.g_objDistance) {
                entry = D.g_curTileEntry;
                D.nearestTile.entry = entry;
                D.nearestTile.dist = D.g_objDistance;
            }
            D.g_curTileEntry = D.g_curTileEntry + 7;
        }
    }
    if (D.nearestTile.dist !== 0x7fff) {
        D.g_curTileEntry = D.nearestTile.entry;
        const e = at(TileSceneObject, D.g_curTileEntry);
        D.g_objRelX = e.x - D.g_viewPosX;
        D.g_objRelY = e.y - D.g_viewPosY;
        D.g_objTransform[0] = e.z - D.g_viewPosZ;
        D.g_objRenderMode = D.g_objRenderMode & ~0xff;
        D.g_objDistance = 0;
        D.g_objHasRotation = 0;
        testInsideSolid(D.buf3d3[e.shape], D.g_objRelX, D.g_objRelY, D.g_objTransform[0]);
    }
}

export function renderMapTerrain(transform: any = 0, mapX: number = 0, mapY: number = 0, zoomShift: number = 0): void {
    mapX = i16(mapX);
    mapY = i16(mapY);
    zoomShift = i16(zoomShift);
    D.g_objShade = 0;
    setup3DTransform(transform, 0, 0, 0, 0, 0, 0, 0);
    gfx_setBlitOffset(gfx_calcRowAddr(peek_i16(transform, 9 * 2), peek_i16(transform, 7 * 2)));
    drawMapTiles(mapX, mapY, zoomShift);
    rasterize3DWorld();
}

export function drawMapTiles(originX: number = 0, originY: number = 0, zoomShift: number = 0): void {
    originX = i16(originX);
    originY = i16(originY);
    zoomShift = i16(zoomShift);
    D.g_mapOriginX = originX >> zoomShift;
    D.g_mapOriginY = originY >> zoomShift;
    for (D.g_mapLodIndex = 4; D.g_mapLodIndex >= 0; D.g_mapLodIndex = D.g_mapLodIndex - 1) {
        D.g_curLod = D.g_mapTileLodTable[D.g_mapLodIndex];
        D.g_modelEvenOddBit = D.g_mapLodIndex <= 1 ? 0x40 : 0;
        D.g_tileZoomShift = zoomShift - D.g_curLod * 2 + 8;
        D.g_tileWorldSize = 0x1000 >> D.g_tileZoomShift;
        if (D.g_tileWorldSize > 16) {
            D.g_tileGridDim = 4 << (8 - D.g_curLod * 2);
            const b = computeTileBounds();
            for (let row = b.minTileY; row <= b.maxTileY; row++) {
                for (let col = b.minTileX; col <= b.maxTileX; col++) {
                    const screenX = i16(col * D.g_tileWorldSize - D.g_mapOriginX + (D.g_tileWorldSize >> 1));
                    const screenY = i16(row * D.g_tileWorldSize - D.g_mapOriginY + (D.g_tileWorldSize >> 1));
                    const cell = process3dg(D.g_curLod, col, row);
                    if (cell !== -1) {
                        D.g_curTileEntry = D.matrix3dt_2[D.g_curLod * 32 + cell];
                        for (let subIdx = 0; D.matrix3dt[D.g_curLod * 32 + cell] > subIdx; subIdx++) {
                            const e = at(TileSceneObject, D.g_curTileEntry);
                            if (e.z === 0) {
                                drawMapTileObject(D.buf3d3[e.shape], (e.x >> D.g_tileZoomShift) + screenX, (e.y >> D.g_tileZoomShift) + screenY);
                            }
                            D.g_curTileEntry = D.g_curTileEntry + 7;
                        }
                    }
                }
            }
        }
    }
}

export function computeTileBounds() {
    const lo = worldToTileIndex(0, 0);
    const hi = worldToTileIndex(D.g_clipMaxX, D.g_clipMaxY);
    return {
        minTileX: Math.max(0, lo.col),
        minTileY: Math.max(0, lo.row),
        maxTileX: Math.min(D.g_tileGridDim - 1, hi.col),
        maxTileY: Math.min(D.g_tileGridDim - 1, hi.row)
    };
}

export function worldToTileIndex(worldX: number, worldY: number) {
    return {
        col: i16(idiv(worldX - D.g_viewCenterX + D.g_mapOriginX, D.g_tileWorldSize)),
        row: i16(idiv(idiv((worldY - D.g_viewCenterY) * 4, 3) + D.g_mapOriginY, D.g_tileWorldSize))
    };
}

export function aspectScaleY(screenY: number = 0): number {
    screenY = i16(screenY);
    return i16(screenY - (screenY >> 2));
}

export function setup3DTransform(model: any = 0, angleX: number = 0, angleY: number = 0, angleZ: number = 0, posX: number = 0, posY: number = 0, posZ: number = 0, renderScene: number = 0): void {
    angleX = i16(angleX);
    angleY = i16(angleY);
    angleZ = i16(angleZ);
    posX = i16(posX);
    posY = i16(posY);
    posZ = i16(posZ);
    renderScene = i16(renderScene);
    setupViewport(model);
    beginScene(model, angleX, angleY, angleZ, renderScene !== 0);
    setViewRotation(angleX, angleY, angleZ);
    setViewPosition(posX, posY, posZ);
    if (renderScene !== 0) {
        D.g_posVisibleFlag = 0;
        if (D.g_detailLevel === 0) {
            D.g_offscreenRender = 1;
        }
        if (D.g_offscreenRender === 0) {
            transformModelVerticesFar();
        }
        drawProjectionSphere(peek_i16(model, (2) * 2));
    }
    D.g_sortedObjCount = 0;
    D.g_spinAngle = D.g_spinAngle - (idiv(0x3000, D.g_frameRateScaling));
}

export function rasterize3DWorld(): void {
    renderSortedListFar();
    gfx_setBlitOffset2();
    gfx_nop23();
    D.g_offscreenRender = 0;
}
