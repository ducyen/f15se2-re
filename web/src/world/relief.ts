/**
 * Relief: the mountains and hills of the terrain grids as one height field (not in the original).
 *
 * The original draws mountains as few-faced solids on the LOD 2, 3 and 4 grids and tests a
 * crash with "the eye is inside the nearest LOD 4 solid". Here every such solid whose faces
 * all look up (no walls: buildings stay solids) becomes part of a height field: the base
 * height at (x, y) is the top of the highest solid there, and fractal noise, scaled by that
 * height, makes it rough. Each solid is sampled on its own coarse grid over its box: 8 x 8
 * cells for the big mountains (LOD 4), 4 x 4 for the middle ones (LOD 3), 2 x 2 for hills
 * (LOD 2); inside a cell the surface is two triangles split along the (1,0)-(0,1) diagonal.
 * The renderer draws those triangles and the crash tests ask height(), the highest solid
 * surface at a point, so what is seen is what is hit.
 *
 * Units: world units (about 1 ft), x east, y as the renderer's view.y, z up; heights below
 * 8192 are the same as the game's compressed altitude.
 */
import type { MeshBody, Shape, ShapeBody, ShapeNode, Vertex } from '../model/shape';
import { LOD_GRID_DIM, LOD_SCALE, type TerrainGrid } from './terrain';

/** Cells per side of a solid's grid, by its LOD grid (big, middle, small). */
const CELLS = [0, 0, 2, 4, 8];
/** Noise amplitude as a fraction of the base height. */
const ROUGHNESS = 0.22;
/** Domain warp of a solid (fraction of its smaller side): the foot wanders around the old base. */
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
    /** Warp amplitude and wavelength (world units); the box above includes the warp. */
    warp: number;
    warpWl: number;
    /** Cells per side, and the (n + 1)^2 surface heights over the box, row by row. */
    n: number;
    H: Float32Array;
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
        const s: ReliefSolid = { id: this.solids.length, lod, x: ox, y: oy, z: oz, k, x0, x1, y0, y1, top, faces, hx: hull.map(p => p[0]), hy: hull.map(p => p[1]), convex: true, ...shadeAxis(faces), manyColors: new Set(faces.map(f => f.color)).size > 2, warp: 0, warpWl: 1, n: CELLS[lod], H: new Float32Array(0) };
        s.warp = WARP * Math.min(x1 - x0, y1 - y0);
        s.warpWl = Math.max(512, Math.min(x1 - x0, y1 - y0) / 3);
        s.x0 -= s.warp;
        s.x1 += s.warp;
        s.y0 -= s.warp;
        s.y1 += s.warp;
        s.convex = faces.every(f => faces.every(g => g.xs.every((x, i) => g.ys[i] * f.b + x * f.a + f.c >= zAt(g, i) - 1)));
        // the surface: the warped solid, roughened from half its size down to two cells
        const n = s.n, w = s.x1 - s.x0, h = s.y1 - s.y0;
        s.H = new Float32Array((n + 1) * (n + 1));
        for (let j = 0; j <= n; j++)
            for (let i = 0; i <= n; i++) {
                const x = s.x0 + (w * i) / n, y = s.y0 + (h * j) / n;
                const b = this.solidTop(s, x, y)?.z ?? 0;
                s.H[j * (n + 1) + i] = b > 0 ? Math.max(0, b * (1 + ROUGHNESS * fbm(x, y, Math.max(w, h) / 2, (2 * Math.min(w, h)) / n))) : 0;
            }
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
        if (s.warp > 0) {
            // look the point up a little off its place: the foot and the slopes wander
            const wx = x + s.warp * warpNoise(x / s.warpWl, y / s.warpWl, 101);
            y += s.warp * warpNoise(x / s.warpWl, y / s.warpWl, 202);
            x = wx;
        }
        if (!inConvex(s.hx, s.hy, x, y)) return null;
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

    /** The surface of one solid at (x, y): its grid's triangle there (0 outside its box). */
    surface(s: ReliefSolid, x: number, y: number): number {
        if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) return 0;
        const n = s.n;
        const gx = ((x - s.x0) / (s.x1 - s.x0)) * n, gy = ((y - s.y0) / (s.y1 - s.y0)) * n;
        const i = Math.min(n - 1, Math.floor(gx)), j = Math.min(n - 1, Math.floor(gy));
        const fx = gx - i, fy = gy - j;
        const H = s.H, r = n + 1;
        const h10 = H[j * r + i + 1], h01 = H[(j + 1) * r + i];
        if (fx + fy <= 1) {
            const h00 = H[j * r + i];
            return h00 + (h10 - h00) * fx + (h01 - h00) * fy;
        }
        const h11 = H[(j + 1) * r + i + 1];
        return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fy);
    }

    /** Height of the relief at (x, y): the highest solid surface there, as drawn. */
    height(x: number, y: number): number {
        let z = 0;
        for (const s of this.near(x, y)) z = Math.max(z, this.surface(s, x, y));
        return z;
    }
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
