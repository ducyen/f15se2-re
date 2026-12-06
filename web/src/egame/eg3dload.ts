/* Translated from eg3dload.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileSceneObject } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawStringBothPages, fillRectBoth, setDrawColor } from './egtacmap';
import { FP_OFF, FP_SEG, X, fclose, fopen, fread, getch, gfx_flipPage, gfx_waitRetrace, memcpy, misc_getKey, movedata, segread, strcpy, uintptr_t } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function load3DAll(): void {
    load3DG();
    load3DT(D.regnStr);
    load3D3(D.regnStr);
    D.g_unusedLoadDoneFlag = 0;
}

export function load3D3(fileName: any = 0): void {
    let objDataEnd: any = 0;
    let dstPtr: any = 0;
    let slot: number = 0;
    let subCount: number = 0;
    let sub: number = 0;
    let chunk: number = 0;
    strcpyFromDot(fileName, ".3D3");
    if ((D.fileHandle = fopen(fileName, "rb")) === 0) {
        printError("Open Error on *.3D3");
        return;
    }
    fread(ADDR.sign3d3, 2, 1, D.fileHandle);
    if (D.sign3d3 !== 0x3333) {
        printError("Bad Obj file format.");
        fclose(D.fileHandle);
        return;
    }
    fread(ADDR.size3d3, 2, 1, D.fileHandle);
    fread(D.buf3d3, 2, D.size3d3, D.fileHandle);
    fread(ADDR.size3d3_2, 2, 1, D.fileHandle);
    if (D.size3d3_2 > 0xadd4) {
        printError("Object data too big.");
        fclose(D.fileHandle);
        return;
    }
    objDataEnd = ptrAdd(X.g_world3dData, D.size3d3_2);
    D.buf3d3[D.size3d3] = D.size3d3_2;
    for (dstPtr = X.g_world3dData; D.size3d3_2 !== 0; D.size3d3_2 = D.size3d3_2 - chunk, dstPtr = ptrAdd(dstPtr, (0x800))) {
        chunk = i16((D.size3d3_2 >= 0x800 ? 0x800 : D.size3d3_2));
        fread(D.flt15_buf2, 1, chunk, D.fileHandle);
        memcpy(dstPtr, D.flt15_buf2, chunk);
    }
    fread(ADDR.size3d3_3, 1, 1, D.fileHandle);
    if (D.size3d3_3 !== 0) {
        fread(D.buf3d3_1, 1, D.size3d3_3, D.fileHandle);
        fread(D.buf3d3_2, 1, D.size3d3_3, D.fileHandle);
        fread(D.buf3d3_3, 1, D.size3d3_3, D.fileHandle);
        fread(ADDR.size3d3_4, 1, 1, D.fileHandle);
        fread(D.g_replayLog.vertexX, 2, D.size3d3_4, D.fileHandle);
        fread(ADDR.size3d3_5, 1, 1, D.fileHandle);
        fread(D.g_modelVertY, 2, D.size3d3_5, D.fileHandle);
        fread(ADDR.size3d3_6, 1, 1, D.fileHandle);
        fread(D.g_modelVertZ, 2, D.size3d3_6, D.fileHandle);
    }
    fclose(D.fileHandle);
    if ((D.fileHandle = fopen("photo.3d3", "rb")) === 0) {
        printError("PHOTO.3D3 missing");
        return;
    }
    fclose(D.fileHandle);
    gfx_waitRetrace();
    for (slot = i16(0); slot < 2; slot = i16(slot + 1)) {
        if ((subCount = i16(D.g_targetSlots[slot].flags >> 8)) !== 0) {
            D.fileHandle = fopen("photo.3d3", "rb");
            fread(ADDR.sign3d3, 2, 1, D.fileHandle);
            fread(ADDR.size3d3_7, 2, 1, D.fileHandle);
            fread(D.g_modelOffsetTable, 2, D.size3d3_7, D.fileHandle);
            fread(ADDR.size3d3_2, 2, 1, D.fileHandle);
            D.g_modelOffsetTable[D.size3d3_7] = D.size3d3_2;
            for (sub = i16(0); sub <= subCount; sub = i16(sub + 1)) {
                chunk = i16(D.g_modelOffsetTable[sub + 1] - D.g_modelOffsetTable[sub]);
                while (chunk > 0x800) {
                    fread(D.flt15_buf2, 1, 0x800, D.fileHandle);
                    chunk = i16(chunk - 0x800);
                }
                fread(D.flt15_buf2, 1, chunk, D.fileHandle);
                memcpy(objDataEnd, D.flt15_buf2, chunk);
            }
            objDataEnd = ptrAdd(objDataEnd, (chunk));
            if (slot === 0) {
                D.buf3d3[D.size3d3 + 1] = D.buf3d3[D.size3d3] + chunk;
            }
            fclose(D.fileHandle);
        }
    }
    if (((ptrDiff(objDataEnd, X.g_world3dData) / 1)) > 0xadd4) {
        printError("ObjData overflow");
    }
}

export function load3DT(fileName: any = 0): void {
    let shape: number = 0;
    let cat: number = 0;
    let byteOff: number = 0;
    let tile: number = 0;
    let obj: number = 0;
    strcpyFromDot(fileName, ".3dT");
    if ((D.fileHandle = fopen(fileName, "rb")) === 0) {
        printError("Open Error on *.3DT");
        return;
    }
    fread(ADDR.sign3dt, 2, 1, D.fileHandle);
    if (D.sign3dt !== 0x3131) {
        printError("Bad Tile file format.");
        fclose(D.fileHandle);
        return;
    }
    fread(D.sizes3dt, 2, 5, D.fileHandle);
    for (cat = i16(0); cat < 5; cat = i16(cat + 1)) {
        if (D.sizes3dt[cat] > 32) {
            printError("Too many tiles.");
            return;
        }
        fread(ptrAdd(D.matrix3dt, (cat) * 64), 2, D.sizes3dt[cat], D.fileHandle);
    }
    byteOff = i16(0);
    for (cat = i16(0); cat < 5; cat = i16(cat + 1)) {
        for (tile = i16(0); D.sizes3dt[cat] > u16(tile); tile = i16(tile + 1)) {
            D.matrix3dt_2[(cat) * 32 + tile] = ptrAdd(D.buf_3dt, byteOff);
            for (obj = i16(0); D.matrix3dt[(cat) * 32 + tile] > u16(obj); obj = i16(obj + 1)) {
                if (byteOff > 4000) {
                    printError("Too much tile data");
                    return;
                }
                fread(ADDR.buf_3dt + byteOff, 2, 1, D.fileHandle);
                fread(ADDR.buf_3dt + byteOff + 2, 2, 1, D.fileHandle);
                fread(ADDR.buf_3dt + byteOff + 4, 2, 1, D.fileHandle);
                const shapeBuf = new Int16Array(1);
                fread(shapeBuf, 2, 1, D.fileHandle);
                shape = shapeBuf[0];
                at(TileSceneObject, ADDR.buf_3dt + byteOff).shape = u8(shape);
                byteOff = i16(byteOff + (7));
            }
        }
    }
    fclose(D.fileHandle);
}

export function load3DG(): void {
    let unused_1: number = 0;
    let unused_2: number = 0;
    let unused_3: number = 0;
    strcpyFromDot(D.regnStr, ".3dG");
    if ((D.fileHandle = fopen(D.regnStr, "rb")) === 0) {
        printError("Open Error on *.3DG");
        return;
    }
    gfx_waitRetrace();
    fread(ADDR.sign3dg, 2, 1, D.fileHandle);
    if (D.sign3dg !== 0x3232) {
        printError("Bad Grid file format.");
        fclose(D.fileHandle);
        return;
    }
    fread(D.buf1_3dg, 1, 16, D.fileHandle);
    fread(D.buf1_3dg, 1, 0x100, D.fileHandle);
    fread(D.buf2_3dg, 1, 0x200, D.fileHandle);
    fread(D.buf3_3dg, 1, 0x200, D.fileHandle);
    fread(D.buf4_3dg, 1, 0x200, D.fileHandle);
    fclose(D.fileHandle);
    memcpy(D.g_topLodGrid, ptrAdd(D.g_theaterGrids, (comm.gameData.theater & 7) * 64), 64);
}

export function printError(msg: any = 0): void {
    gfx_flipPage();
    drawStringBothPages(msg, 0, 96, 0xf);
    getch();
}

export function strcpyFromDot(dst: any = 0, src: any = 0): void {
    let ch: number = 0;
    while (((ch = i8(peek_i8(dst, 0))) !== 46) && (ch !== 0)) {
        dst = ptrAdd(dst, +1);
    }
    strcpy(dst, src);
}
