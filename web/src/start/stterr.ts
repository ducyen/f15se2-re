/* Translated from stterr.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TerrainTile } from './stdata.generated';
import { comm } from '../egame/comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { abs } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function findNearestTerrain(worldX: number = 0, worldY: number = 0): any {
    let tmp: number = 0;
    let dx: number = 0;
    let dist: number = 0;
    let rowOff: number = 0;
    let x1: number = 0;
    let level: number = 0;
    let dy: number = 0;
    let i: number = 0;
    let cellIdx: number = 0;
    let gridX: number = 0;
    let offsetY: number = 0;
    let y1: number = 0;
    let cell: number = 0;
    let sy: number = 0;
    let ty: number = 0;
    let fx: number = 0;
    D.nearestTerrain.dist = 0x7fff;
    for (level = i16(1); level <= 2; level = i16(level + 1)) {
        for (i = i16(0); i < 9; i = i16(i + 1)) {
            fx = u32(scaleCoordByLevel(level, worldX));
            gridX = i16(fx >>> 0xc);
            x1 = i16((i16(fx)) & 0xfff);
            fx = u32(scaleCoordByLevel(level, worldY));
            y1 = i16(fx >>> 0xc);
            dy = i16((i16(fx)) & 0xfff);
            dx = i16(D.dirDeltaX[i]);
            rowOff = i16(D.dirDeltaY[i]);
            sy = i16((peek_i16(ADDR.gridLevelSize, dx * 2) - x1) + 0x800); // dx = -1 reads the tail of dirDeltaY, as in the original
            tmp = i16((peek_i16(ADDR.gridLevelSize, rowOff * 2) - dy) + 0x800);
            y1 = i16(y1 + rowOff);
            cell = i16(lookupGridCell(level, gridX = i16(gridX + dx), y1));
            if (cell !== (-1)) {
                D.tileDataPtr = D.terrainTilePtrs[level].entries[cell];
                for (cellIdx = i16(0); D.terrainTileCounts[level].entries[cell] > u16(cellIdx); cellIdx = i16(cellIdx + 1)) {
                    if (D.objectTypeTable[at(TerrainTile, D.tileDataPtr).idx] !== 0) {
                        ty = i16(at(TerrainTile, D.tileDataPtr).buf3 + sy);
                        offsetY = i16(at(TerrainTile, D.tileDataPtr).buf4 + tmp);
                        dist = i16(abs(ty) + abs(offsetY));
                        if (level === 1) {
                            dist = i16(dist >> 2);
                        } else {
                            ty = i16(ty << 2);
                            offsetY = i16(offsetY << 2);
                        }
                        if (dist < D.nearestTerrain.dist) {
                            D.nearestTerrain.level = i8(level);
                            D.nearestTerrain.cellIdx = i8(cellIdx);
                            D.nearestTerrain.gridX = i8(gridX);
                            D.nearestTerrain.gridY = i8(y1);
                            D.nearestTerrain.tilePtr = D.tileDataPtr;
                            D.nearestTerrain.objectType = at(TerrainTile, D.nearestTerrain.tilePtr).idx;
                            D.nearestTerrain.dist = dist;
                            D.nearestTerrain.worldX = ty + worldX;
                            D.nearestTerrain.worldY = offsetY + worldY;
                        }
                    }
                    D.tileDataPtr = ptrAdd(D.tileDataPtr, +7);
                }
            }
        }
    }
    if (D.nearestTerrain.dist !== 0x7fff) {
        return ADDR.nearestTerrain;
    } else {
        return 0;
    }
}

export function scaleCoordByLevel(level: number = 0, coord: number = 0): number {
    level = i16(level);
    switch (level) {
    case 4:
        return coord >>> 6;
    case 3:
        return coord >>> 4;
    case 2:
        return coord >>> 2;
    case 1:
        return coord;
    case 0:
        return coord << 1;
    }
    return 0;
}

export function lookupGridCell(level: number = 0, col: number = 0, row: number = 0): number {
    level = i16(level);
    col = i16(col);
    row = i16(row);
    if ((((col < 0) || (row < 0)) || (col >= D.gridLevelSize[level + 3])) || (row >= D.gridLevelSize[level + 3])) {
        return i16(-1);
    }
    switch (level) {
    case 4:
        return i16(D.gridBuf1[col + (row << 2)]);
    case 3:
        return i16(D.gridBuf2[col + (row << 4)]);
    case 2:
        return i16(D.gridBuf3[(col & 3) + (((row & 3) << 2) + (lookupGridCell(3, col >> 2, row >> 2) << 4))]);
    case 1:
        return i16(D.gridBuf4[(col & 3) + (((row & 3) << 2) + (lookupGridCell(2, col >> 2, row >> 2) << 4))]);
    case 0:
        return i16(D.gridBuf5[(col & 3) + (((row & 3) << 2) + (lookupGridCell(1, col >> 2, row >> 2) << 4))]);
    }
    return 0;
}
