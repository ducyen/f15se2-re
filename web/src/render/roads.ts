/**
 * Wide roads (not in the original): the road networks of the tile terrain are
 * lines only, one pixel wide at any distance. This turns each road segment into
 * a flat strip with an octagon on each end, so junctions, bends and tile seams
 * join up by overlapping (one flat colour, so overlaps do not show). The
 * original lines are kept on top, so a road far away still shows as one pixel.
 *
 * A road shape: a mesh of lines only, every vertex on the ground, reaching the
 * tile edge (±2048), at least 4 segments, placed in the LOD 2 or 3 grid. Every
 * theatre of both games has one or two (F-15 colour 8, F-117A colour EEh).
 */
import type { TileFile } from '../data/formats';
import type { Edge, MeshBody, Prim, Vertex } from '../model/shape';

/** Road width in world units: about 8 m (F-15: 1 unit per foot, its aircraft are life-size). */
export const ROAD_WIDTH = 26;
/**
 * F-117A: 8 m at the scale of its objects. Its aircraft models (STFLT.3DX) are about 3.8
 * units per foot (F-117A 160 x 258 for 43 x 66 ft) and drawn at half size, so about 1.9
 * world units per foot: 26 ft is about 50.
 */
export const ROAD_WIDTH_F117 = 50;
export const ROAD_EDGE = 2048;
/**
 * Strip pieces at most this long (world units). Both renderers put polygon corners on
 * whole pixels; on one strip 32K long the far corners at the horizon would move its
 * edges by tens of feet from frame to frame, so the whole strip widened and narrowed.
 */
export const ROAD_PIECE = 512;

export interface Seg<V = Vertex> {
    a: V;
    b: V;
}

/** Shape indices a theatre's tile file places in its LOD 2 and 3 grids. */
export function coarseGridShapes(tiles: TileFile): Set<number> {
    const out = new Set<number>();
    for (const lod of [2, 3]) for (const tile of tiles[lod] ?? []) for (const o of tile) out.add(o.shape & 0x7f);
    return out;
}

export function isRoadSegs<V>(segs: Seg<V>[], ground: (v: V) => boolean, horizontal: (v: V) => number): boolean {
    if (segs.length < 4) return false;
    if (!segs.every(s => ground(s.a) && ground(s.b))) return false;
    return Math.max(...segs.flatMap(s => [horizontal(s.a), horizontal(s.b)])) === ROAD_EDGE;
}

/**
 * The strip polygons for segments in the plane (x, y): quads of half width h and
 * at most `piece` long along each segment, and an octagon of radius h at every end
 * point (deduplicated).
 */
export function roadPolygons(segs: { ax: number; ay: number; bx: number; by: number }[], h: number, piece = Infinity): [number, number][][] {
    const polys: [number, number][][] = [];
    const ends = new Map<string, [number, number]>();
    for (const s of segs) {
        const dx = s.bx - s.ax, dy = s.by - s.ay;
        const len = Math.hypot(dx, dy);
        if (len === 0) continue;
        const nx = (-dy / len) * h, ny = (dx / len) * h;
        const n = Math.max(1, Math.ceil(len / piece));
        for (let k = 0; k < n; k++) {
            const x0 = s.ax + (dx * k) / n, y0 = s.ay + (dy * k) / n;
            const x1 = s.ax + (dx * (k + 1)) / n, y1 = s.ay + (dy * (k + 1)) / n;
            polys.push([
                [x0 + nx, y0 + ny],
                [x1 + nx, y1 + ny],
                [x1 - nx, y1 - ny],
                [x0 - nx, y0 - ny]
            ]);
        }
        ends.set(`${s.ax},${s.ay}`, [s.ax, s.ay]);
        ends.set(`${s.bx},${s.by}`, [s.bx, s.by]);
    }
    const r = h / Math.cos(Math.PI / 8); // octagon circumscribing the circle of radius h
    for (const [x, y] of ends.values()) {
        const oct: [number, number][] = [];
        for (let k = 0; k < 8; k++) {
            const a = (k + 0.5) * (Math.PI / 4);
            oct.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
        }
        polys.push(oct);
    }
    return polys;
}

/** F-15 .3D3: is this body a road network? */
export function isRoadBody(body: MeshBody): boolean {
    if (!Array.isArray(body.prims) || body.prims.length === 0) return false;
    if (!body.prims.every(p => p.type === 'line')) return false;
    const segs: Seg[] = [];
    for (const p of body.prims) {
        const e = body.edges[(p as Prim & { type: 'line' }).edge];
        if (!e || !body.vertices[e.a] || !body.vertices[e.b]) return false;
        segs.push({ a: body.vertices[e.a], b: body.vertices[e.b] });
    }
    return isRoadSegs(segs, v => v.z === 0, v => Math.max(Math.abs(v.x), Math.abs(v.y)));
}

/** F-15 .3D3: the road body with strips of half width `h` (model units) under its lines. */
export function widenRoadBody(body: MeshBody, h: number, piece = Infinity): MeshBody {
    const lines = body.prims as Prim[];
    const segs = lines.map(p => {
        const e = body.edges[(p as Prim & { type: 'line' }).edge];
        const a = body.vertices[e.a], b = body.vertices[e.b];
        return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    });
    const color = lines[0].color;
    const vertices: Vertex[] = body.vertices.slice();
    const edges: Edge[] = body.edges.slice();
    const faces: Prim[] = [];
    for (const poly of roadPolygons(segs, h, piece)) {
        const first = vertices.length;
        for (const [x, y] of poly) vertices.push({ x, y, z: 0 });
        const ids: number[] = [];
        for (let k = 0; k < poly.length; k++) {
            ids.push(edges.length);
            edges.push({ a: first + k, b: first + ((k + 1) % poly.length) });
        }
        faces.push({ type: 'face', planeBit: 0, edges: ids, color });
    }
    return { kind: 'mesh', planes: [], vertices, edges, prims: [...faces, ...lines] };
}
