/* Translated from vg3d.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { tickUntil } from './vgtimer';
import { D, ADDR, mem, at, TileEntry } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawHudWorldOverlay, rasterize3DWorld, setViewPosition, setup3DTransform, shapeModel, updateTargetLock } from './vgdraw';
import { load3DAll, loadRegionShapes, loadRegionTerrain, lookupTileEntry } from './vgload';
import { isRiverPolygon, reliefState, roadOptions, setRiverClip, setRoadContext, terrainShapeFaces } from './vg3dx';
import { Relief, type ModelFace, type ReliefPlacement, reliefOf } from '../world/relief';
import { drv_160, drv_1bf, drv_1ec, drv_1fb, drv_296, drv_29b, drv_2a0, openBlitClosePic, projectSceneObject, sub_1001_032a, transformAndCullObject } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function drawOrdnancePanel(): void {
    let y: number = 0;
    let k: number = 0;
    let n: number = 0;
    y = i16(0x6e);
    openBlitClosePic(D.strOrdnancePic, 1);
    n = i16((comm.gameData.field42 !== 0 ? 2 : 4));
    for (k = i16(0); k < n; k = i16(k + 1)) {
        let icon: number = 0;
        icon = i16(D.weapons[comm.commData.weaponType[k]].icon);
        drv_1ec(1, D.weaponIconPos[icon].x, D.weaponIconPos[icon].y, 2, 0xa9, y, 0x4d, 0xf);
        y = i16(y + 0xf);
    }
    drv_1bf(0x2f);
    drv_160(2);
    D.clipRect[0] = 0xa9;
    D.clipRect[2] = D.clipRect[3] = 0x6e;
    D.clipRect[1] = 0xf5;
    sub_1001_032a();
    drv_160(1);
    if (drv_296() !== 0) {
        if ((D.word_ba0e = drv_29b(2, 0xa9, 0x6e, 0x4d, 0x3c)) !== 0) {
            drv_2a0();
        }
    }
}

export function render3DView(camX: number = 0, camY: number = 0, camZ: number = 0, worldX: number = 0, worldY: number = 0, worldZ: number = 0, clipLeft: number = 0, clipTop: number = 0, clipWidth: number = 0, clipHeight: number = 0): void {
    camX = i16(camX);
    camY = i16(camY);
    camZ = i16(camZ);
    clipLeft = i16(clipLeft);
    clipTop = i16(clipTop);
    clipWidth = i16(clipWidth);
    clipHeight = i16(clipHeight);
    let unusedh: number = 0;
    let skyMode: number = 0;
    poke_i16(D.viewParams, (7) * 2, clipTop);
    poke_i16(D.viewParams, (8) * 2, (clipTop + clipHeight) - 1);
    poke_i16(D.viewParams, (9) * 2, clipLeft);
    poke_i16(D.viewParams, (10) * 2, (clipLeft + clipWidth) - 1);
    poke_i16(D.viewParams, (0) * 2, drv_1fb() & 0xff);
    waitFrameSync(D.frameSyncWait);
    poke_i16(D.viewParams, (2) * 2, 0x88);
    if (D.detailLevel === 3) {
        D.word_7d50 = 0x7f60;
    } else {
        D.word_7d50 = 0x8360;
    }
    D.word_9874 = D.word_c042 = D.word_c044 = D.word_c030 = 0;
    if (D.byte_11e2 < 0x14) {
        D.word_9874 = D.word_c042 = D.word_c044 = 1;
    }
    skyMode = i16(0x100);
    if ((D.cockpitView !== 0) && (D.byte_294b !== 0)) {
        skyMode = i16(0x80);
    }
    setup3DTransform(D.viewParams, camX, camY, camZ, 0, 0, i16(worldZ), 1, skyMode);
    projectObjects(camX, camY, worldX, worldY, worldZ);
    updateTargetLock();
    rasterize3DWorld();
    D.word_7d50 = 0x7d60;
    drawHudWorldOverlay();
    D.renderPageToggle = D.renderPageToggle ^ 1;
}

export function waitFrameSync(frames: number = 0): void {
    frames = i16(frames);
    let target: number = 0;
    if (frames > 0) {
        target = u8(D.timerTick + (u8(frames)));
        tickUntil(target); // while (timerTick != target);
    }
}

/** Tests: draw the world from this point instead (x, y, z >= 0). */
export const viewOverride = { x: -1, y: -1, z: -1 };
export function projectObjects(heading: number = 0, rangeGate: number = 0, worldX: number = 0, worldY: number = 0, worldZ: number = 0): void {
    if (viewOverride.x >= 0) [worldX, worldY, worldZ] = [viewOverride.x, viewOverride.y, viewOverride.z];
    heading = i16(heading);
    rangeGate = i16(rangeGate);
    let gridX: number = 0;
    let gridY: number = 0;
    let dirSector: number = 0;
    let fracX: number = 0;
    let fine: number = 0;
    let subIdx: number = 0;
    let fracY: number = 0;
    let sampleIdx: number = 0;
    let shape: number = 0;
    let tileX: number = 0;
    let tileY: number = 0;
    let scaled: number = 0;
    let cell: number = 0;
    fine = i16(0);
    if ((D.detailLevel >= 2) || (D.word_348 !== 0)) {
        fine = i16(1);
    }
    dirSector = i16((u16((-heading) + 0x1000)) >> 13);
    // not in the original: the eye under the relief's surface is inside a solid (vgview.ts)
    if (reliefState.field && i32(worldZ) < reliefState.field.height(u32(worldX), u32(worldY))) D.posVisibleFlag = D.posVisibleFlag | 0x80;
    if (roadOptions.wide) setRoadContext(0, roadCandidates());
    setRiverClip(roadOptions.rivers && fine ? riverSquares(rangeGate, dirSector, worldX, worldY, worldZ) : []);
    D.curLod = 4;
    // goto outer_test: the first pass skips the decrement
    let first = true;
    do {
        if (!first) --D.curLod;
        first = false;
        if (D.curLod < 1) {
            return;
        }
        if (D.lodObjectCount[D.curLod] === 0) {
            continue;
        }
        scaled = i32(scaleCoordToLod(D.curLod, worldX));
        tileX = i16((u32(scaled)) >>> 12);
        fracX = i16((i16(scaled)) & 0xfff);
        scaled = i32(scaleCoordToLod(D.curLod, worldY));
        tileY = i16((u32(scaled)) >>> 12);
        fracY = i16((i16(scaled)) & 0xfff);
        scaled = i32(scaleCoordToLod(D.curLod, worldZ));
        if ((u32(scaled)) < 0x7fff) {
            D.objLocalZ = ((u32(scaled)) < 2 ? 2 : u32(scaled));
            for (sampleIdx = i16(0); ; sampleIdx = i16(sampleIdx + 1)) {
                if ((D.curLod === 4) && (D.detailLevel >= 2)) {
                    if (sampleIdx === 15) {
                        break;
                    }
                    gridX = i16(D.dirGridOffsets[(dirSector) * 9 + sampleIdx]);
                    gridY = i16(D.dirGridOffsets[((dirSector + 2) & 7) * 9 + sampleIdx]);
                    D.objLocalX = (fracX - (gridX << 12)) - 0x800;
                    D.objLocalY = (fracY - (gridY << 12)) - 0x800;
                    D.objRenderMode = 7;
                    if (transformAndCullObject(-D.objLocalX, -D.objLocalY, -D.objLocalZ) !== 0) {
                        continue;
                    }
                } else {
                    if (sampleIdx === 9) {
                        break;
                    }
                    if (((D.curLod !== 4) && (D.detailLevel < 2)) && (sampleIdx < 4)) {
                        continue;
                    }
                    if (rangeGate < (0xd555)) {
                        gridX = i16(D.neighborGridX[sampleIdx]);
                        gridY = i16(D.neighborGridY[sampleIdx]);
                    } else {
                        gridX = i16(D.dirGridOffsets[(dirSector) * 9 + sampleIdx]);
                        gridY = i16(D.dirGridOffsets[((dirSector + 2) & 7) * 9 + sampleIdx]);
                    }
                    D.objLocalX = (fracX - (gridX << 12)) - 0x800;
                    D.objLocalY = (fracY - (gridY << 12)) - 0x800;
                }
                setViewPosition(D.objLocalX, D.objLocalY, D.objLocalZ);
                cell = i16(process3dg(D.curLod, tileX + gridX, tileY + gridY));
                if (cell === (-1)) {
                    continue;
                }
                if ((sampleIdx >= 4) || fine) {
                    D.objColorBase = (D.detailLevel === 2 ? 0 : (u8(D.curLod)) << 8);
                    D.curTileEntry = D.tileEntries[(D.curLod) * 32 + cell];
                    for (subIdx = i16(0); u16(subIdx) < D.tileEntryCount[(D.curLod) * 32 + cell]; subIdx = i16(subIdx + 1)) {
                        D.word_c042 = D.word_c044 = D.word_9874;
                        if (at(TileEntry, D.curTileEntry).shape & 0x80) {
                            shape = i16(lookupTileEntry(D.curLod, subIdx, tileX + gridX, tileY + gridY));
                            if (shape === 0) {
                                shape = i16(at(TileEntry, D.curTileEntry).shape & 0x7f);
                            } else if (((shape ^ at(TileEntry, D.curTileEntry).shape) & 0x7f) === 0) {
                                D.word_c042 = D.word_c044 = 0;
                                shape = i16(shape | 0x8000);
                            }
                        } else {
                            shape = i16(at(TileEntry, D.curTileEntry).shape);
                        }
                        setRoadContext(D.curLod); // not in the original: wide roads
                        // not in the original: a mountain drawn as relief (world/relief.ts)
                        reliefState.cur = reliefState.field && D.curLod >= 2 && !(shape & 0x8000) ? reliefState.field.solidAt(D.curLod, ((tileX + gridX) << 12) + 0x800 + at(TileEntry, D.curTileEntry).x, ((tileY + gridY) << 12) + 0x800 + at(TileEntry, D.curTileEntry).y) : null;
                        projectSceneObject(shapeModel(shape | 0x100), 0, 0, 0, at(TileEntry, D.curTileEntry).x, at(TileEntry, D.curTileEntry).y, at(TileEntry, D.curTileEntry).z);
                        setRoadContext(0);
                        reliefState.cur = null;
                        D.curTileEntry = ptrAdd(D.curTileEntry, +7);
                        ++D.objColorBase;
                    }
                } else if (D.curLod === 4) {
                    D.curTileEntry = D.tileEntries[(D.curLod) * 32 + cell];
                    D.objColorBase = 0x400;
                    projectSceneObject(at(TileEntry, D.curTileEntry).shape | 0x100, 0, 0, 0, at(TileEntry, D.curTileEntry).x, at(TileEntry, D.curTileEntry).y, at(TileEntry, D.curTileEntry).z);
                }
            }
        }
    } while (1);
}

/**
 * Not in the original: the LOD 1 tiles of this frame that hold a river polygon, as squares
 * (LOD 1 units) in drawShape's frame, as projectObjects' LOD 1 pass places them (vg3dx.ts).
 */
function riverSquares(rangeGate: number, dirSector: number, worldX: number, worldY: number, worldZ: number): number[][] {
    const out: number[][] = [];
    if (D.lodObjectCount[1] === 0 || u32(scaleCoordToLod(1, worldZ)) >= 0x7fff) return out;
    const sx = i32(scaleCoordToLod(1, worldX)), sy = i32(scaleCoordToLod(1, worldY));
    const tileX = i16(u32(sx) >>> 12), fracX = i16(i16(sx) & 0xfff), tileY = i16(u32(sy) >>> 12), fracY = i16(i16(sy) & 0xfff);
    for (let k = 0; k < 9; k++) {
        const near = i16(rangeGate) < 0xd555; // as projectObjects compares it
        const gx = i16(near ? D.neighborGridX[k] : D.dirGridOffsets[dirSector * 9 + k]);
        const gy = i16(near ? D.neighborGridY[k] : D.dirGridOffsets[((dirSector + 2) & 7) * 9 + k]);
        const cell = i16(process3dg(1, tileX + gx, tileY + gy));
        if (cell === -1) continue;
        let e = D.tileEntries[32 + cell], river = false;
        for (let n = 0; n < D.tileEntryCount[32 + cell]; n++, e = ptrAdd(e, 7)) if (isRiverPolygon(at(TileEntry, e).shape)) river = true;
        if (!river) continue;
        // the eye from the tile's centre; the centre is at (-lx, -ly), drawn at x = -lx, z = ly
        const lx = fracX - (gx << 12) - 0x800, ly = fracY - (gy << 12) - 0x800;
        out.push([-lx - 0x800, -lx + 0x800, ly - 0x800, ly + 0x800]);
    }
    return out;
}

/** Not in the original: the shapes the LOD 2 and 3 grids place (render/roads.ts). */
function roadCandidates(): Set<number> {
    const out = new Set<number>();
    for (const lod of [2, 3]) {
        for (let cell = 0; cell < 32; cell++) {
            let e = D.tileEntries[lod * 32 + cell];
            for (let k = 0; k < D.tileEntryCount[lod * 32 + cell]; k++, e = ptrAdd(e, 7)) out.add(at(TileEntry, e).shape & 0x7f);
        }
    }
    return out;
}

export function scaleCoordToLod(level: number = 0, coord: number = 0): number {
    level = i16(level);
    switch (level) {
    case 4:
        return (coord + 0x20) >>> 6;
    case 3:
        return (coord + 8) >>> 4;
    case 2:
        return (coord + 2) >>> 2;
    case 1:
        return coord;
    case 0:
        return (coord << 1) >>> 0;
    }
    return 0;
}

export function process3dg(lod: number = 0, col: number = 0, row: number = 0): number {
    lod = i16(lod);
    col = i16(col);
    row = i16(row);
    if (lod === 4) {
        col = i16(col + 2);
        row = i16(row + 2);
    }
    if ((((col < 0) || (row < 0)) || (col >= D.lodGridDim[lod])) || (row >= D.lodGridDim[lod])) {
        return i16(0);
    }
    switch (lod) {
    case 4:
        return i16(D.topLodGrid[col + (row << 3)]);
    case 3:
        return i16(D.grid3dg1[col + (row << 4)]);
    case 2:
        return i16(D.grid3dg2[((col & 3) + ((row & 3) << 2)) + (process3dg(3, col >> 2, row >> 2) << 4)]);
    case 1:
        return i16(D.grid3dg3[((col & 3) + ((row & 3) << 2)) + (process3dg(2, col >> 2, row >> 2) << 4)]);
    case 0:
        return i16(D.grid3dg4[((col & 3) + ((row & 3) << 2)) + (process3dg(1, col >> 2, row >> 2) << 4)]);
    }
    return 0;
}

export function loadRegion3D(): void {
    load3DAll();
    loadRegionShapes(D.regnStr);
    loadRegionTerrain(D.regnStr);
    D.word_0ca8 = 0;
    reliefState.field = reliefState.enabled ? buildRelief() : null; // not in the original
}

/** Not in the original: the relief shapes the LOD 2, 3 and 4 grids place (world/relief.ts). */
const LOD_K = [0.5, 1, 4, 16, 64];
function buildRelief(): Relief {
    const facesOf = new Map<number, ModelFace[] | null>();
    const placements: ReliefPlacement[] = [];
    for (const lod of [2, 3, 4]) {
        const lo = lod === 4 ? -2 : 0, hi = D.lodGridDim[lod] + lo;
        for (let ty = lo; ty < hi; ty++)
            for (let tx = lo; tx < hi; tx++) {
                const cell = i16(process3dg(lod, tx, ty));
                if (cell < 0) continue;
                let e = D.tileEntries[lod * 32 + cell];
                for (let n = 0; n < D.tileEntryCount[lod * 32 + cell]; n++, e = ptrAdd(e, 7)) {
                    const t = at(TileEntry, e);
                    if (t.shape & 0x80) continue; // its shape changes (lookupTileEntry)
                    const model = D.shapeOffs[t.shape & 0x7f];
                    if (model >> 8 !== 1) continue;
                    if (!facesOf.has(model)) {
                        const f = terrainShapeFaces(model & 0xff);
                        facesOf.set(model, f ? reliefOf(f.faces, f.vertices, 4) : null);
                    }
                    const faces = facesOf.get(model);
                    if (faces) placements.push({ lod, k: LOD_K[lod], x: (tx << 12) + 0x800 + t.x, y: (ty << 12) + 0x800 + t.y, z: t.z, faces });
                }
            }
    }
    return new Relief(placements);
}
