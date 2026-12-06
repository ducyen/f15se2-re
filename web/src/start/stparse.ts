/* Translated from stparse.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TerrainTile } from './stdata.generated';
import { comm } from '../egame/comm';
import { cstr, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { doNothing2, fclose, fopen, fread, getch, mystrcpy, nearmemset } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function parseGridTerrain(): void {
    parseGrid();
    parseTerrain(D.regnPlhPtr);
    D.terrainDirtyFlag = 0;
}

export function parseTerrain(filename: any = 0): void {
    const tileIdx__ = new Int16Array(1);
    let level: number = 0;
    let tileOffset: number = 0;
    let entry: number = 0;
    let tileNum: number = 0;
    replaceExtension(filename, ".3dT");
    if ((D.fileHandle = fopen(filename, "rb")) === 0) {
        showMsgWaitKey("Open Error on *.3DT, assuming new file !");
    } else {
        fread(ADDR.terrainSignature, 2, 1, D.fileHandle);
        if (D.terrainSignature !== 0x3131) {
            showMsgWaitKey("Bad Tile file format.");
        } else {
            fread(D.terrainBuf1, 2, 5, D.fileHandle);
            for (level = i16(0); level < 5; level = i16(level + 1)) {
                if (D.terrainBuf1[level] > 32) {
                    showMsgWaitKey("Too many tiles.");
                    return;
                }
                fread(D.terrainTileCounts[level], 2, D.terrainBuf1[level], D.fileHandle);
            }
            tileOffset = i16(0);
            for (level = i16(0); level < 5; level = i16(level + 1)) {
                for (entry = i16(0); D.terrainBuf1[level] > u16(entry); entry = i16(entry + 1)) {
                    D.terrainTilePtrs[level].entries[entry] = ptrAdd(D.terrainTileBlock, tileOffset);
                    for (tileNum = u16(0); tileNum < D.terrainTileCounts[level].entries[entry]; tileNum = u16(tileNum + 1)) {
                        if (tileOffset > 3500) {
                            showMsgWaitKey("Too much tile data");
                            return;
                        }
                        fread(addrOf(at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffset)), 'buf3'), 2, 1, D.fileHandle);
                        fread(addrOf(at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffset)), 'buf4'), 2, 1, D.fileHandle);
                        fread(addrOf(at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffset)), 'buf5'), 2, 1, D.fileHandle);
                        fread(tileIdx__, 2, 1, D.fileHandle);
                        at(TerrainTile, ptrAdd(D.terrainTileBlock, tileOffset)).idx = tileIdx__[0];
                        tileOffset = i16(tileOffset + (7));
                    }
                }
            }
        }
        fclose(D.fileHandle);
    }
}

export function parseGrid(): void {
    let idx: number = 0;
    replaceExtension(D.regnPlhPtr, ".3dG");
    if ((D.fileHandle = fopen(D.regnPlhPtr, "rb")) === 0) {
        showMsgWaitKey("Open Error on *.3DG, assuming new file !");
        idx = i16(0);
        do {
            D.gridBuf1[idx] = idx;
            idx = i16(idx + 1);
        } while (idx < 16);
        nearmemset(D.gridBuf2, 0, 0x100);
        nearmemset(D.gridBuf3, 0, 0x200);
        nearmemset(D.gridBuf4, 0, 0x200);
        nearmemset(D.gridBuf5, 0, 0x200);
        D.gridValidFlag = 0;
        return;
    }
    fread(ADDR.gridSignature, 2, 1, D.fileHandle);
    if (D.gridSignature !== 0x3232) {
        showMsgWaitKey("Bad Grid file format.");
    } else {
        fread(D.gridBuf1, 1, 16, D.fileHandle);
        fread(D.gridBuf2, 1, 0x100, D.fileHandle);
        fread(D.gridBuf3, 1, 0x200, D.fileHandle);
        fread(D.gridBuf4, 1, 0x200, D.fileHandle);
        fread(D.gridBuf5, 1, 0x200, D.fileHandle);
    }
    fclose(D.fileHandle);
}

export function showMsgWaitKey(msg: any = 0): number {
    doNothing2(msg, 0, 96, 0xf);
    throw new Error("START: " + cstr(msg)); // showMsgWaitKey: a fatal file error in the original
}

export function replaceExtension(path: any = 0, source: any = 0): void {
    let ch: number = 0;
    for (; (ch = i8(peek_i8(path, 0))) !== 46; ) {
        if (ch === 0) {
            break;
        }
        path = ptrAdd(path, +1);
    }
    mystrcpy(path, source);
}
