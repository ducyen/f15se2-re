/* Translated from vgload.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileEntry, TileObject } from './vgdata.generated';
import { comm } from './comm';
import { MK_FP, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { process3dg, scaleCoordToLod } from './vg3d';
import { loadFile } from './vgdraw';
import { setRiverShapes } from './vg3dx';
import { host } from '../egame/host';
import { cstr } from '../c/cstd';
import { drawStringActivePage } from './vgmfd';
import { FP_OFF, FP_SEG, abs, fclose, fopen, fread, getch, memcpy, strcpy } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function loadRegionShapes(name_: any = 0): void {
    let seg2n: number = 0;
    let seg: number = 0;
    let pn: any = 0;
    let kc: number = 0;
    let n: number = 0;
    let i: number = 0;
    let q: any = 0;
    strcpyFromDot(name_, D.strExt3dx);
    if ((seg = u16(loadFile(name_))) !== 0) {
        pn = MK_FP(D.shapesSeg = seg, 0);
        setRiverShapes(host.files?.get(cstr(name_))); // not in the original: rivers (vg3dx.ts)
        D.shapeCount = peek_i16(((__t: any) => (pn = ptrAdd(__t, +2), __t))(pn), 0);
        pn = ptrAdd(pn, ((D.shapeCount + 1) * 2));
        q = pn;
        for (i = i16(0); u16(i) < D.shapeCount; i = i16(i + 1)) {
            D.shapeColorB[i] = D.shapeColorA[i] = peek_u8(((__t: any) => (q = ptrAdd(__t, +1), __t))(q), 0);
        }
        kc = u16(0);
    } else {
        printError(D.strLoadError3dx);
        return;
    }
    for (; kc < D.shapeCount; kc = u16(kc + 1)) {
        D.shapeOffs[kc] = kc + 0x100;
    }
    if ((seg2n = u16(loadFile(D.strPhoto3dx))) !== 0) {
        pn = MK_FP(D.photoSeg = seg2n, 0);
        n = i16(peek_i16(((__t: any) => (pn = ptrAdd(__t, +2), __t))(pn), 0));
        pn = ptrAdd(pn, ((n + 1) * 2));
        q = pn;
        for (i = i16(0); i < n; i = i16(i + 1)) {
            D.photoColor[i] = peek_u8(((__t: any) => (q = ptrAdd(__t, +1), __t))(q), 0);
        }
    } else {
        printError(D.strLoadErrorPhoto);
        return;
    }
    if ((D.missionTargets[0].photo & 0xff) || (D.missionTargets[1].photo & 0xff)) {
        if ((D.missionTargets[0].photo & 0xff) !== 0) {
            D.shapeColorA[kc] = D.photoColor[D.missionTargets[0].photo & 0xff];
            D.shapeOffs[kc] = (D.missionTargets[0].photo & 0xff) + 0x200;
            kc = u16(kc + 1);
        }
        if ((D.missionTargets[1].photo & 0xff) !== 0) {
            D.shapeColorA[kc] = D.photoColor[D.missionTargets[1].photo & 0xff];
            D.shapeOffs[kc] = (D.missionTargets[1].photo & 0xff) + 0x200;
        }
    }
    if (comm.gameData.theater === 6) {
        D.shapeOffs[0x59] = 0x20d;
        D.shapeColorA[0x59] = D.photoColor[0xd];
        D.shapeOffs[5] = 0x20a;
        D.shapeColorA[5] = D.photoColor[0xa];
    }
}

export function loadRegionTerrain(name_: any = 0): void {
    let objd: number = 0;
    let tilea: number = 0;
    let byteOff: number = 0;
    let cat: number = 0;
    const shape__ = new Int16Array(1);
    strcpyFromDot(name_, D.strExt3dt);
    D.fileHandle = fopen(name_, D.strRb1);
    fread(ADDR.sign3dt, 2, 1, D.fileHandle);
    fread(D.sizes3dt, 2, 5, D.fileHandle);
    for (cat = i16(0); cat < 5; cat = i16(cat + 1)) {
        fread(ptrAdd(D.tileEntryCount, (cat) * 64), 2, D.sizes3dt[cat], D.fileHandle);
    }
    cat = i16(byteOff = i16(0));
    for (; cat < 5; cat = i16(cat + 1)) {
        for (tilea = i16(0); D.sizes3dt[cat] > u16(tilea); tilea = i16(tilea + 1)) {
            D.tileEntries[(cat) * 32 + tilea] = ptrAdd(D.tileData, byteOff);
            for (objd = i16(0); D.tileEntryCount[(cat) * 32 + tilea] > u16(objd); objd = i16(objd + 1)) {
                fread(addrOf(at(TileEntry, ptrAdd(D.tileData, byteOff)), 'x'), 2, 1, D.fileHandle);
                fread(addrOf(at(TileEntry, ptrAdd(D.tileData, byteOff)), 'y'), 2, 1, D.fileHandle);
                fread(addrOf(at(TileEntry, ptrAdd(D.tileData, byteOff)), 'z'), 2, 1, D.fileHandle);
                fread(shape__, 2, 1, D.fileHandle);
                at(TileEntry, ptrAdd(D.tileData, byteOff)).shape = u8(shape__[0]);
                byteOff = i16(byteOff + (7));
            }
        }
    }
    fclose(D.fileHandle);
}

export function load3DAll(): void {
    strcpyFromDot(D.regnStr, D.strExt3dg);
    D.fileHandle = fopen(D.regnStr, D.strRb2);
    fread(ADDR.sign3dg, 2, 1, D.fileHandle);
    fread(D.grid3dg1, 1, 0x10, D.fileHandle);
    fread(D.grid3dg1, 1, 0x100, D.fileHandle);
    fread(D.grid3dg2, 1, 0x200, D.fileHandle);
    fread(D.grid3dg3, 1, 0x200, D.fileHandle);
    fread(D.grid3dg4, 1, 0x200, D.fileHandle);
    fclose(D.fileHandle);
    memcpy(D.topLodGrid, ptrAdd(D.theaterGrids, comm.gameData.theater * 0x40), 0x40);
}

export function printError(msg: any = 0): void {
    drawStringActivePage(msg, 0, 0x60, 0xf);
    getch();
}

export function strcpyFromDot(dst: any = 0, src: any = 0): void {
    while ((peek_i8(dst, 0)) !== 46) {
        if ((peek_i8(dst, 0)) === 0) {
            break;
        }
        dst = ptrAdd(dst, +1);
    }
    strcpy(dst, src);
}

export function findNearestTileObject(worldX: number = 0, worldY: number = 0): any {
    let o: number = 0;
    let n: number = 0;
    let m: number = 0;
    let k: number = 0;
    let j: number = 0;
    let i: number = 0;
    let h: number = 0;
    let g: number = 0;
    let f: number = 0;
    let sb: number = 0;
    let e: number = 0;
    let t: number = 0;
    let c: number = 0;
    let r: number = 0;
    let b: number = 0;
    let q: number = 0;
    let a: number = 0;
    let p: number = 0;
    D.nearestTile.dist = 0x7fff;
    for (c = i16(1); c <= 2; c = i16(c + 1)) {
        for (e = i16(0); e < 9; e = i16(e + 1)) {
            m = i32(scaleCoordToLod(c, worldX));
            i = i16((u32(m)) >>> 0xc);
            r = i16((i16(m)) & 0xfff);
            m = i32(scaleCoordToLod(c, worldY));
            a = i16(D.neighborGridX[e]);
            b = i16(D.neighborGridY[e]);
            o = i16((D.neighborLut[a] - r) + 0x800);
            p = i16((D.neighborLut[b] - ((i16(m)) & 0xfff)) + 0x800);
            k = i16((i16((u32(m)) >>> 0xc)) + b);
            i = i16(i + a);
            if ((n = i16(process3dg(c, i, k))) === (-1)) {
                continue;
            }
            D.curTileEntry = D.tileEntries[(c) * 32 + n];
            for (f = i16(0); D.tileEntryCount[(c) * 32 + n] > u16(f); D.curTileEntry = ptrAdd(D.curTileEntry, +7), f = i16(f + 1)) {
                if (D.shapeTargetCategory[at(TileEntry, D.curTileEntry).shape & 0x7f] === 0) {
                    continue;
                }
                h = i16(at(TileEntry, D.curTileEntry).x + o);
                j = i16(at(TileEntry, D.curTileEntry).y + p);
                q = i16(abs(j) + abs(h));
                if (c === 1) {
                    q = i16(q >> 2);
                } else {
                    h = i16(h << 2);
                    j = i16(j << 2);
                }
                sb = i16(0);
                g = i16(at(TileEntry, D.curTileEntry).shape);
                if ((at(TileEntry, D.curTileEntry).shape & 0x80) && (lookupTileEntry(c, f, i, k) !== 0)) {
                    g = i16(D.dynTileEntries[D.tileEntryIdx].value);
                    if (D.shapeColorB[at(TileEntry, D.curTileEntry).shape & 0x7f] === 0) {
                        sb = i16(1);
                    }
                }
                if (q < D.nearestTile.dist) {
                    if (((D.shapeColorB[at(TileEntry, D.curTileEntry).shape & 0x7f] !== 0) || (D.word_3d76 !== 0)) || sb) {
                        D.nearestTile.lod = u8(c);
                        D.nearestTile.subIndex = u8(f);
                        D.nearestTile.tileX = u8(i);
                        D.nearestTile.tileY = u8(k);
                        D.nearestTile.entry = D.curTileEntry;
                        D.nearestTile.id = g;
                        D.nearestTile.dist = q;
                        D.nearestTile.x = worldX + (h);
                        D.nearestTile.y = worldY + (j);
                    }
                }
            }
        }
    }
    if (D.nearestTile.dist !== 0x7fff) {
        return ADDR.nearestTile; // its near address, as the C returns &nearestTile (a struct here would be stored as 0)
    }
    return 0;
}

export function addTileEntry(rec: any = 0, value: number = 0): void {
    value = u8(value);
    at(TileObject, rec).flag = value;
    if (lookupTileEntry(at(TileObject, rec).lod, at(TileObject, rec).subIndex, at(TileObject, rec).tileX, at(TileObject, rec).tileY) !== 0) {
        if ((value === D.destroyedShape1) || (value === D.destroyedShape2)) {
            D.dynTileEntries[D.tileEntryIdx].value = value;
        } else {
            at(TileEntry, at(TileObject, rec).entry).shape = value;
        }
    } else {
        memcpy(D.dynTileEntries[D.dynTileCount++], addrOf(at(TileObject, rec), 'lod'), 5);
    }
    at(TileEntry, at(TileObject, rec).entry).shape = at(TileEntry, at(TileObject, rec).entry).shape | 0x80;
}

export function lookupTileEntry(lod: number = 0, subIndex: number = 0, tileX: number = 0, tileY: number = 0): number {
    lod = u8(lod);
    subIndex = u8(subIndex);
    tileX = u8(tileX);
    tileY = u8(tileY);
    for (D.tileEntryIdx = D.dynTileCount - 1; D.tileEntryIdx >= 0; --D.tileEntryIdx) {
        if ((((D.dynTileEntries[D.tileEntryIdx].lod === lod) && (D.dynTileEntries[D.tileEntryIdx].subIndex === subIndex)) && (D.dynTileEntries[D.tileEntryIdx].tileX === tileX)) && (D.dynTileEntries[D.tileEntryIdx].tileY === tileY)) {
            return u8(D.dynTileEntries[D.tileEntryIdx].value);
        }
    }
    return u8(0);
}
