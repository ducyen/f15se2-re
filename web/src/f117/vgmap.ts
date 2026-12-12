/* Translated from vgmap.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileEntry } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { process3dg, scaleCoordToLod } from './vg3d';
import { rasterize3DWorld, setup3DTransform, transposeObjMatrix } from './vgdraw';
import { abs, buildInverseRotationMatrix, drawFlatShape, drawShapeAt, drv_19c, drv_250 } from './vgext';
import { reliefState } from './vg3dx';
void D; void ADDR; void mem; void comm; void at;

export function drawNearestTileObject(coord1: number = 0, coord2: number = 0, coord3: number = 0): void {
    let xOffi: number = 0;
    let celll: number = 0;
    let scaled: number = 0;
    let relY: number = 0;
    let relX: number = 0;
    let tileX: number = 0;
    let fracY: number = 0;
    let subIdxe: number = 0;
    let tileYm: number = 0;
    let lode: number = 0;
    let fracX: number = 0;
    let yOff: number = 0;
    D.posVisibleFlag = 0;
    D.nearestTile.dist = 0x7fff;
    lode = i16(4);
    scaled = i32(scaleCoordToLod(lode, coord1));
    tileX = i16((u32(scaled)) >>> 12);
    fracX = i16((i16(scaled)) & 0xfff);
    scaled = i32(scaleCoordToLod(4, coord2));
    tileYm = i16((u32(scaled)) >>> 12);
    fracY = i16((i16(scaled)) & 0xfff);
    D.viewPosZ = i16(scaleCoordToLod(4, coord3));
    xOffi = i16(0x800 - fracX);
    yOff = i16(0x800 - fracY);
    D.viewPosX = fracX - 0x800;
    D.viewPosY = fracY - 0x800;
    if ((celll = i16(process3dg(4, tileX, tileYm))) !== (-1)) {
        D.curTileEntry = D.tileEntries[(4) * 32 + celll];
        for (subIdxe = i16(1); u16(subIdxe) < D.tileEntryCount[(lode) * 32 + celll]; subIdxe = i16(subIdxe + 1), D.curTileEntry = ptrAdd(D.curTileEntry, +7)) {
            if ((!(at(TileEntry, D.curTileEntry).shape & 0x50)) && (D.shapeColorA[at(TileEntry, D.curTileEntry).shape] & 0x10)) {
                relX = i16(at(TileEntry, D.curTileEntry).x + xOffi);
                relY = i16(at(TileEntry, D.curTileEntry).y + yOff);
                D.objDistance = abs(relY) + abs(relX);
                if (D.objDistance < D.nearestTile.dist) {
                    D.nearestTile.entry = D.curTileEntry;
                    D.nearestTile.dist = D.objDistance;
                }
            }
        }
    }
    if (D.nearestTile.dist !== 0x7fff) {
        D.curTileEntry = D.nearestTile.entry;
        D.objRelX = at(TileEntry, D.curTileEntry).x - D.viewPosX;
        D.objRelY = at(TileEntry, D.curTileEntry).y - D.viewPosY;
        D.objRelZ = at(TileEntry, D.curTileEntry).z - D.viewPosZ;
        D.modelSeg = D.shapeSegs[D.shapeOffs[at(TileEntry, D.curTileEntry).shape] >> 8];
        buildInverseRotationMatrix(0, 0, 0, D.objMatrix);
        transposeObjMatrix();
        if (!reliefState.field?.solidAt(4, (tileX << 12) + 0x800 + at(TileEntry, D.curTileEntry).x, (tileYm << 12) + 0x800 + at(TileEntry, D.curTileEntry).y)) drawShapeAt(u8(D.shapeOffs[at(TileEntry, D.curTileEntry).shape]), D.objRelX, D.objRelZ, -D.objRelY, D.objMatrix);
    }
    // not in the original: the relief's surface (world/relief.ts); its solids are not drawn here
    if (reliefState.field && i32(coord3) < reliefState.field.height(u32(coord1), u32(coord2))) D.posVisibleFlag = D.posVisibleFlag | 0x80;
}

export function renderMapTerrain(transform: any = 0, mapX: number = 0, mapY: number = 0, zoomShift: number = 0): void {
    mapX = i16(mapX);
    mapY = i16(mapY);
    zoomShift = i16(zoomShift);
    let unused1: number = 0;
    let unused2: number = 0;
    D.objShade = 0;
    setup3DTransform(transform, 0, 0xc000, 0, 0, 0, 0x2000, 1, 0x100);
    drv_19c(drv_250(peek_i16(transform, (9) * 2), peek_i16(transform, (7) * 2)));
    drawMapTiles(mapX, mapY, zoomShift);
    rasterize3DWorld();
    D.word_7d5e = 0;
}

export function drawMapTiles(originX: number = 0, originY: number = 0, zoomShift: number = 0): void {
    originX = i16(originX);
    originY = i16(originY);
    zoomShift = i16(zoomShift);
    let screenXg: number = 0;
    const maxTileXc__ = new Int16Array(1);
    let cello: number = 0;
    let rowg: number = 0;
    let cola: number = 0;
    let subIdx: number = 0;
    const minTileY__ = new Int16Array(1);
    const minTileX__ = new Int16Array(1);
    let screenY: number = 0;
    const maxTileYc__ = new Int16Array(1);
    D.mapOriginX = originX >> (i8(zoomShift));
    D.mapOriginY = originY >> (i8(zoomShift));
    for (D.mapLodIndex = 4; D.mapLodIndex >= 0; --D.mapLodIndex) {
        D.modelEvenOddBit = (D.mapLodIndex <= 1 ? 0x80 : 0);
        D.curLod = D.mapTileLodTable[D.mapLodIndex];
        D.tileZoomShift = ((4 - D.curLod) * 2) + zoomShift;
        D.tileWorldSize = 0x1000 >> (i8(D.tileZoomShift));
        if (D.tileWorldSize > 16) {
            D.tileGridDim = 4 << (i8((4 - D.curLod) * 2));
            computeTileBounds(minTileX__, maxTileXc__, minTileY__, maxTileYc__);
            for (rowg = i16(minTileY__[0]); rowg <= maxTileYc__[0]; rowg = i16(rowg + 1)) {
                for (cola = i16(minTileX__[0]); cola <= maxTileXc__[0]; cola = i16(cola + 1)) {
                    screenXg = i16(((cola * D.tileWorldSize) - D.mapOriginX) + (D.tileWorldSize >> 1));
                    screenY = i16(((D.tileWorldSize * rowg) - D.mapOriginY) + (D.tileWorldSize >> 1));
                    if ((cello = i16(process3dg(D.curLod, cola, rowg))) === (-1)) {
                        continue;
                    }
                    D.curTileEntry = D.tileEntries[(D.curLod) * 32 + cello];
                    for (subIdx = i16(0); D.tileEntryCount[(D.curLod) * 32 + cello] > u16(subIdx); D.curTileEntry = ptrAdd(D.curTileEntry, +7), subIdx = i16(subIdx + 1)) {
                        if (at(TileEntry, D.curTileEntry).z === 0) {
                            D.word_7d5e = D.tileZoomShift + 0xe;
                            drawMapTileObject(at(TileEntry, D.curTileEntry).shape, (screenXg << (i8(D.tileZoomShift))) + at(TileEntry, D.curTileEntry).x, (screenY << (i8(D.tileZoomShift))) + at(TileEntry, D.curTileEntry).y);
                        }
                    }
                }
            }
        }
    }
}

export function computeTileBounds(minTileX: any = 0, maxTileX: any = 0, minTileY: any = 0, maxTileY: any = 0): void {
    worldToTileIndex(0, 0, minTileX, minTileY);
    if ((peek_i16(minTileX, 0)) < 0) {
        poke_i16(minTileX, 0, 0);
    }
    if ((peek_i16(minTileY, 0)) < 0) {
        poke_i16(minTileY, 0, 0);
    }
    worldToTileIndex(D.clipMaxX, D.clipMaxY, maxTileX, maxTileY);
    if ((peek_i16(maxTileX, 0)) >= D.tileGridDim) {
        poke_i16(maxTileX, 0, D.tileGridDim - 1);
    }
    if ((peek_i16(maxTileY, 0)) >= D.tileGridDim) {
        poke_i16(maxTileY, 0, D.tileGridDim - 1);
    }
}

export function worldToTileIndex(worldX: number = 0, worldY: number = 0, outCol: any = 0, outRow: any = 0): void {
    worldX = i16(worldX);
    worldY = i16(worldY);
    poke_i16(outCol, 0, idiv((D.mapOriginX - D.viewCenterX) + worldX, D.tileWorldSize));
    poke_i16(outRow, 0, idiv((idiv((worldY - D.viewCenterY) * 4, 3)) + D.mapOriginY, D.tileWorldSize));
}

export function drawMapTileObject(shape: number = 0, x: number = 0, y: number = 0): void {
    shape = i16(shape);
    x = i16(x);
    y = i16(y);
    let unused: number = 0;
    if ((D.curLod < 3) || ((peek_u8(D.shapeFlags, (u16(shape)) & 0xff) & 0x80) === D.modelEvenOddBit)) {
        D.modelSeg = D.shapesSeg;
        buildInverseRotationMatrix(0, 0, 0, D.objMatrix);
        transposeObjMatrix();
        drawFlatShape(u8(shape), x, 0, -y, D.objMatrix, D.mapCamera);
    }
}
