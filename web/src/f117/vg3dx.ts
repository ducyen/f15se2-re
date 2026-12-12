/**
 * VGAME's 3D shape engine (assembly in the original: the main segment's
 * projectSceneObject / transformAndCullObject at e7ac/e8a2, the far segments
 * 11eb (shape drawing), 1433 (rotation matrices) and 12ef/1359 (span fill)).
 *
 * The transforms, culling and the shape-body walk follow the assembly; the
 * rasterizing is plain: each face's edges are chained into a polygon, clipped
 * at the near plane and filled with gfx.fillPolygon, lines with drawLineClipped.
 *
 * Fixed-point conventions of the original:
 *   q15(a, b) = high word of (a * b) << 1, matrices are Q15 words, a vector
 *   times a matrix is out[j] = sum_i v[i] * m[3i + j];
 *   camera space is "raw": 32-bit sums of a coordinate times a Q15 word, depth
 *   in the high word; screen x = 256 * X / Z, y = 256 * Y / Z around viewRect[4..5]
 *   (the camera matrix carries the 1/2, -3/8 and -k column scales).
 */
import { type CPtr, i16, peek_i16, poke_i16 } from '../c/cstd';
import { gfx } from '../c/gfx';
import { conv } from './farmem';
import { mem as vgMem } from './vgdata.generated';
import { insertDrawEntry } from './vgdraw';
import { sub_1088_0120 } from './vgext';
import { glLine, glPolygon, glScenes, glScreenPolygon } from './glscene';
import { ROAD_PIECE, ROAD_WIDTH_F117, isRoadSegs, roadPolygons } from '../render/roads';
import { parse3DX } from '../data/shape3dx';
import { type ModelFace, type Relief, type ReliefSolid, reliefColor } from '../world/relief';

// ---------------------------------------------------------------- wide roads (not in the original, render/roads.ts)
/** Draw the road networks as strips under their lines. */
export const roadOptions = { wide: false, rivers: false };

// ---------------------------------------------------------------- rivers (not in the original)
/**
 * Near the eye the LOD 1 grid draws rivers as polygons (colour 39h); the LOD 2 and 3 grids
 * draw the same rivers as lines (colour FAh). Their near branch is empty to keep the lines
 * off the polygons, but a long river shape whose centre is far away still draws its line
 * across them. With roadOptions.rivers those lines skip the LOD 1 tiles that hold a river
 * polygon (squares in LOD 1 units, in drawShape's frame: x right, z ahead of the eye).
 */
const RIVER_LINE = 0xfa;
const RIVER_POLY = 0x39;
let riverPolys = new Set<number>();
let riverClip: number[][] = [];
/** The theatre's .3DX: which shapes are river polygons (ground faces all in colour 39h). */
export function setRiverShapes(bytes: Uint8Array | undefined): void {
    riverPolys = new Set();
    if (!bytes) return;
    try {
        parse3DX(bytes).forEach((s, id) => {
            const b = s.lods.find(l => l.body && l.level === 128)?.body;
            if (!b || !b.vertices.every(v => v.y === 0)) return;
            const prims = b.lists.flatMap(l => l.prims);
            if (prims.length && prims.every(p => p.type === 'face' && p.color === RIVER_POLY)) riverPolys.add(id);
        });
    } catch {
        riverPolys = new Set();
    }
}
export const isRiverPolygon = (shape: number) => riverPolys.has(shape & 0x7f);
export function setRiverClip(squares: number[][]): void {
    riverClip = squares;
    shapeStats.riverSquares += squares.length;
}
/** While projectObjects draws tile objects: their LOD grid (0 otherwise) and the road candidates (shapes of the LOD 2/3 grids). */
let roadLod = 0;
let roadCandidates: Set<number> = new Set();
export function setRoadContext(lod: number, candidates?: Set<number>): void {
    roadLod = lod;
    if (candidates) roadCandidates = candidates;
}
const ROAD_SCALE = [0.5, 1, 4, 16, 64];

// ---------------------------------------------------------------- the hi-res renderer (not in the original, glscene.ts)
/** The colour word of the last setColorWord (what the fill mode is taken from). */
let curWord = 0xff00;
/** The sky bands are being drawn (drawProjectionSphere): recorded for the hi-res renderer. */
export const skyPass = { on: false };
/** Record instead of rasterize: the hi-res renderer is on and this is a perspective view. */
const toGl = () => glScenes.enabled && !rb(ALL_PLANES);
const cam65 = (v: number[]) => [v[0] / 65536, v[1] / 65536, v[2] / 65536];

const dv = () => vgMem.dv;
const r16 = (o: number) => dv().getInt16(o, true);
const ru16 = (o: number) => dv().getUint16(o, true);
const w16 = (o: number, v: number) => dv().setInt16(o, v, true);
const w32 = (o: number, v: number) => dv().setInt32(o, v | 0, true);
const rb = (o: number) => dv().getUint8(o);

// DGROUP addresses (vgame.sym)
const CAM_MATRIX = 0x498e;
const OBJ_MATRIX = 0x49a0;
const VIEW_POS = 0x497c; // x, y, z
const OBJ_REL = 0x4964; // x, y, z
const OBJ_SHAPE = 0x4956;
const OBJ_ANGLES = 0x496a; // the three words after objRelZ
const OBJ_RENDER_MODE = 0x497a;
const OBJ_DISTANCE = 0x4978;
const OBJ_SHADE = 0x4894;
const SHAPE_FLAG_TABLES = 0x0a60;
const SHAPE_SEGS = 0xb75e;
const MODEL_SEG = 0x8560;
const POS_VISIBLE = 0xc686;
const WORD_C030 = 0xc030;
const COLOR_TABLE_PTR = 0x7d50; // word_7d50
const ALL_PLANES = 0x7d5e; // word_7d5e: the map's every-plane-visible mode
const MAP_CAMERA = 0xc02e;

// ---------------------------------------------------------------- trigonometry (1433:0004 / 0031)
/** The quarter-wave sine table of segment 14b2 (2048 words), from the player's VGAME.EXE. */
let sinTab = new Int16Array(2048);
export function setEngineImage(img: Uint8Array): void {
    const t = new Int16Array(2048);
    for (let i = 0; i < 2048; i++) t[i] = img[0x14b20 + 2 * i] | (img[0x14b21 + 2 * i] << 8);
    sinTab = t;
}
function sin14(a: number): number {
    a &= 0xffff;
    let bx = (a >> 2) & 0xffe;
    if (a & 0x4000) bx = ~bx & 0xffe;
    const v = sinTab[bx >> 1];
    return a & 0x8000 ? i16(-v) : v;
}
function cos14(a: number): number {
    a &= 0xffff;
    let bx = a >> 2;
    if (!(a & 0x4000)) bx = ~bx;
    const v = sinTab[(bx & 0xffe) >> 1];
    return (((a >> 8) + 0x40) & 0x80) ? i16(-v) : v;
}
/** high word of (a * b) << 1 */
const q15 = (a: number, b: number) => i16(Math.floor((a * b) / 32768));

/** 1433:03a9: the rotation matrix of angles (a, b, c) into m (9 words). */
export function buildInverseRotationMatrix(a: number, b: number, c: number, m: CPtr): void {
    const out = inverseRotation(a, b, c);
    for (let i = 0; i < 9; i++) poke_i16(m, i * 2, out[i]);
}
function inverseRotation(a: number, b: number, c: number): number[] {
    const sa = sin14(a), ca = cos14(a), sb = sin14(b), cb = cos14(b), sc = sin14(c), cc = cos14(c);
    return [
        i16(q15(cc, ca) - q15(q15(sc, sb), sa)),
        i16(q15(sc, ca) + q15(q15(cc, sb), sa)),
        i16(-q15(cb, sa)),
        i16(-q15(sc, cb)),
        q15(cc, cb),
        sb,
        i16(q15(cc, sa) + q15(q15(sc, sb), ca)),
        i16(q15(sc, sa) - q15(q15(cc, sb), ca)),
        q15(cb, ca)
    ];
}
/** 1433:0286: a x b, rows of a times columns of b, each a Q15 sum. */
function mulMat(a: number[], b: number[]): number[] {
    const o: number[] = [];
    for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) o.push(i16(Math.floor((a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]) / 32768)));
    return o;
}
/** 1433:032e: v x m as raw 32-bit sums. */
const mulVecRaw = (v: number[], m: number[]) => [0, 1, 2].map(j => v[0] * m[j] + v[1] * m[3 + j] + v[2] * m[6 + j]);

// ---------------------------------------------------------------- the camera (11eb:000c, 11eb:0f9b)
let cam: number[] = [0x7fff, 0, 0, 0, 0x7fff, 0, 0, 0, 0x7fff];
let zoomK = 0x3fff;
/** 0x7d3a: flips the y column instead of squeezing it (not set by VGAME's C) */
const FLIP_Y = 0x7d3a;

/** 11eb:000c: the camera matrix from the view rotation m, scaled for the screen (sky: 0x100 = normal zoom). */
export function sub_11eb_000c(m: CPtr, sky: number): void {
    let s = Math.abs(i16(sky << 1)) & 0xffff;
    if (s < 0x100) s = 0x100;
    zoomK = Math.floor(0x7fff00 / s) & 0xffff;
    const c: number[] = [];
    for (let i = 0; i < 9; i++) c.push(peek_i16(m, i * 2));
    const nk = i16(-zoomK);
    for (const i of [2, 5, 8]) c[i] = q15(nk, c[i]);
    for (const i of [0, 3, 6, 1, 4, 7]) c[i] >>= 1;
    if (r16(FLIP_Y)) for (const i of [1, 4, 7]) c[i] = i16(-c[i]);
    else for (const i of [1, 4, 7]) { const n = i16(-c[i]); c[i] = i16(n - (n >> 2)); }
    cam = c;
}

/** 11eb:0f9b: the shared points of the model segment (its entry past the last shape) in camera space. */
let shared: number[][] = [];
/** The same points in model units (wide roads, rivers). */
let sharedModel: number[][] = [];
export function sub_11eb_0f9b(): void {
    shared = [];
    sharedModel = [];
    const base = ru16(MODEL_SEG) * 16;
    const u = (o: number) => conv[base + o] | (conv[base + o + 1] << 8);
    const s = (o: number) => i16(u(o));
    const count = u(0);
    const p = u(u(count * 2 + 2));
    const n = u(p);
    for (let i = 0; i < n; i++) {
        const v = [s(p + 2 + 6 * i), s(p + 4 + 6 * i), s(p + 6 + 6 * i)];
        sharedModel.push(v);
        shared.push(mulVecRaw(v, cam));
    }
}

// ---------------------------------------------------------------- relief (not in the original, world/relief.ts)
/**
 * Mountains and hills as rough height-field solids: `field` is built from the terrain grids
 * when a theatre loads (vg3d.ts), `cur` is the relief solid of the shape about to be drawn
 * (set around projectSceneObject, and kept with a queued draw entry in `entry`).
 */
export const reliefState = { enabled: false, field: null as Relief | null, cur: null as ReliefSolid | null, entry: new Map<number, ReliefSolid | null>() };

/**
 * The faces of terrain shape idx (the segment of models 100h), its most detailed body, in
 * model units turned to x east, y north, z up; null for moving or flat shapes.
 */
export function terrainShapeFaces(idx: number): { faces: ModelFace[]; vertices: { x: number; y: number; z: number }[] } | null {
    const base = ru16(SHAPE_SEGS + 2) * 16;
    const u8 = (o: number) => conv[base + (o & 0xffff)];
    const u = (o: number) => u8(o) | (u8(o + 1) << 8);
    const s = (o: number) => i16(u(o));
    if (u(0) <= idx) return null;
    const body = u(u(2 + 2 * idx) + 2);
    let si = body + 2;
    const groupCount = s(si);
    si += 2;
    if (groupCount > 1) return null;
    const vertexCount = s(si);
    const planeCount = s(si + 2);
    si += 4;
    const nPlanes = Math.abs(planeCount);
    if (nPlanes < 4) return null;
    for (let p = 0; p < nPlanes;) {
        const w = u(si);
        si += 2;
        if (w >> 8 === 0x80) continue;
        if (w === 0x8100) return null; // a conditional plane: a special
        si += 8;
        p++;
    }
    for (let p = 0; p < nPlanes; p++) si += 1 + u8(si);
    if (planeCount < 0) si += 1 + 2 * nPlanes;
    // vertices: model (x, y up, z = -north) -> (x, north, up)
    const verts: ({ x: number; y: number; z: number } | undefined)[] = [];
    const conv3 = (x: number, y: number, z: number) => ({ x, y: -z, z: y });
    if (vertexCount < 0) {
        const count = u(0);
        const pool = u(u(count * 2 + 2));
        const n = u(pool);
        for (let i = 0; i < -vertexCount; i++) {
            const k = u8(si++);
            if (k < n) verts[k] = conv3(s(pool + 2 + 6 * k), s(pool + 4 + 6 * k), s(pool + 6 + 6 * k));
        }
    } else {
        for (let n = 0; n < vertexCount; ) {
            const w = u(si);
            if (w >= 0x8000 && w < 0x8010) {
                si += 2;
                continue;
            }
            verts[n++] = conv3(i16(w), s(si + 2), s(si + 4));
            si += 6;
        }
    }
    const edgeCount = u(si);
    si += 2;
    const edges: [number, number][] = [];
    for (let i = 0; i < edgeCount; i++) edges.push([u8(si + 2 * i), u8(si + 2 * i + 1)]);
    si += 2 * edgeCount;
    const faces: ModelFace[] = [];
    const list = (q: number) => {
        for (let guard = 0; guard < 4096; guard++) {
            const op = u8(q++);
            if (op === 0xff) return;
            if (op & 0x80) {
                q++; // a condition: its primitive is taken as drawn
                continue;
            }
            if (op & 0x40) {
                q += 1 + (op & 0x1f);
                continue;
            }
            if (op & 0x20) {
                q += (op & 0x1f) + 1;
                continue;
            }
            const es: number[] = [];
            for (let i = 0; i < op; i++) es.push(u8(q++));
            const color = u8(q++);
            if (color === 0xff) continue;
            const loop = chain(edges, es);
            if (!loop || loop.some(k => !verts[k])) continue;
            faces.push({ pts: loop.map(k => verts[k]!), color });
        }
    };
    for (let p = 0; p < nPlanes; p++) list(u(si + 2 * p));
    return { faces, vertices: verts.filter(v => v !== undefined) };
}

/**
 * A relief solid drawn in place of its shape at pos (the shape origin from the eye, model
 * axes, its grid's units): its surface triangles that face the eye, far to near.
 */
function drawRelief(s: ReliefSolid, pos: number[], P: number[]): void {
    const k = s.k, n = s.n, r = n + 1;
    const eye = eyeOf(cam, P); // model axes: x, up, -north
    const ex = eye[0], ey = -eye[2], ez = eye[1];
    const loc: number[][] = [], camv: number[][] = [];
    for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
            const x = (s.x0 + ((s.x1 - s.x0) * i) / n - s.x) / k, y = (s.y0 + ((s.y1 - s.y0) * j) / n - s.y) / k, z = (s.H[j * r + i] - s.z) / k;
            loc.push([x, y, z]);
            const v = mulVecRaw([x, z, -y], cam);
            camv.push([v[0] + P[0], v[1] + P[1], v[2] + P[2]]);
        }
    const tris: { v: number[]; color: number; depth: number }[] = [];
    const tri = (a: number, b: number, c: number) => {
        if (s.H[a] <= 0 && s.H[b] <= 0 && s.H[c] <= 0) return;
        const A = loc[a], B = loc[b], C = loc[c];
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
        if (nx * (ex - A[0]) + ny * (ey - A[1]) + nz * (ez - A[2]) <= 0) return; // its back
        tris.push({ v: [a, b, c], color: reliefColor(s, nx, ny, nz), depth: camv[a][2] + camv[b][2] + camv[c][2] });
    };
    for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
            const q = j * r + i;
            tri(q, q + 1, q + r);
            tri(q + r + 1, q + r, q + 1);
        }
    tris.sort((a, b) => b.depth - a.depth);
    const colors = ru16(COLOR_TABLE_PTR);
    for (const t of tris) {
        const mode = fillMode(setColorWord(ru16(colors + 2 * t.color)));
        if (mode === false) continue;
        gfx.fillPixel = mode;
        try {
            fillLoop(t.v.map(q => camv[q]));
        } finally {
            gfx.fillPixel = null;
        }
    }
    void pos;
}

// ---------------------------------------------------------------- objects (e8a2 / e7ac)
/** e8b5: (x, y, z) through the camera matrix; objDepth, objDistance; nonzero when culled. */
export function transformAndCullObject(x: number, y: number, z: number): number {
    x = i16(x); y = i16(y); z = i16(z);
    const m = (i: number) => r16(CAM_MATRIX + 2 * i);
    const o0 = (m(6) * y + m(3) * z + m(0) * x) * 2;
    const o1 = (m(7) * y + m(4) * z + m(1) * x) * 2;
    const o2 = (m(8) * y + m(5) * z + m(2) * x) * 2;
    w32(0x4958, o0);
    w32(0x495c, o1);
    w32(0x4960, o2);
    const hi = (v: number) => i16(Math.floor(v / 65536));
    const di = hi(o2), farLimit = r16(0x48b6);
    if (di > farLimit) return 1;
    const mode = (r16(OBJ_RENDER_MODE) & 0xffff) * 2;
    if (di < r16(0x48c6 + mode)) return 1;
    const a0 = Math.abs(hi(o0)), a1 = Math.abs(hi(o1)), ad = Math.abs(di);
    let si: number, ax: number;
    if (r16(0x4360)) {
        const a = i16(ad + r16(0x4936 + mode)) >> 3;
        si = a + (a >> 3) + ((a >> 3) >> 1);
        if (si < a0) return 1;
        const b = i16(ad + r16(0x4946 + mode)) >> 2;
        si = b + (b >> 3);
        if (!(si > a1)) return 1;
        ax = a1;
        si = ((si + ax) >> 2) + di;
    } else {
        const cl = (rb(0x294b) ^ 1) & 31;
        const pa = ru16(0xe53e) + mode, pb = ru16(0xe544) + mode;
        const a = i16(ad + r16(pa)) >> cl;
        if (a0 > a + (a >> 2)) return 1;
        si = a0;
        const b = i16(ad + r16(pb)) >> cl;
        let lim = b;
        if (rb(0x365e)) lim = ((b >> 3) + b) >> 1;
        if (a1 > lim) return 1;
        si = ((si + a1) >> 2) + ad;
    }
    si = i16(si);
    w16(OBJ_DISTANCE, si);
    return si > farLimit ? 1 : 0;
}

/** e7ac: a shape at (x, y, z) relative to the view position with angles (a, b, c): drawn now, or queued by depth. */
export function projectSceneObject(model: number, a: number, b: number, c: number, x: number, y: number, z: number): void {
    model &= 0xffff;
    w16(OBJ_ANGLES, a);
    w16(OBJ_ANGLES + 2, b);
    w16(OBJ_ANGLES + 4, c);
    w16(OBJ_SHAPE, model);
    const high = model & 0x8000 ? 1 : 0;
    const seg = (model & 0x7fff) >> 8, idx = model & 0x7f;
    const flags = rb(ru16(SHAPE_FLAG_TABLES + 2 * seg) + idx);
    w16(OBJ_RENDER_MODE, flags & 7);
    w16(MODEL_SEG, ru16(SHAPE_SEGS + 2 * seg));
    const rx = i16(x - r16(VIEW_POS)), ry = i16(y - r16(VIEW_POS + 2)), rz = i16(z - r16(VIEW_POS + 4));
    w16(OBJ_REL, rx);
    w16(OBJ_REL + 2, ry);
    w16(OBJ_REL + 4, rz);
    if (transformAndCullObject(rx, ry, rz)) return;
    if (flags & 0x80) {
        insertDrawEntry();
        return;
    }
    w16(WORD_C030, high);
    dv().setUint8(OBJ_SHADE, sub_1088_0120() & 0xff);
    // the object's matrix, transposed (objMatrix at 0x49a0)
    const om = inverseRotation(-a, -b, c);
    const t = [om[0], om[3], om[6], om[1], om[4], om[7], om[2], om[5], om[8]];
    for (let i = 0; i < 9; i++) w16(OBJ_MATRIX + 2 * i, t[i]);
    drawShape(idx, rx, rz, -ry, t, MAP_CAMERA, true);
}

// ---------------------------------------------------------------- shapes (11eb:00d3 drawFlatShape, 11eb:01b8 drawShapeAt)
export function drawFlatShape(shape: number, x: number, y: number, z: number, m: CPtr, camFlags: CPtr): void {
    const mm: number[] = [];
    for (let i = 0; i < 9; i++) mm.push(peek_i16(m, i * 2));
    keepDriverColor(() => drawShape(shape & 0xffff, i16(x), i16(y), i16(z), mm, typeof camFlags === 'number' ? camFlags : MAP_CAMERA, true));
}
/**
 * The engine's colour is its own (0x85d6), not the graphics driver's current colour
 * (MGRAPHIC byte 0x1866, which e.g. the HUD's speed tape draws in): gfx's is put back.
 */
function keepDriverColor(f: () => void): void {
    const saved = gfx.fillColor;
    try {
        f();
    } finally {
        gfx.fillColor = saved;
    }
}
/** drawShapeAt: the same walk up to the plane tests (posVisibleFlag), nothing drawn. */
export function drawShapeAt(shape: number, x: number, y: number, z: number, m: CPtr): void {
    const mm: number[] = [];
    for (let i = 0; i < 9; i++) mm.push(peek_i16(m, i * 2));
    drawShape(shape & 0xffff, i16(x), i16(y), i16(z), mm, MAP_CAMERA, false);
}

interface Group { m: number[]; p: number[]; eye: number[] }

function invert3(m: number[]): number[] | null {
    const [a, b, c, d, e, f, g, h, k] = m;
    const A = e * k - f * h, B = -(d * k - f * g), C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (!det) return null;
    return [A / det, -(b * k - c * h) / det, (b * f - c * e) / det, B / det, (a * k - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
/** the eye in model coordinates: v with v x m + p = 0 (m: Q15 words, p: raw) */
function eyeOf(m: number[], p: number[]): number[] {
    const inv = invert3(m);
    if (!inv) return [0, 0, 0];
    const v = [-p[0], -p[1], -p[2]];
    return [0, 1, 2].map(j => v[0] * inv[j] + v[1] * inv[3 + j] + v[2] * inv[6 + j]);
}

export const shapeStats = { calls: 0, drawn: 0, faces: 0, roads: 0, riverLines: 0, riverCut: 0, riverSquares: 0, segs: new Map<string, number>() };
function drawShape(shape: number, x: number, y: number, z: number, objM: number[], camFlags: number, draw: boolean): void {
    shapeStats.calls++;
    { const k = ru16(MODEL_SEG).toString(16) + ":" + shape; shapeStats.segs.set(k, (shapeStats.segs.get(k) ?? 0) + 1); }
    const base = ru16(MODEL_SEG) * 16;
    const u8 = (o: number) => conv[base + (o & 0xffff)];
    const u = (o: number) => u8(o) | (u8(o + 1) << 8);
    const s = (o: number) => i16(u(o));
    const flag = (k: number) => r16(camFlags + 2 * k);
    if (u(0) <= shape) return;
    const pos = [x, y, z];
    const P = mulVecRaw(pos, cam);
    const dAbs = Math.abs(i16(Math.floor(P[2] / 65536))) & 0xffff;
    let t = u(2 + 2 * shape), body = 0;
    for (;;) {
        const thr = u(t);
        body = u(t + 2);
        t += 4;
        if (!(dAbs > thr)) break;
    }
    let solid = u(body) > dAbs; // the eye may be inside: cleared by any plane facing it
    const allPlanes = rb(ALL_PLANES) !== 0;
    let si = body + 2;
    const radius = u(body);
    const finish = () => {
        if (solid) dv().setUint16(POS_VISIBLE, ru16(POS_VISIBLE) | 0x80, true);
    };
    if (!allPlanes && culled(P, radius)) return;
    if (reliefState.cur && draw && !allPlanes) {
        const rs = reliefState.cur;
        reliefState.cur = null;
        shapeStats.drawn++;
        return drawRelief(rs, pos, P);
    }

    // groups: matrix and position of each moving part
    const groupCount = s(si);
    si += 2;
    const groups: Group[] = [];
    if (groupCount <= 0) {
        groups.push({ m: cam, p: P, eye: eyeOf(cam, P) });
    } else {
        const m0 = mulMat(objM, cam);
        groups.push({ m: m0, p: P, eye: eyeOf(m0, P) });
        const specs: [number, number][] = [];
        for (let g = 1; g < groupCount; g++) {
            specs.push([u8(si), u8(si + 1)]);
            si += 2;
        }
        for (let g = 1; g < groupCount; g++) {
            const [k, type] = specs[g - 1];
            const ang = flag(k);
            const r = inverseRotation(type === 0 ? ang : 0, type === 1 ? ang : 0, type > 1 ? ang : 0);
            const mg = mulMat(r, m0);
            const pivot = [s(si), s(si + 2), s(si + 4)];
            si += 6;
            const a = mulVecRaw(pivot, m0), b = mulVecRaw(pivot.map(v => -v), mg);
            const pg = [P[0] + a[0] + b[0], P[1] + a[1] + b[1], P[2] + a[2] + b[2]];
            groups.push({ m: mg, p: pg, eye: eyeOf(mg, pg) });
        }
    }
    const vertexCount = s(si);
    si += 2;

    // planes (12415): which face the eye
    const planeCount = s(si);
    si += 2;
    const nPlanes = Math.abs(planeCount);
    const visible: boolean[] = [];
    let anyFacing = false;
    if (planeCount !== 0) {
        let eye = groups[0].eye;
        let enabled = true;
        for (let p = 0; p < nPlanes;) {
            const w = u(si);
            si += 2;
            if ((w >> 8) === 0x80) {
                eye = (groups[w & 0xff] ?? groups[0]).eye;
                continue;
            }
            if (w === 0x8100) {
                const k = u8(si) & 0x1f, val = (u8(si + 1) << 24) >> 24;
                si += 2;
                if (flag(k) !== val) enabled = false;
                continue;
            }
            const nx = i16(w), ny = s(si), nz = s(si + 2), d = u(si + 4) | (u(si + 6) << 16);
            si += 8;
            const vis = allPlanes || nx * eye[0] + ny * eye[1] + nz * eye[2] + d >= 0;
            visible.push(vis && enabled);
            if (vis && enabled) anyFacing = true;
            enabled = true;
            p++;
        }
        // the vertex lists of each plane
        for (let p = 0; p < nPlanes; p++) si += 1 + u8(si);
    }
    if (anyFacing) solid = false;
    if (nPlanes < 4) solid = false;
    let order: number[] = [];
    if (planeCount < 0) {
        order = bspOrder(u8, si, visible);
        si += 1 + 2 * nPlanes;
    } else {
        for (let p = 0; p < nPlanes; p++) if (visible[p]) order.push(p);
    }
    if (!draw) {
        finish();
        return;
    }

    // vertices in camera space (raw)
    const verts: (number[] | null)[] = [];
    const model: number[][] = [];
    if (vertexCount < 0) {
        for (let i = 0; i < -vertexCount; i++) {
            const k = u8(si++);
            const q = shared[k];
            if (q) verts[k] = [q[0] + P[0], q[1] + P[1], q[2] + P[2]];
            if (sharedModel[k]) model[k] = sharedModel[k];
        }
    } else {
        let g = groups[0], n = 0;
        while (n < vertexCount) {
            const w = u(si);
            if (w >= 0x8000 && w < 0x8010) {
                g = groups[w & 0xf] ?? groups[0];
                si += 2;
                continue;
            }
            const v = mulVecRaw([i16(w), s(si + 2), s(si + 4)], g.m);
            model[n] = [i16(w), s(si + 2), s(si + 4)];
            verts[n++] = [v[0] + g.p[0], v[1] + g.p[1], v[2] + g.p[2]];
            si += 6;
        }
    }
    // edges
    const edgeCount = u(si);
    si += 2;
    const edges: [number, number][] = [];
    for (let i = 0; i < edgeCount; i++) edges.push([u8(si + 2 * i), u8(si + 2 * i + 1)]);
    si += 2 * edgeCount;

    shapeStats.drawn++;
    const ctx: DrawCtx = { u8, edges, verts, flag, colors: ru16(COLOR_TABLE_PTR) };
    // one group: terrain shapes are placed without rotation (angles 0), as for the wide roads
    if (groupCount <= 1) {
        ctx.model = model;
        ctx.pos = pos;
    }
    if (planeCount === 0 && roadOptions.wide && roadLod > 0 && groupCount <= 1 && roadCandidates.has(shape)) drawRoadStrips(ctx, si, model, groups[0]);
    if (planeCount === 0) drawList(ctx, si);
    else for (const p of order) drawList(ctx, u(si + 2 * p));
    finish();
}

/** 12166: outside the view cone, behind, or too far */
function culled(P: number[], radius: number): boolean {
    const zhi = i16(Math.floor(P[2] / 65536));
    if (((Math.abs(zhi) + 1) * 2) >= zoomK) return true;
    const lim = P[2] + radius * 65536;
    if (lim < 0) return true;
    const limHi = Math.floor(lim / 65536);
    return Math.floor(Math.abs(P[0]) / 65536) > limHi || Math.floor(Math.abs(P[1]) / 65536) > limHi;
}

/** 12d0f: the planes in drawing order from the tree: a facing plane after its far side, before its near side. */
function bspOrder(u8: (o: number) => number, si: number, visible: boolean[]): number[] {
    const out: number[] = [];
    const root = u8(si), nodes = si + 1;
    const walk = (n: number, depth: number) => {
        if (n === 0xff || depth > 64) return;
        if (n >= 0x80) return;
        const a = u8(nodes + 2 * n), b = u8(nodes + 2 * n + 1);
        if (visible[n]) {
            walk(b, depth + 1);
            out.push(n);
            walk(a, depth + 1);
        } else {
            walk(a, depth + 1);
            walk(b, depth + 1);
        }
    };
    walk(root, 0);
    return out;
}

// ---------------------------------------------------------------- primitives (12b9d)
interface DrawCtx {
    /** Model vertices and the shape's position (layer units), for shapes without moving parts. */
    model?: number[][];
    pos?: number[];
    u8: (o: number) => number;
    edges: [number, number][];
    verts: (number[] | null)[];
    flag: (k: number) => number;
    colors: number;
}
const NEAR = 65536;

function colorOf(ctx: DrawCtx, c: number): number {
    return ru16(ctx.colors + 2 * c);
}
/**
 * 1359:01d4 (VGA setColor): the colour word; with a high byte 0xff a colour from 0xa0 up
 * is darkened by objShade (0x4894), not below the start of its group of 16.
 */
function setColorWord(w: number): number {
    let lo = w & 0xff;
    const hi = (w >> 8) & 0xff;
    if (hi === 0xff && lo >= 0xa0) {
        const floor = lo & 0xf0;
        lo = (lo - rb(OBJ_SHADE)) & 0xff;
        if (lo <= floor) lo = floor;
    }
    gfx.setColor(lo);
    curWord = (hi << 8) | lo;
    return curWord;
}
/**
 * 1359:0af7 (VGA polygon fill) by the high byte: 0xff solid; 0xfe AND, 0xfd OR with the
 * colour; 0xfc every other pixel (screen door); 0xfb nothing; below, a checkerboard of
 * the two bytes (the high byte where page x and row differ in parity).
 */
function fillMode(w: number): ((old: number, x: number, y: number) => number) | null | false {
    const lo = w & 0xff, hi = (w >> 8) & 0xff;
    switch (hi) {
    case 0xff: return null;
    case 0xfe: return old => old & lo;
    case 0xfd: return old => old | lo;
    case 0xfc: return (_o, x, y) => ((x ^ y) & 1 ? lo : -1);
    case 0xfb: return false;
    default: return (_o, x, y) => ((x ^ y) & 1 ? hi : lo);
    }
}
/** 127b6: perspective, or with word_7d5e set (the map views) the raw value shifted right by it */
function project(v: number[]): [number, number] {
    const w = rb(ALL_PLANES);
    if (w) {
        const sh = (x: number) => {
            const hi = i16(Math.floor(x / 65536));
            if (w < 16) return i16(hi << (16 - w));
            const s = w & 15;
            return s ? (hi >> s) + ((hi >> (s - 1)) & 1) : hi;
        };
        return [r16(0xd1e) + sh(v[0]), r16(0xd20) + sh(v[1])];
    }
    return [r16(0xd1e) + Math.trunc((256 * v[0]) / v[2]), r16(0xd20) + Math.trunc((256 * v[1]) / v[2])];
}
/** the near plane, none in the map views */
const near = () => (rb(ALL_PLANES) ? -Infinity : NEAR);
function drawList(ctx: DrawCtx, si: number): void {
    const { u8 } = ctx;
    for (let guard = 0; guard < 4096; guard++) {
        const op = u8(si++);
        if (op === 0xff) return;
        if (op & 0x80) {
            const val = (u8(si++) << 24) >> 24;
            if (ctx.flag(op & 0x7f) === val) continue;
            const nxt = u8(si++);
            if (nxt === 0xff) return;
            si += (nxt & 0x1f) + 1;
            continue;
        }
        if (op & 0x20) {
            // points: not drawn by this version of the engine
            si += (op & 0x1f) + 1;
            continue;
        }
        if (op & 0x40) {
            const k = op & 0x1f;
            const raw = u8(si++);
            setColorWord(colorOf(ctx, raw));
            const clip = raw === RIVER_LINE && roadOptions.rivers && roadLod >= 2 && riverClip.length > 0 && ctx.model;
            for (let i = 0; i < k; i++) {
                if (clip) drawEdgeOutside(ctx, u8(si++));
                else drawEdge(ctx, u8(si++));
            }
            continue;
        }
        const n = op;
        if (u8(si + n) === 0xff) {
            si += n + 1;
            continue;
        }
        const list: number[] = [];
        for (let i = 0; i < n; i++) list.push(u8(si++));
        const mode = fillMode(setColorWord(colorOf(ctx, u8(si++))));
        if (mode === false) continue;
        gfx.fillPixel = mode;
        try {
            fillFace(ctx, list);
        } finally {
            gfx.fillPixel = null;
        }
    }
}

function drawEdge(ctx: DrawCtx, e: number): void {
    const ed = ctx.edges[e];
    if (!ed) return;
    const a = ctx.verts[ed[0]], b = ctx.verts[ed[1]];
    if (!a || !b) return;
    drawSegment(a, b);
}
/** A river line without its parts over the LOD 1 river tiles (riverClip). */
function drawEdgeOutside(ctx: DrawCtx, e: number): void {
    const ed = ctx.edges[e];
    if (!ed) return;
    const a = ctx.verts[ed[0]], b = ctx.verts[ed[1]], ma = ctx.model![ed[0]], mb = ctx.model![ed[1]];
    if (!a || !b) return;
    if (!ma || !mb) return drawSegment(a, b);
    const k = ROAD_SCALE[roadLod], p = ctx.pos!;
    const ax = (p[0] + ma[0]) * k, az = (p[2] + ma[2]) * k, dx = (p[0] + mb[0]) * k - ax, dz = (p[2] + mb[2]) * k - az;
    // the parts of the segment (0..1) inside each square
    const inside: [number, number][] = [];
    for (const [x0, x1, z0, z1] of riverClip) {
        let t0 = 0, t1 = 1;
        const slab = (o: number, d: number, lo: number, hi: number) => {
            if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
            let u = (lo - o) / d, v = (hi - o) / d;
            if (u > v) [u, v] = [v, u];
            t0 = Math.max(t0, u);
            t1 = Math.min(t1, v);
            return t0 < t1;
        };
        if (slab(ax, dx, x0, x1) && slab(az, dz, z0, z1)) inside.push([t0, t1]);
    }
    shapeStats.riverLines++;
    if (inside.length) shapeStats.riverCut++;
    inside.sort((u, v) => u[0] - v[0]);
    const at = (t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    let t = 0;
    for (const [s0, s1] of inside) {
        if (s0 > t) drawSegment(at(t), at(s0));
        t = Math.max(t, s1);
    }
    if (t < 1) drawSegment(t > 0 ? at(t) : a, b);
}
/** A line between two camera-space (raw) points, clipped at the near plane. */
function drawSegment(a: number[], b: number[]): void {
    const n = near();
    if (a[2] < n && b[2] < n) return;
    if (a[2] < n) a = cut(a, b);
    else if (b[2] < n) b = cut(b, a);
    if (toGl()) return glLine(cam65(a), cam65(b), gfx.fillColor, r16(0xd1e), r16(0xd20), r16(0x2293), r16(0x2295));
    const p = project(a), q = project(b);
    gfx.drawLineClipped(p[0], p[1], q[0], q[1], r16(0x2293), r16(0x2295));
}
/** the point of a-b at the near plane (a behind) */
function cut(a: number[], b: number[]): number[] {
    const t = (NEAR - a[2]) / (b[2] - a[2]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR];
}

/** chain a face's edges into a loop of vertex numbers (null when they do not close) */
function chain(edges: [number, number][], list: number[]): number[] | null {
    const segs = list.map(e => edges[e]).filter(Boolean) as [number, number][];
    if (segs.length < 2) return null;
    const used = new Array(segs.length).fill(false);
    const loop = [segs[0][0], segs[0][1]];
    used[0] = true;
    for (let k = 1; k < segs.length; k++) {
        const last = loop[loop.length - 1];
        let found = -1;
        for (let i = 0; i < segs.length; i++) {
            if (used[i]) continue;
            if (segs[i][0] === last) { loop.push(segs[i][1]); found = i; break; }
            if (segs[i][1] === last) { loop.push(segs[i][0]); found = i; break; }
        }
        if (found < 0) return null;
        used[found] = true;
    }
    if (loop[loop.length - 1] !== loop[0]) return null;
    loop.pop();
    return loop;
}

function fillFace(ctx: DrawCtx, list: number[]): void {
    const loop = chain(ctx.edges, list);
    if (!loop) {
        for (const e of list) drawEdge(ctx, e);
        return;
    }
    const poly: number[][] = [];
    for (const k of loop) {
        const v = ctx.verts[k];
        if (!v) return;
        poly.push(v);
    }
    fillLoop(poly);
}

/** Wide roads: a line-only list of ground segments reaching the tile edge, drawn first as strips in its colour. */
function drawRoadStrips(ctx: DrawCtx, si: number, model: number[][], g: Group): void {
    const { u8 } = ctx;
    const segs: { a: number[]; b: number[] }[] = [];
    let color = -1;
    for (let guard = 0; guard < 64; guard++) {
        const op = u8(si++);
        if (op === 0xff) break;
        if ((op & 0xe0) !== 0x40) return;
        const c = u8(si++);
        if (color >= 0 && c !== color) return;
        color = c;
        for (let i = 0; i < (op & 0x1f); i++) {
            const e = ctx.edges[u8(si++)];
            if (!e || !model[e[0]] || !model[e[1]]) return;
            segs.push({ a: model[e[0]], b: model[e[1]] });
        }
    }
    if (color < 0 || !isRoadSegs(segs, v => v[1] === 0, v => Math.max(Math.abs(v[0]), Math.abs(v[2])))) return;
    shapeStats.roads++;
    const h = ROAD_WIDTH_F117 / 2 / ROAD_SCALE[roadLod];
    const polys = roadPolygons(segs.map(s => ({ ax: s.a[0], ay: s.a[2], bx: s.b[0], by: s.b[2] })), h, ROAD_PIECE / ROAD_SCALE[roadLod]);
    const mode = fillMode(setColorWord(colorOf(ctx, color)));
    if (mode === false) return;
    gfx.fillPixel = mode;
    try {
        for (const poly of polys) {
            fillLoop(poly.map(([x, z]) => {
                const v = mulVecRaw([x, 0, z], g.m);
                return [v[0] + g.p[0], v[1] + g.p[1], v[2] + g.p[2]];
            }));
        }
    } finally {
        gfx.fillPixel = null;
    }
}

/** Fill a polygon of camera-space (raw) points, clipped at the near plane. */
function fillLoop(loop: number[][]): void {
    const maxX = r16(0x2293), maxY = r16(0x2295);
    const n = near();
    const pts: number[][] = [];
    for (let i = 0; i < loop.length; i++) {
        const a = loop[i], b = loop[(i + 1) % loop.length];
        if (a[2] >= n) pts.push(a);
        if ((a[2] >= n) !== (b[2] >= n)) pts.push(a[2] < n ? cut(a, b) : cut(b, a));
    }
    if (pts.length === 0) return;
    if (toGl()) return glPolygon(pts.map(cam65), curWord, r16(0xd1e), r16(0xd20), maxX, maxY);
    const xs: number[] = [], ys: number[] = [];
    for (const v of pts) {
        const [px, py] = project(v);
        xs.push(px);
        ys.push(py);
    }
    gfx.fillPolygon(xs, ys, xs.length, maxX, maxY);
}

// ---------------------------------------------------------------- the sky bands (drawPolygonOutline)
/** 1001:0002: fill the polygon of n points (x, y words, viewport coordinates) in colour. */
export function drawPolygonOutline(_sky: CPtr, n: number, pts: CPtr, color: number): void {
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < n; i++) {
        xs.push(peek_i16(pts, i * 4));
        ys.push(peek_i16(pts, i * 4 + 2));
    }
    if (skyPass.on && toGl()) return glScreenPolygon(xs, ys, color, r16(0xd1e), r16(0xd20), r16(0x2293), r16(0x2295));
    keepDriverColor(() => {
        gfx.setColor(color & 0xff);
        gfx.fillPolygon(xs, ys, n, r16(0x2293), r16(0x2295));
    });
}
