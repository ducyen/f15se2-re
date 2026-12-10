/* Translated from stterr.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TerrainCand, TerrainTile } from './stdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { randomInt } from './stmisc';
import { abs, fclose, fopen, fread, memset } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function findNearestTerrain(worldX: number = 0, worldY: number = 0): any {
    let syb: number = 0;
    let celln: number = 0;
    let fx: number = 0;
    let y1d: number = 0;
    let offsetYn: number = 0;
    let gridX: number = 0;
    let ty: number = 0;
    let cellIdxh: number = 0;
    let id: number = 0;
    let dy: number = 0;
    let levela: number = 0;
    let x1: number = 0;
    let tilef: any = 0;
    let rowOffa: number = 0;
    let dist: number = 0;
    let dxe: number = 0;
    let tmp: number = 0;
    D.nearestTerrain.dist = 0x7fff;
    for (levela = i16(1); levela <= 2; levela = i16(levela + 1)) {
        for (id = i16(0); id < 9; id = i16(id + 1)) {
            fx = u32(scaleCoordByLevel(levela, worldX));
            gridX = i16(fx >>> 0xc);
            x1 = i16((i16(fx)) & 0xfff);
            fx = u32(scaleCoordByLevel(levela, worldY));
            y1d = i16(fx >>> 0xc);
            dy = i16((i16(fx)) & 0xfff);
            dxe = i16(D.dirDeltaX[id]);
            rowOffa = i16(D.dirDeltaY[id]);
            syb = i16((D.gridLevelSize[dxe] - x1) + 0x800);
            tmp = i16((D.gridLevelSize[rowOffa] - dy) + 0x800);
            y1d = i16(y1d + rowOffa);
            celln = i16(lookupGridCell(levela, gridX = i16(gridX + dxe), y1d));
            if (celln !== (-1)) {
                tilef = D.terrainTilePtrs[(levela) * 32 + celln];
                for (cellIdxh = i16(0); D.terrainTileCounts[(levela) * 32 + celln] > u16(cellIdxh); tilef = ptrAdd(tilef, +7), cellIdxh = i16(cellIdxh + 1)) {
                    if (D.objectTypeTable[at(TerrainTile, tilef).idx] !== 0) {
                        ty = i16(at(TerrainTile, tilef).buf3 + syb);
                        offsetYn = i16(at(TerrainTile, tilef).buf4 + tmp);
                        dist = i16(abs(ty) + abs(offsetYn));
                        if (levela === 1) {
                            dist = i16(dist >> 2);
                        } else {
                            ty = i16(ty << 2);
                            offsetYn = i16(offsetYn << 2);
                        }
                        if (dist < D.nearestTerrain.dist) {
                            D.nearestTerrain.level = i8(levela);
                            D.nearestTerrain.cellIdx = i8(cellIdxh);
                            D.nearestTerrain.gridX = i8(gridX);
                            D.nearestTerrain.gridY = i8(y1d);
                            D.nearestTerrain.tilePtr = tilef;
                            D.nearestTerrain.objectType = at(TerrainTile, D.nearestTerrain.tilePtr).idx;
                            D.nearestTerrain.dist = dist;
                            D.nearestTerrain.worldX = ty + worldX;
                            D.nearestTerrain.worldY = offsetYn + worldY;
                        }
                    }
                }
            }
        }
    }
    if (D.nearestTerrain.dist !== 0x7fff) {
        return D.nearestTerrain;
    } else {
        return 0;
    }
}

export function findTerrainOfType(type: number = 0): any {
    type = i8(type);
    let celll: number = 0;
    let u1f: number = 0;
    let u2e: number = 0;
    let step: number = 0;
    let k: number = 0;
    let cur: any = 0;
    let u3a: number = 0;
    let count: number = 0;
    let gyi: number = 0;
    let levela: number = 0;
    let gxj: number = 0;
    let tilek: any = 0;
    let u4: number = 0;
    let u5f: number = 0;
    cur = D.terrainCands;
    D.nearestTerrain.dist = 0x7fff;
    count = i16(0);
    if (D.objectTypeTable[type] === 0x10) {
        for (gxj = i16(0); gxj < 16; gxj = i16(gxj + 1)) {
            for (gyi = i16(0); gyi < 16; gyi = i16(gyi + 1)) {
                if (D.terrainGrid[(15 - gyi) * 16 + gxj] & 3) {
                    continue;
                }
                if ((celll = i16(lookupGridCell(3, gxj, gyi))) !== (-1)) {
                    tilek = D.terrainTilePtrs[(3) * 32 + celll];
                    for (k = i16(0); D.terrainTileCounts[(3) * 32 + celll] > u16(k); tilek = ptrAdd(tilek, +7), k = i16(k + 1)) {
                        if (at(TerrainTile, tilek).idx === type) {
                            at(TerrainCand, cur).tile = tilek;
                            at(TerrainCand, cur).level = 3;
                            at(TerrainCand, cur).x = gxj << 4;
                            at(TerrainCand, cur).y = gyi << 4;
                            cur = ptrAdd(cur, +8);
                            count = i16(count + 1);
                        }
                    }
                }
            }
        }
    } else {
        for (step = i16(levela = i16(1)); levela <= 2; levela = i16(levela + 1), step = i16(step + 3)) {
            for (gxj = i16(0); gxj < 0x100; gxj = i16(gxj + step)) {
                for (gyi = i16(0); gyi < 0x100; gyi = i16(gyi + step)) {
                    if (D.terrainGrid[(15 - (gyi >> 4)) * 16 + (gxj >> 4)] & 3) {
                        continue;
                    }
                    celll = i16(-1);
                    if (levela === 1) {
                        celll = i16(lookupGridCell(levela, gxj, gyi));
                    } else {
                        celll = i16(lookupGridCell(levela, gxj >> 2, gyi >> 2));
                    }
                    if (celll !== (-1)) {
                        tilek = D.terrainTilePtrs[(levela) * 32 + celll];
                        for (k = i16(0); D.terrainTileCounts[(levela) * 32 + celll] > u16(k); tilek = ptrAdd(tilek, +7), k = i16(k + 1)) {
                            if (at(TerrainTile, tilek).idx === type) {
                                at(TerrainCand, cur).tile = tilek;
                                at(TerrainCand, cur).level = levela;
                                at(TerrainCand, cur).x = gxj;
                                at(TerrainCand, cur).y = gyi;
                                cur = ptrAdd(cur, +8);
                                count = i16(count + 1);
                            }
                        }
                    }
                }
            }
        }
    }
    cur = D.terrainCands;
    if (count !== 0) {
        if (count > 1) {
            cur = ptrAdd(cur, (randomInt(count)) * 8);
        }
        D.nearestTerrain.objectType = at(TerrainTile, at(TerrainCand, cur).tile).idx;
        D.nearestTerrain.worldX = at(TerrainCand, cur).x;
        D.nearestTerrain.worldY = at(TerrainCand, cur).y;
        D.nearestTerrain.worldX = D.nearestTerrain.worldX << 12;
        D.nearestTerrain.worldY = D.nearestTerrain.worldY << 12;
        switch (at(TerrainCand, cur).level) {
        case 1:
            D.nearestTerrain.worldX = D.nearestTerrain.worldX + (i16(at(TerrainTile, at(TerrainCand, cur).tile).buf3 + 0x800));
            D.nearestTerrain.worldY = D.nearestTerrain.worldY + (at(TerrainTile, at(TerrainCand, cur).tile).buf4 + 0x800);
            break;
        case 2:
            D.nearestTerrain.worldX = D.nearestTerrain.worldX + (i16((at(TerrainTile, at(TerrainCand, cur).tile).buf3 + 0x800) << 2));
            D.nearestTerrain.worldY = D.nearestTerrain.worldY + ((at(TerrainTile, at(TerrainCand, cur).tile).buf4 + 0x800) << 2);
            break;
        case 3:
            D.nearestTerrain.worldX = D.nearestTerrain.worldX + ((i16(at(TerrainTile, at(TerrainCand, cur).tile).buf3 << 4)) + 0x8000);
            D.nearestTerrain.worldY = D.nearestTerrain.worldY + ((at(TerrainTile, at(TerrainCand, cur).tile).buf4 << 4) + 0x8000);
            break;
        }
        return D.nearestTerrain;
    }
    return 0;
}

export function scaleCoordByLevel(level: number = 0, coord: number = 0): number {
    level = i16(level);
    switch (level) {
    case 0:
        return coord << 1;
    case 1:
        return coord;
    case 2:
        return coord >>> 2;
    case 3:
        return coord >>> 4;
    case 4:
        return coord >>> 6;
    }
    return 0; // falls off the end (AX unspecified in C)
}

export function lookupGridCell(level: number = 0, col: number = 0, row: number = 0): number {
    level = i16(level);
    col = i16(col);
    row = i16(row);
    if ((((col < 0) || (row < 0)) || (col >= D.gridDim[level])) || (row >= D.gridDim[level])) {
        return i16(-1);
    }
    switch (level) {
    case 0:
        return i16(D.gridBuf5[(col & 3) + (((row & 3) << 2) + (lookupGridCell(1, col >> 2, row >> 2) << 4))]);
    case 1:
        return i16(D.gridBuf4[(col & 3) + (((row & 3) << 2) + (lookupGridCell(2, col >> 2, row >> 2) << 4))]);
    case 2:
        return i16(D.gridBuf3[(col & 3) + (((row & 3) << 2) + (lookupGridCell(3, col >> 2, row >> 2) << 4))]);
    case 3:
        return i16(D.gridBuf2[col + (row << 4)]);
    case 4:
        return i16(D.gridBuf1[col + (row << 2)]);
    }
    return 0; // falls off the end (AX unspecified in C)
}

export function parseGrid(filename: any = 0): number {
    let unused2: number = 0;
    let unused1: number = 0;
    let idx: number = 0;
    if ((D.gridFile = fopen(filename, D.strRbGrid)) === 0) {
        idx = i16(0);
        do {
            D.gridBuf1[idx] = idx;
            idx = i16(idx + 1);
        } while (idx < 16);
        memset(D.gridBuf2, 0, 0x100);
        memset(D.gridBuf3, 0, 0x200);
        memset(D.gridBuf4, 0, 0x200);
        memset(D.gridBuf5, 0, 0x200);
        return i16(0);
    }
    fread(ADDR.gridSignature, 2, 1, D.gridFile);
    if (D.gridSignature !== 0x3232) {
        fclose(D.gridFile);
        return i16(0);
    }
    fread(D.gridBuf1, 1, 16, D.gridFile);
    fread(D.gridBuf2, 1, 0x100, D.gridFile);
    fread(D.gridBuf3, 1, 0x200, D.gridFile);
    fread(D.gridBuf4, 1, 0x200, D.gridFile);
    fread(D.gridBuf5, 1, 0x200, D.gridFile);
    fclose(D.gridFile);
    return 0; // falls off the end (AX unspecified in C)
}

export function parseTerrain(filename: any = 0): number {
    let tileNum: number = 0;
    let entryf: number = 0;
    let tileOffsetc: number = 0;
    let level: number = 0;
    const tileIdx__ = new Int16Array(1);
    if ((D.gridFile = fopen(filename, D.strRbTerrain)) === 0) {
        return i16(0);
    }
    fread(ADDR.terrainSignature, 2, 1, D.gridFile);
    if (D.terrainSignature !== 0x3131) {
        fclose(D.gridFile);
        return i16(0);
    }
    fread(D.terrainBuf1, 2, 5, D.gridFile);
    for (level = i16(0); level < 5; level = i16(level + 1)) {
        if (D.terrainBuf1[level] > 32) {
            return i16(0);
        }
        fread(ptrAdd(D.terrainTileCounts, (level) * 64), 2, D.terrainBuf1[level], D.gridFile);
    }
    tileOffsetc = i16(0);
    for (level = i16(0); level < 5; level = i16(level + 1)) {
        for (entryf = i16(0); D.terrainBuf1[level] > u16(entryf); entryf = i16(entryf + 1)) {
            D.terrainTilePtrs[(level) * 32 + entryf] = ptrAdd(D.terrainTileBlock, tileOffsetc);
            for (tileNum = u16(0); tileNum < D.terrainTileCounts[(level) * 32 + entryf]; tileNum = u16(tileNum + 1)) {
                if (tileOffsetc > 3500) {
                    return i16(0);
                }
                fread(addrOf(at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffsetc)), 'buf3'), 2, 1, D.gridFile);
                fread(addrOf(at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffsetc)), 'buf4'), 2, 1, D.gridFile);
                fread(addrOf(at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffsetc)), 'buf5'), 2, 1, D.gridFile);
                fread(tileIdx__, 2, 1, D.gridFile);
                at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffsetc)).idx = tileIdx__[0];
                tileOffsetc = i16(tileOffsetc + (7));
            }
        }
    }
    fclose(D.gridFile);
    return 0; // falls off the end (AX unspecified in C)
}
