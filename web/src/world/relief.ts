/**
 * Relief: the mountains and hills of the terrain grids as one height field (not in the original).
 *
 * The original draws mountains as few-faced solids on the LOD 2, 3 and 4 grids and tests a
 * crash with "the eye is inside the nearest LOD 4 solid". Here every such solid whose faces
 * all look up (no walls: buildings stay solids) becomes part of a height field: the base
 * height at (x, y) is the top of the highest solid there, and fractal noise, scaled by that
 * height, makes it rough. Each solid is sampled on its own coarse ring mesh: the outline of
 * the original footprint (its base edges, cut into spokes) shrunk toward the peak in 8 rings
 * for the big mountains (LOD 4), 4 for the middle ones (LOD 3), 2 for hills (LOD 2), so the
 * foot is the original base and the original ridges stay spokes; between two rings and two
 * spokes the surface is two triangles. The renderer draws those triangles and the crash
 * tests ask height(), the highest solid surface at a point, so what is seen is what is hit.
 *
 * Units: world units (about 1 ft), x east, y as the renderer's view.y, z up; heights below
 * 8192 are the same as the game's compressed altitude.
 */
import type { MeshBody, Shape, ShapeBody, ShapeNode, Vertex } from '../model/shape';
import { LOD_GRID_DIM, LOD_SCALE, type TerrainGrid } from './terrain';

/** Rings of a solid's mesh, by its LOD grid (big, middle, small); about twice as many spokes. */
const RINGS = [0, 0, 2, 4, 8];
/** Noise amplitude as a fraction of the base height. */
const ROUGHNESS = 0.22;
/** Domain warp of a solid (fraction of its smaller side): the slopes wander (the foot stays). */
const WARP = 0.06;
/** Bucket size of the spatial index. */
const BUCKET = 16384;

export interface ReliefFace {
    /** Projected polygon (world x, y). */
    xs: number[];
    ys: number[];
    /** Plane z = a x + b y + c. */
    a: number;
    b: number;
    c: number;
    /** Unit normal, pointing up. */
    n: [number, number, number];
    color: number;
}

export interface ReliefSolid {
    id: number;
    lod: number;
    /** World position of the shape origin, and the grid's scale (world units per grid unit). */
    x: number;
    y: number;
    z: number;
    k: number;
    /** Bounding box (world). */
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    top: number;
    faces: ReliefFace[];
    /** Convex hull of the footprint (counter-clockwise). */
    hx: number[];
    hy: number[];
    /** Every vertex on or under every face plane: the top is the lowest plane. */
    convex: boolean;
    /**
     * The two colours split by the faces' direction (the original's fixed light): a normal
     * whose horizontal part along axis is sB gets colB, sA colA, the nearer one between them.
     */
    colA: number;
    colB: number;
    /** More than two colours: each triangle takes the colour of the nearest face direction. */
    manyColors: boolean;
    axis: [number, number];
    sA: number;
    sB: number;
    /** Warp amplitude and wavelength (world units). */
    warp: number;
    warpWl: number;
    /**
     * The surface mesh: n rings of S spokes around the centre (cx, cy); vertex 0 is the
     * centre, vertex 1 + (i - 1) S + a is ring i (n = the footprint outline) on spoke a, whose
     * outline point is (bx[a], by[a]). World positions and heights per vertex; tri holds
     * the triangles as vertex triples, cell by cell (sector a, ring band i).
     */
    n: number;
    S: number;
    cx: number;
    cy: number;
    bx: Float32Array;
    by: Float32Array;
    mx: Float32Array;
    my: Float32Array;
    H: Float32Array;
    tri: Uint16Array;
}

const leaves = (n: ShapeNode): ShapeBody[] => (n.kind === 'lod' ? [...leaves(n.near), ...leaves(n.far)] : [n]);

/** The first (nearest-detail) mesh leaf of a shape. */
function detailBody(shape: Shape): (ShapeBody & MeshBody) | null {
    for (const b of leaves(shape.root)) if (b.kind === 'mesh') return b;
    return null;
}

/** A face of a shape in its model units: x east, y north, z up. */
export interface ModelFace {
    pts: { x: number; y: number; z: number }[];
    color: number;
}

/** A shape placed on a terrain grid (that grid's units: k world units each). */
export interface ReliefPlacement {
    lod: number;
    k: number;
    /** Position in the grid's units (the layer coordinate: tile * 1000h + 800h + offset). */
    x: number;
    y: number;
    z: number;
    faces: ModelFace[];
}

/** The upward faces of a body if it is relief (a sorted solid without walls), else null. */
const reliefCache = new WeakMap<ShapeBody, ModelFace[] | null>();
export function reliefFaces(body: ShapeBody): ModelFace[] | null {
    let v = reliefCache.get(body);
    if (v !== undefined) return v;
    v = null;
    if (body.kind === 'mesh' && body.sortFlag && body.planes.length >= 3 && Array.isArray(body.prims)) {
        const faces: ModelFace[] = [];
        for (const p of body.prims) {
            if (p.type !== 'face') continue;
            // the face's vertices in edge order
            const pts: Vertex[] = [];
            for (const e of p.edges) {
                const ed = body.edges[e];
                if (!ed) continue;
                for (const vi of [ed.a, ed.b]) {
                    const vtx = body.vertices[vi];
                    if (!pts.includes(vtx)) pts.push(vtx);
                }
            }
            faces.push({ pts, color: p.color });
        }
        v = reliefOf(faces, body.vertices);
    }
    reliefCache.set(body, v);
    return v;
}

/**
 * The upward faces of a solid if it is relief, else null: no walls (buildings stay solids),
 * one or two colours (the lit and the shaded side; F-117A shades each side), not a flat table, nothing below ground.
 */
export function reliefOf(all: ModelFace[], vertices: { x: number; y: number; z: number }[], maxColors = 2): ModelFace[] | null {
    const faces: ModelFace[] = [];
    {
        for (const f of all) {
            const pts = f.pts;
            if (pts.length < 3) continue;
            if (pts.every(q => q.z === 0)) continue; // base
            const n = newell(pts);
            const len = Math.hypot(n[0], n[1], n[2]);
            if (len === 0) continue;
            if (Math.abs(n[2]) / len < 0.5) return null; // a wall or a cliff: a building or a special, not a hill
            faces.push({ pts: sortAround(pts), color: f.color });
        }
        const colors = new Set(faces.map(f => f.color));
        const sloped = faces.some(f => {
            const n = newell(f.pts);
            return Math.abs(n[2]) / Math.hypot(n[0], n[1], n[2]) < 0.99;
        });
        // hills: one or two colours (the lit and the shaded side), not flat tables
        if (sloped && colors.size <= maxColors && faces.length >= 2 && vertices.every(q => q.z >= 0) && vertices.some(q => q.z > 0)) return faces;
    }
    return null;
}

/** Newell normal of a polygon (any vertex order). */
function newell(pts: ModelFace['pts']): [number, number, number] {
    const c = sortAround(pts);
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < c.length; i++) {
        const p = c[i], q = c[(i + 1) % c.length];
        nx += (p.y - q.y) * (p.z + q.z);
        ny += (p.z - q.z) * (p.x + q.x);
        nz += (p.x - q.x) * (p.y + q.y);
    }
    return [nx, ny, nz];
}

/** Vertices ordered around their centroid in the x-y plane (faces of convex solids). */
function sortAround<T extends { x: number; y: number }>(pts: T[]): T[] {
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return [...pts].sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
}

export function isReliefShape(shape: Shape | null | undefined): boolean {
    const b = shape ? detailBody(shape) : null;
    return !!b && reliefFaces(b) !== null;
}

// ------------------------------------------------------------------ noise
function hash(ix: number, iy: number, seed: number): number {
    let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296; // 0..1
}

function valueNoise(x: number, y: number, seed: number): number {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed), c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
    return (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * 2 - 1;
}

/** Two octaves of smooth noise in about -1..1 (domain warp). */
function warpNoise(x: number, y: number, seed: number): number {
    return (valueNoise(x, y, seed) + 0.5 * valueNoise(x * 2.3, y * 2.3, seed + 7)) / 1.5;
}

/** Fractal noise in about -1..1 over wavelengths from wl0 down to wl1: ridged at the larger. */
function fbm(x: number, y: number, wl0: number, wl1: number): number {
    let sum = 0, amp = 1, norm = 0, wl = wl0;
    for (let o = 0; o === 0 || wl >= wl1; o++, wl /= 2, amp *= 0.5) {
        let n = valueNoise(x / wl, y / wl, o + 1);
        if (o < 3) n = 1 - 2 * Math.abs(n); // ridges and valleys
        sum += n * amp;
        norm += amp;
    }
    return sum / norm;
}

// ------------------------------------------------------------------ field
export class Relief {
    readonly solids: ReliefSolid[] = [];
    private readonly buckets = new Map<number, ReliefSolid[]>();
    /** Solids by grid and place in that grid's units (lod|x|y). */
    private readonly byPlace = new Map<string, ReliefSolid>();

    constructor(placements: ReliefPlacement[]) {
        for (const p of placements) {
            this.add(p.lod, p.x * p.k, p.y * p.k, p.z * p.k, p.k, p.faces);
            this.byPlace.set(`${p.lod}|${p.x}|${p.y}`, this.solids[this.solids.length - 1]);
        }
    }

    /** F-15: the relief shapes the terrain grids place. */
    static fromTerrain(terrain: TerrainGrid, shape: (index: number) => Shape | null): Relief {
        const placements: ReliefPlacement[] = [];
        const shapeFaces = new Map<number, ModelFace[] | null>();
        const facesOf = (index: number) => {
            if (!shapeFaces.has(index)) {
                const s = shape(index);
                const b = s ? detailBody(s) : null;
                shapeFaces.set(index, b ? reliefFaces(b) : null);
            }
            return shapeFaces.get(index)!;
        };
        for (const lod of [2, 3, 4]) {
            const k = LOD_SCALE[lod];
            const lo = lod === 4 ? -2 : 0, hi = LOD_GRID_DIM[lod] + lo;
            for (let ty = lo; ty < hi; ty++)
                for (let tx = lo; tx < hi; tx++) {
                    const cell = terrain.cell(lod, tx, ty);
                    if (cell < 0) continue;
                    for (const o of terrain.tiles[lod]?.[cell] ?? []) {
                        const mf = facesOf(o.shape & 0x7f);
                        if (!mf) continue;
                        placements.push({ lod, k, x: tx * 0x1000 + 0x800 + o.x, y: ty * 0x1000 + 0x800 + o.y, z: o.z, faces: mf });
                    }
                }
        }
        return new Relief(placements);
    }

    private add(lod: number, ox: number, oy: number, oz: number, k: number, mf: ModelFace[]) {
        const faces: ReliefFace[] = [];
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, top = 0;
        for (const f of mf) {
            const P = f.pts.map(p => [ox + p.x * k, oy + p.y * k, oz + p.z * k]);
            const n = newell(f.pts.map(p => ({ x: p.x, y: p.y, z: p.z })));
            let [nx, ny, nz] = n;
            if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
            const len = Math.hypot(nx, ny, nz);
            const [px, py, pz] = P[0];
            faces.push({
                xs: P.map(p => p[0]),
                ys: P.map(p => p[1]),
                a: -nx / nz,
                b: -ny / nz,
                c: pz + (nx * px + ny * py) / nz,
                n: [nx / len, ny / len, nz / len],
                color: f.color
            });
            for (const p of P) {
                x0 = Math.min(x0, p[0]);
                x1 = Math.max(x1, p[0]);
                y0 = Math.min(y0, p[1]);
                y1 = Math.max(y1, p[1]);
                top = Math.max(top, p[2]);
            }
        }
        const pts: [number, number][] = [];
        for (const f of faces) for (let i = 0; i < f.xs.length; i++) pts.push([f.xs[i], f.ys[i]]);
        const hull = convexHull(pts);
        const s: ReliefSolid = { id: this.solids.length, lod, x: ox, y: oy, z: oz, k, x0, x1, y0, y1, top, faces, hx: hull.map(p => p[0]), hy: hull.map(p => p[1]), convex: true, ...shadeAxis(faces), manyColors: new Set(faces.map(f => f.color)).size > 2, warp: 0, warpWl: 1, ...EMPTY_MESH };
        s.warp = WARP * Math.min(x1 - x0, y1 - y0);
        s.warpWl = Math.max(512, Math.min(x1 - x0, y1 - y0) / 3);
        s.convex = faces.every(f => faces.every(g => g.xs.every((x, i) => g.ys[i] * f.b + x * f.a + f.c >= zAt(g, i) - 1)));
        // the surface: the warped solid on the ring mesh, roughened from half its size down
        // to two rings; the outline ring stays on the ground
        ringMesh(s, faces, RINGS[lod]);
        const n = s.n, w = x1 - x0, h = y1 - y0;
        for (let q = 1; q < s.H.length - s.S; q++) {
            const x = s.mx[q], y = s.my[q];
            const b = this.solidTop(s, x, y)?.z ?? 0;
            s.H[q] = b > 0 ? Math.max(0, b * (1 + ROUGHNESS * fbm(x, y, Math.max(w, h) / 2, (2 * Math.min(w, h)) / n))) : 0;
        }
        s.H[0] = Math.max(0, (this.solidTop(s, s.cx, s.cy)?.z ?? 0) * (1 + ROUGHNESS * fbm(s.cx, s.cy, Math.max(w, h) / 2, (2 * Math.min(w, h)) / n)));
        this.solids.push(s);
        for (let by = Math.floor(s.y0 / BUCKET); by <= Math.floor(s.y1 / BUCKET); by++)
            for (let bx = Math.floor(s.x0 / BUCKET); bx <= Math.floor(s.x1 / BUCKET); bx++) {
                const key = bx * 4096 + by;
                let l = this.buckets.get(key);
                if (!l) this.buckets.set(key, (l = []));
                l.push(s);
            }
    }

    /** The solid placed at (x, y) of grid lod, in that grid's units. */
    solidAt(lod: number, x: number, y: number): ReliefSolid | null {
        return this.byPlace.get(`${lod}|${x}|${y}`) ?? null;
    }

    /** Solids whose box holds (x, y). */
    near(x: number, y: number): ReliefSolid[] {
        return this.buckets.get(Math.floor(x / BUCKET) * 4096 + Math.floor(y / BUCKET)) ?? [];
    }

    /** Solids whose box meets the rectangle. */
    inRect(x0: number, x1: number, y0: number, y1: number): ReliefSolid[] {
        const out = new Set<ReliefSolid>();
        for (let by = Math.floor(y0 / BUCKET); by <= Math.floor(y1 / BUCKET); by++)
            for (let bx = Math.floor(x0 / BUCKET); bx <= Math.floor(x1 / BUCKET); bx++)
                for (const s of this.buckets.get(bx * 4096 + by) ?? []) if (s.x0 <= x1 && s.x1 >= x0 && s.y0 <= y1 && s.y1 >= y0) out.add(s);
        return [...out];
    }

    /**
     * Top of one solid at (x, y) and its face there, or null outside it. The solids are
     * convex with upward faces, so inside the footprint the top is the lowest face plane.
     */
    solidTop(s: ReliefSolid, x: number, y: number): { z: number; face: ReliefFace } | null {
        if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) return null;
        if (!inConvex(s.hx, s.hy, x, y)) return null;
        if (s.warp > 0) {
            // look the point up a little off its place (if that is still inside): the slopes wander
            const wx = x + s.warp * warpNoise(x / s.warpWl, y / s.warpWl, 101);
            const wy = y + s.warp * warpNoise(x / s.warpWl, y / s.warpWl, 202);
            if (inConvex(s.hx, s.hy, wx, wy)) [x, y] = [wx, wy];
        }
        let best: { z: number; face: ReliefFace } | null = null;
        if (s.convex) {
            for (const f of s.faces) {
                const z = f.a * x + f.b * y + f.c;
                if (!best || z < best.z) best = { z, face: f };
            }
        } else {
            // not convex: the highest face over the point (edges count as inside)
            for (const f of s.faces) {
                if (!nearPolygon(f.xs, f.ys, x, y, 0.5)) continue;
                const z = f.a * x + f.b * y + f.c;
                if (!best || z > best.z) best = { z, face: f };
            }
        }
        if (!best) return null;
        best.z = Math.max(0, best.z);
        return best;
    }

    /** The surface of one solid at (x, y): its mesh's triangle there (0 outside its footprint). */
    surface(s: ReliefSolid, x: number, y: number): number {
        if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) return 0;
        const dx = x - s.cx, dy = y - s.cy, S = s.S, n = s.n;
        // the sector (centre, spoke a, spoke a + 1) holding the point, and how far out it is
        for (let a = 0; a < S; a++) {
            const b = (a + 1) % S;
            const ax = s.bx[a] - s.cx, ay = s.by[a] - s.cy, bx = s.bx[b] - s.cx, by = s.by[b] - s.cy;
            const det = ax * by - ay * bx;
            if (det <= 0) continue;
            const u = (dx * by - dy * bx) / det, v = (ax * dy - ay * dx) / det;
            if (u < -1e-9 || v < -1e-9) continue;
            if (u + v > 1 + 1e-9) return 0;
            const i = Math.min(n - 1, Math.floor((u + v) * n));
            // the cell's triangles (see ringMesh): the one holding the point, else the nearer
            let best = 0, bw = -Infinity;
            const t0 = (a * n + i) * 6;
            for (let t = t0; t < t0 + 6; t += 3) {
                const p = s.tri[t], q = s.tri[t + 1], r = s.tri[t + 2];
                if (p === q && q === r) continue;
                const w = bary(s.mx[p], s.my[p], s.mx[q], s.my[q], s.mx[r], s.my[r], x, y);
                if (!w) continue;
                const m = Math.min(w[0], w[1], w[2]);
                if (m > bw) {
                    bw = m;
                    best = w[0] * s.H[p] + w[1] * s.H[q] + w[2] * s.H[r];
                }
            }
            return Math.max(0, best);
        }
        return 0;
    }

    /** Height of the relief at (x, y): the highest solid surface there, as drawn. */
    height(x: number, y: number): number {
        let z = 0;
        for (const s of this.near(x, y)) z = Math.max(z, this.surface(s, x, y));
        return z;
    }
}

const EMPTY_MESH = { n: 0, S: 0, cx: 0, cy: 0, bx: new Float32Array(0), by: new Float32Array(0), mx: new Float32Array(0), my: new Float32Array(0), H: new Float32Array(0), tri: new Uint16Array(0) };

/**
 * Lay the ring mesh of solid s (n rings): the footprint outline (its convex hull, the
 * original base for a pyramid) cut into about 2n spokes, its corners among them; the
 * centre is the peak if that is inside, else the outline's middle. Two triangles per cell
 * (the innermost band one, the other degenerate), six indices per cell, sector by sector.
 */
function ringMesh(s: ReliefSolid, faces: ReliefFace[], n: number) {
    const hx = s.hx, hy = s.hy, m = hx.length;
    // the centre
    let px = 0, py = 0, pz = -Infinity;
    for (const f of faces)
        for (let i = 0; i < f.xs.length; i++) {
            const z = zAt(f, i);
            if (z > pz) [pz, px, py] = [z, f.xs[i], f.ys[i]];
        }
    let cx = hx.reduce((a, b) => a + b, 0) / m, cy = hy.reduce((a, b) => a + b, 0) / m;
    const onEdge = hx.some((_, i) => {
        const j = (i + 1) % m, dx = hx[j] - hx[i], dy = hy[j] - hy[i];
        return Math.abs(dx * (py - hy[i]) - dy * (px - hx[i])) / (Math.hypot(dx, dy) || 1) < 1;
    });
    if (inConvex(hx, hy, px, py) && !onEdge) [cx, cy] = [px, py];
    // the spokes: each edge cut in proportion to its length
    let perim = 0;
    for (let i = 0; i < m; i++) perim += Math.hypot(hx[(i + 1) % m] - hx[i], hy[(i + 1) % m] - hy[i]);
    const bx: number[] = [], by: number[] = [];
    for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        const cuts = Math.max(1, Math.round((2 * n * Math.hypot(hx[j] - hx[i], hy[j] - hy[i])) / perim));
        for (let c = 0; c < cuts; c++) {
            bx.push(hx[i] + ((hx[j] - hx[i]) * c) / cuts);
            by.push(hy[i] + ((hy[j] - hy[i]) * c) / cuts);
        }
    }
    const S = bx.length, V = 1 + n * S;
    const mx = new Float32Array(V), my = new Float32Array(V);
    mx[0] = cx;
    my[0] = cy;
    for (let i = 1; i <= n; i++)
        for (let a = 0; a < S; a++) {
            mx[1 + (i - 1) * S + a] = cx + ((bx[a] - cx) * i) / n;
            my[1 + (i - 1) * S + a] = cy + ((by[a] - cy) * i) / n;
        }
    const at = (i: number, a: number) => (i === 0 ? 0 : 1 + (i - 1) * S + (a % S));
    const tri = new Uint16Array(S * n * 6);
    for (let a = 0, t = 0; a < S; a++)
        for (let i = 0; i < n; i++, t += 6) {
            const A = at(i, a), B = at(i, a + 1), C = at(i + 1, a + 1), D = at(i + 1, a);
            tri.set([A, D, C], t);
            tri.set(i === 0 ? [0, 0, 0] : [A, C, B], t + 3);
        }
    Object.assign(s, { n, S, cx, cy, bx: Float32Array.from(bx), by: Float32Array.from(by), mx, my, H: new Float32Array(V), tri });
}

/** Barycentric weights of (x, y) in triangle p q r, or null if it is degenerate. */
function bary(px: number, py: number, qx: number, qy: number, rx: number, ry: number, x: number, y: number): [number, number, number] | null {
    const d = (qy - ry) * (px - rx) + (rx - qx) * (py - ry);
    if (Math.abs(d) < 1e-9) return null;
    const a = ((qy - ry) * (x - rx) + (rx - qx) * (y - ry)) / d;
    const b = ((ry - py) * (x - rx) + (px - rx) * (y - ry)) / d;
    return [a, b, 1 - a - b];
}

/** The colour of a surface triangle with normal (nx, ny, nz) (any winding): the solid's split. */
export function reliefColor(s: ReliefSolid, nx: number, ny: number, nz: number): number {
    if (s.colA === s.colB) return s.colA;
    if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
    const len = Math.hypot(nx, ny, nz) || 1;
    if (s.manyColors) {
        // more than two colours (a shade per side): the colour of the face it looks most like
        let best = s.faces[0], bd = -Infinity;
        for (const f of s.faces) {
            const d = (f.n[0] * nx + f.n[1] * ny + f.n[2] * nz) / len;
            if (d > bd) [bd, best] = [d, f];
        }
        return best.color;
    }
    const proj = (nx * s.axis[0] + ny * s.axis[1]) / len;
    return (proj - s.sB) / (s.sA - s.sB) >= 0.5 ? s.colA : s.colB;
}

/** The lit/shaded split of a solid's faces (see ReliefSolid.axis). */
function shadeAxis(faces: ReliefFace[]): Pick<ReliefSolid, 'colA' | 'colB' | 'axis' | 'sA' | 'sB'> {
    const colA = faces[0].color;
    const A = faces.filter(f => f.color === colA), B = faces.filter(f => f.color !== colA);
    if (B.length === 0) return { colA, colB: colA, axis: [1, 0], sA: 1, sB: 0 };
    const mean = (fs: ReliefFace[]) => [fs.reduce((s, f) => s + f.n[0], 0) / fs.length, fs.reduce((s, f) => s + f.n[1], 0) / fs.length];
    const [ax, ay] = mean(A), [bx, by] = mean(B);
    const l = Math.hypot(ax - bx, ay - by) || 1;
    const axis: [number, number] = [(ax - bx) / l, (ay - by) / l];
    return { colA, colB: B[0].color, axis, sA: ax * axis[0] + ay * axis[1], sB: bx * axis[0] + by * axis[1] };
}

/** z of vertex i of a face (on its own plane). */
function zAt(f: ReliefFace, i: number): number {
    return f.a * f.xs[i] + f.b * f.ys[i] + f.c;
}

/** Inside a polygon or within eps of its edges. */
function nearPolygon(xs: number[], ys: number[], x: number, y: number, eps: number): boolean {
    let inside = false;
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        if (ys[i] > y !== ys[j] > y && x <= ((xs[j] - xs[i]) * (y - ys[i])) / (ys[j] - ys[i]) + xs[i]) inside = !inside;
        const dx = xs[i] - xs[j], dy = ys[i] - ys[j], l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, ((x - xs[j]) * dx + (y - ys[j]) * dy) / l2)) : 0;
        if (Math.hypot(xs[j] + t * dx - x, ys[j] + t * dy - y) <= eps) return true;
    }
    return inside;
}

/** Inside (or on) a counter-clockwise convex polygon. */
function inConvex(xs: number[], ys: number[], x: number, y: number): boolean {
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        if ((xs[i] - xs[j]) * (y - ys[j]) - (ys[i] - ys[j]) * (x - xs[j]) < -1e-6) return false;
    }
    return xs.length >= 3;
}

/** Andrew's monotone chain, counter-clockwise. */
function convexHull(pts: [number, number][]): [number, number][] {
    const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower: [number, number][] = [], upper: [number, number][] = [];
    for (const q of p) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
        lower.push(q);
    }
    for (let i = p.length - 1; i >= 0; i--) {
        const q = p[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
        upper.push(q);
    }
    return lower.slice(0, -1).concat(upper.slice(0, -1));
}
