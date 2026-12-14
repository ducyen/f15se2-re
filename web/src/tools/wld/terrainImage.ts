/**
 * Renders a theater's ground as the tactical map draws it (eg3dmap.c
 * drawMapTiles + drawMapTileObject), but for the whole 0x8000-unit map at
 * once, into an indexed bitmap:
 *   - LOD passes in g_mapTileLodTable order (3, 4, 2, 3, 4 walked from the end),
 *     the first LOD 3/4 passes drawing unsorted shapes and the last ones the
 *     shapes with the 0x40 flag (roads, towns on top);
 *   - only objects lying on the ground (z == 0);
 *   - faces whose plane points up, filled in display-list order, colour 0xff skipped.
 */
import type { GridFile, ShapeFile, TileFile } from '../../data/formats';
import { decodeShape, orderRuns, selectLod, type MeshBody, type Prim, type Shape, type ShapeBody, type ShapeNode } from '../../model/shape';
import { isRiverLineBody, RIVER_COLOR_F15 } from '../../render/rivers';
import { isRoadBody } from '../../render/roads';
import { LOD_GRID_DIM, LOD_SCALE, TerrainGrid, TILE_SIZE } from '../../world/terrain';

const MAP_TILE_LOD_TABLE = [3, 4, 2, 3, 4];
const NEVER_FAR = [0x7fff, 0x7fff, 0x7fff, 0x7fff, 0x7fff, 0x7fff, 0x7fff, 0x7fff];

export interface TerrainSources {
    shapes: ShapeFile;
    grid: GridFile;
    tiles: TileFile;
    theater: number;
}

/** Indexed image: `size` x `size` pixels covering map units [0, 0x8000). Index 0xff = nothing drawn. */
export interface IndexedImage {
    size: number;
    pixels: Uint8Array;
}

export function renderTerrain(src: TerrainSources, size: number, background = 0xff): IndexedImage {
    const pixels = new Uint8Array(size * size).fill(background);
    const r = new Raster(pixels, size);
    const terrain = new TerrainGrid(src.grid, src.tiles, src.theater);
    const cache = new Map<number, Shape | null>();
    const shapeOf = (i: number) => {
        if (!cache.has(i)) {
            let s: Shape | null = null;
            try {
                s = i < src.shapes.offsets.length ? decodeShape(src.shapes, i) : null;
            } catch {
                s = null;
            }
            cache.set(i, s);
        }
        return cache.get(i)!;
    };
    // map units per fine world unit is 1/32; the image has size/0x8000 pixels per map unit
    const pxPerFine = size / 0x8000 / 32;

    for (let pass = 4; pass >= 0; pass--) {
        const lod = MAP_TILE_LOD_TABLE[pass];
        const sortedPass = pass <= 1;
        const scale = LOD_SCALE[lod] * pxPerFine; // pixels per LOD unit
        const dim = lod === 4 ? 4 : LOD_GRID_DIM[lod]; // g_tileGridDim = 4 << (8 - lod*2)
        for (let row = 0; row < dim; row++) {
            for (let col = 0; col < dim; col++) {
                const cell = terrain.cell(lod, col, row);
                if (cell < 0) continue;
                const objs = src.tiles[lod]?.[cell];
                if (!objs) continue;
                const cx = (col * TILE_SIZE + TILE_SIZE / 2) * scale;
                const cy = (row * TILE_SIZE + TILE_SIZE / 2) * scale;
                for (const e of objs) {
                    if (e.z !== 0) continue;
                    const shape = shapeOf(e.shape);
                    if (!shape) continue;
                    const body = selectLod(shape.root, 0, NEVER_FAR);
                    if (lod >= 3 && body.sortFlag !== sortedPass) continue;
                    // north-up world -> image rows grow south
                    const ox = cx + e.x * scale;
                    const oy = size - (cy + e.y * scale);
                    if (body.kind === 'point') r.dot(ox, oy, body.color);
                    else if (body.kind === 'mesh') drawMesh(r, body, ox, oy, scale);
                }
            }
        }
    }
    return { size, pixels };
}

function drawMesh(r: Raster, body: MeshBody, ox: number, oy: number, scale: number) {
    let mask = 0;
    body.planes.forEach((p, i) => {
        if (p.nz >= 0) mask |= 1 << i;
    });
    const vx = body.vertices.map(v => ox + v.x * scale);
    const vy = body.vertices.map(v => oy - v.y * scale);
    const draw = (p: Prim) => {
        if (p.type === 'face') {
            if (!(mask & (1 << p.planeBit))) return;
            if (p.color === 0xff) return;
            const segs: number[] = [];
            for (const ei of p.edges) {
                const ed = body.edges[ei];
                if (ed) segs.push(vx[ed.a], vy[ed.a], vx[ed.b], vy[ed.b]);
            }
            if (segs.length >= 8) r.fillSpans(segs, p.color);
            else if (segs.length === 4) r.line(segs[0], segs[1], segs[2], segs[3], p.color);
        } else {
            if (p.mask && !(p.mask & mask)) return;
            const ed = body.edges[p.edge];
            if (ed) r.line(vx[ed.a], vy[ed.a], vx[ed.b], vy[ed.b], p.color);
        }
    };
    if (Array.isArray(body.prims)) body.prims.forEach(draw);
    else for (const ai of orderRuns(body.prims.tree, body.planes.length, mask)) body.prims.runs[ai]?.forEach(draw);
}

class Raster {
    constructor(
        readonly px: Uint8Array,
        readonly size: number
    ) {}

    dot(x: number, y: number, c: number) {
        const ix = Math.floor(x), iy = Math.floor(y);
        if (ix >= 0 && iy >= 0 && ix < this.size && iy < this.size) this.px[iy * this.size + ix] = c;
    }

    line(x0: number, y0: number, x1: number, y1: number, c: number) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
    }

    /** Even-odd span fill between unordered edges (x0,y0,x1,y1 quadruples), sampled at pixel centres. */
    fillSpans(segs: number[], c: number) {
        let minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < segs.length; i += 4) {
            minY = Math.min(minY, segs[i + 1], segs[i + 3]);
            maxY = Math.max(maxY, segs[i + 1], segs[i + 3]);
        }
        const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(this.size - 1, Math.ceil(maxY));
        const xs: number[] = [];
        let drew = false;
        for (let y = y0; y <= y1; y++) {
            const sy = y + 0.5;
            xs.length = 0;
            for (let i = 0; i < segs.length; i += 4) {
                const ay = segs[i + 1], by = segs[i + 3];
                if (ay === by || sy < Math.min(ay, by) || sy >= Math.max(ay, by)) continue;
                const ax = segs[i], bx = segs[i + 2];
                xs.push(ax + ((sy - ay) * (bx - ax)) / (by - ay));
            }
            xs.sort((a, b) => a - b);
            for (let k = 0; k + 1 < xs.length; k += 2) {
                const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(this.size, Math.round(xs[k + 1]));
                if (xb > xa) {
                    this.px.fill(c, y * this.size + xa, y * this.size + xb);
                    drew = true;
                }
            }
        }
        // sub-pixel faces still leave a mark, as the original's span filler does
        if (!drew) this.line(segs[0], segs[1], segs[2], segs[3], c);
    }
}

/** Line segments in map units (x east, y south from the map's top-left), four numbers each, by the grid that draws them. */
export interface TerrainLines {
    rivers: { lod: number; segs: number[] }[];
    roads: { lod: number; segs: number[] }[];
}

/**
 * The rivers and roads of a theater as lines (not drawn by the tactical map): the line
 * shapes on the ground of the LOD 1-3 grids, rivers in colour 9 (rivers.ts), roads the
 * 2048-unit road network pieces (roads.ts). Such shapes keep their lines in the far branch
 * (the near one is empty, the LOD 1 polygons take over), so every leaf is looked at.
 */
export function terrainLines(src: TerrainSources): TerrainLines {
    const terrain = new TerrainGrid(src.grid, src.tiles, src.theater);
    const kinds = new Map<number, { river: MeshBody | null; road: MeshBody | null }>();
    const kindOf = (i: number) => {
        let k = kinds.get(i);
        if (!k) {
            k = { river: null, road: null };
            try {
                const s = i < src.shapes.offsets.length ? decodeShape(src.shapes, i) : null;
                for (const b of s ? leaves(s.root) : []) {
                    if (b.kind !== 'mesh') continue;
                    if (!k.river && isRiverLineBody(b, RIVER_COLOR_F15)) k.river = b;
                    else if (!k.road && isRoadBody(b)) k.road = b;
                }
            } catch {
                /* not a shape */
            }
            kinds.set(i, k);
        }
        return k;
    };
    const out: TerrainLines = { rivers: [], roads: [] };
    for (const lod of [1, 2, 3]) {
        const per = LOD_SCALE[lod] / 32; // map units per LOD unit
        const rivers: number[] = [], roads: number[] = [];
        const dim = LOD_GRID_DIM[lod];
        for (let row = 0; row < dim; row++)
            for (let col = 0; col < dim; col++) {
                const cell = terrain.cell(lod, col, row);
                if (cell < 0) continue;
                for (const e of src.tiles[lod]?.[cell] ?? []) {
                    if (e.z !== 0) continue;
                    const k = kindOf(e.shape);
                    const ox = col * TILE_SIZE + TILE_SIZE / 2 + e.x, oy = row * TILE_SIZE + TILE_SIZE / 2 + e.y;
                    for (const [body, segs] of [[k.river, rivers], [k.road, roads]] as const) {
                        if (!body) continue;
                        for (const p of body.prims as Prim[]) {
                            if (p.type !== 'line') continue;
                            const ed = body.edges[p.edge];
                            const a = body.vertices[ed.a], b = body.vertices[ed.b];
                            segs.push((ox + a.x) * per, 0x8000 - (oy + a.y) * per, (ox + b.x) * per, 0x8000 - (oy + b.y) * per);
                        }
                    }
                }
            }
        if (rivers.length) out.rivers.push({ lod, segs: rivers });
        if (roads.length) out.roads.push({ lod, segs: roads });
    }
    return out;
}

const leaves = (n: ShapeNode): ShapeBody[] => (n.kind === 'lod' ? [...leaves(n.near), ...leaves(n.far)] : [n]);
