/**
 * Hierarchical tile world (eg3dgrid.c, eg3dproj.c).
 *
 * The theater is 0x100000 world units on a side. LOD level L uses its own unit
 * scale (LOD_SCALE[L] world units per LOD unit); a tile is 0x1000 LOD units wide,
 * so LOD 1 tiles are 4096 world units, LOD 4 tiles 262144. Each LOD has a grid of
 * tile types and each tile type is a list of shapes placed relative to its centre.
 */
import type { GridFile, TileFile } from '../data/formats';
import { THEATER_GRIDS } from '../data/tables.generated';

export const LOD_SCALE = [0.5, 1, 4, 16, 64];
export const LOD_GRID_DIM = [0x400, 0x100, 0x40, 0x10, 8];
export const TILE_SIZE = 0x1000;

/** Offsets for the 3x3 neighbour sampling (g_neighborSampling). */
export const NEIGHBOR_X = [-1, 1, 1, -1, 0, 1, 0, -1, 0];
export const NEIGHBOR_Y = [1, 1, -1, -1, 1, 0, -1, 0, 0];

/** eg3dproj.c scaleCoordToLod. */
export function scaleCoordToLod(level: number, coord: number): number {
    switch (level) {
        case 4:
            return Math.floor((coord + 0x20) / 64);
        case 3:
            return Math.floor((coord + 8) / 16);
        case 2:
            return Math.floor((coord + 2) / 4);
        case 1:
            return coord;
        default:
            return coord * 2;
    }
}

export class TerrainGrid {
    readonly topGrid: Uint8Array;

    constructor(readonly grid: GridFile, readonly tiles: TileFile, theater: number) {
        const t = theater & 7;
        this.topGrid = THEATER_GRIDS.slice(t * 64, t * 64 + 64);
    }

    /** Tile type at (col,row) of LOD `lod`, or -1 for an empty cell (process3dg). */
    cell(lod: number, col: number, row: number): number {
        if (lod === 4) {
            col += 2;
            row += 2;
        }
        if (col < 0 || row < 0 || col >= LOD_GRID_DIM[lod] || row >= LOD_GRID_DIM[lod]) return 0;
        const sub = (col & 3) + ((row & 3) << 2);
        switch (lod) {
            case 4:
                return this.topGrid[col + (row << 3)];
            case 3:
                return this.grid.lod3[col + (row << 4)];
            case 2:
                return this.sub(this.grid.lod2, sub, this.cell(3, col >> 2, row >> 2));
            case 1:
                return this.sub(this.grid.lod1, sub, this.cell(2, col >> 2, row >> 2));
            default:
                return this.sub(this.grid.lod0, sub, this.cell(1, col >> 2, row >> 2));
        }
    }

    private sub(table: Int8Array, sub: number, parent: number): number {
        if (parent < 0) return -1;
        const v = table[sub + (parent << 4)];
        return v === undefined ? -1 : v;
    }
}
