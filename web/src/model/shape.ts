/**
 * Decoder for the model display lists stored in .3D3 shape libraries.
 *
 * The byte grammar follows eg3drast.c (projectSceneObject, skipDisplayListByLod,
 * rotatePoint3d, transformVertexList, projectModelEdges, renderPrimitiveList,
 * renderPrimitiveCommand, decodeRleEdgeRow). Model coordinates are
 * (x = east, y = north, z = up) in the units of the LOD level the shape is drawn at.
 */
import { readI16, readU16 } from '../data/binary';
import type { ShapeFile } from '../data/formats';

export interface Plane {
    nx: number;
    ny: number;
    nz: number;
    threshold: number;
}

export interface Vertex {
    x: number;
    y: number;
    z: number;
}

export interface Edge {
    a: number;
    b: number;
}

export interface FacePrim {
    type: 'face';
    /** Index (0..31) of the plane whose visibility gates this face. */
    planeBit: number;
    edges: number[];
    color: number;
}

export interface LinePrim {
    type: 'line';
    /** Visibility mask: drawn if (mask & visiblePlanes) != 0. */
    mask: number;
    edge: number;
    color: number;
}

export type Prim = FacePrim | LinePrim;

/** View-dependent primitive ordering (count byte 0xFF): a binary tree over planes plus a run of primitives per plane. */
export interface OrderedPrims {
    tree: Uint8Array;
    runs: Prim[][];
}

export interface MeshBody {
    kind: 'mesh';
    planes: Plane[];
    vertices: Vertex[];
    edges: Edge[];
    prims: Prim[] | OrderedPrims;
}

export interface PointBody {
    kind: 'point';
    color: number;
}

export interface PointRunBody {
    kind: 'pointRun';
    points: Vertex[];
}

export type ShapeBody = (MeshBody | PointBody | PointRunBody) & {
    /** Opcode bit 0x40: always depth-sorted (and the even/odd tile flag on the tac map). */
    sortFlag: boolean;
    /** If set, transform slot (0..3) driven by the global spin angle (rotating radars etc.). */
    spinSlot: number | null;
};

export type ShapeNode =
    | { kind: 'lod'; thresholdIndex: number; near: ShapeNode; far: ShapeNode }
    | ShapeBody;

export interface Shape {
    renderMode: number;
    root: ShapeNode;
}

class Cursor {
    constructor(readonly d: Uint8Array, public p: number) {}
    u8() {
        return this.d[this.p++];
    }
    i16() {
        const v = readI16(this.d, this.p);
        this.p += 2;
        return v;
    }
    u16() {
        const v = readU16(this.d, this.p);
        this.p += 2;
        return v;
    }
    mask(wide: boolean): number {
        const lo = this.u16();
        const hi = wide ? this.u16() : 0;
        return (lo | (hi << 16)) >>> 0;
    }
}

export function decodeShape(lib: ShapeFile, shapeIndex: number): Shape {
    return decodeShapeAt(lib, lib.offsets[shapeIndex]);
}

/** Decode the shape whose display list starts at a byte offset of the model blob. */
export function decodeShapeAt(lib: ShapeFile, offset: number): Shape {
    const c = new Cursor(lib.data, offset);
    const renderMode = c.u8();
    return { renderMode, root: decodeNode(lib, c.p, 0) };
}

function decodeNode(lib: ShapeFile, p: number, depth: number): ShapeNode {
    const d = lib.data;
    if (depth > 16) throw new Error('LOD tree too deep');
    const op = d[p];
    if (op & 0x80) {
        const skip = readI16(d, p + 1);
        return {
            kind: 'lod',
            thresholdIndex: op & 7,
            near: decodeNode(lib, p + 3, depth + 1),
            far: decodeNode(lib, p + skip, depth + 1)
        };
    }
    return decodeBody(lib, p);
}

function decodeBody(lib: ShapeFile, p: number): ShapeBody {
    const c = new Cursor(lib.data, p);
    let spinSlot: number | null = null;
    if ((c.d[c.p] & 0x60) === 0x60) {
        spinSlot = c.d[c.p] & 3;
        c.p++;
    }
    const op = c.d[c.p];
    const sortFlag = (op & 0x40) !== 0;
    switch (op & 0x3f) {
        case 0x3f:
            return { kind: 'point', color: c.d[c.p + 1], sortFlag, spinSlot };
        case 0x3e: {
            c.p += 2;
            const n = c.u8();
            const points: Vertex[] = [];
            for (let i = 0; i < n; i++) points.push(sharedVertex(lib, c.u8()));
            return { kind: 'pointRun', points, sortFlag, spinSlot };
        }
    }
    // rotatePoint3d: plane table
    const planeCount = c.u8() & 0x1f;
    const wide = planeCount > 16;
    const planes: Plane[] = [];
    for (let i = 0; i < planeCount; i++) {
        planes.push({ nx: c.i16(), ny: c.i16(), nz: c.i16(), threshold: c.i16() });
    }
    // transformVertexList
    const vertices: Vertex[] = [];
    const vh = c.u8();
    const vcount = vh & 0x7f;
    for (let i = 0; i < vcount; i++) {
        c.mask(wide);
        if (vh & 0x80) {
            vertices.push(sharedVertex(lib, c.u8()));
        } else {
            vertices.push({ x: c.i16(), y: c.i16(), z: c.i16() });
        }
    }
    // projectModelEdges
    const edges: Edge[] = [];
    const ecount = c.u8();
    for (let i = 0; i < ecount; i++) {
        c.mask(wide);
        edges.push({ a: c.u8(), b: c.u8() });
    }
    // renderPrimitiveList
    const pcount = c.u8();
    let prims: Prim[] | OrderedPrims;
    if (pcount === 0xff) {
        const base = c.p;
        const treeLen = 1 + planeCount * 2;
        const tree = c.d.slice(base, base + treeLen);
        const coord = base + treeLen;
        const counts = coord + planeCount * 2;
        const dataBase = counts + planeCount;
        const runs: Prim[][] = [];
        for (let ai = 0; ai < planeCount; ai++) {
            const n = c.d[counts + ai];
            const rc = new Cursor(c.d, dataBase + readI16(c.d, coord + ai * 2));
            const run: Prim[] = [];
            for (let k = 0; k < n; k++) run.push(decodePrim(rc, wide));
            runs.push(run);
        }
        prims = { tree, runs };
    } else {
        prims = [];
        for (let i = 0; i < pcount; i++) prims.push(decodePrim(c, wide));
    }
    return { kind: 'mesh', planes, vertices, edges, prims, sortFlag, spinSlot };
}

function decodePrim(c: Cursor, wide: boolean): Prim {
    const opcode = c.u8();
    if ((opcode & 3) === 1) {
        const count = c.u8();
        const cl = opcode >> 2;
        const bit = ((cl & 0x1e) >> 1) + (cl & 0x20 ? 16 : 0);
        const edges: number[] = [];
        for (let i = 0; i < count; i++) edges.push(c.u8());
        const color = c.u8();
        return { type: 'face', planeBit: bit, edges, color };
    }
    const mask = c.mask(wide);
    const edge = c.u8();
    const color = c.u8();
    return { type: 'line', mask, edge, color };
}

function sharedVertex(lib: ShapeFile, ref: number): Vertex {
    return {
        x: lib.poolX[lib.refX[ref]] ?? 0,
        y: lib.poolY[lib.refY[ref]] ?? 0,
        z: lib.poolZ[lib.refZ[ref]] ?? 0
    };
}

/** Pick the body for a given object distance (LOD units), as skipDisplayListByLod does. */
export function selectLod(node: ShapeNode, distance: number, thresholds: ArrayLike<number>): ShapeBody {
    while (node.kind === 'lod') {
        node = distance <= thresholds[node.thresholdIndex] ? node.near : node.far;
    }
    return node;
}

/**
 * Bitmask of planes facing the viewer (rotatePoint3d): bit i is set when
 * dot(normal_i, viewer - origin) >= threshold_i. `view` is the viewer position in
 * the shape's local (LOD) units relative to the shape origin.
 */
export function visiblePlaneMask(planes: Plane[], vx: number, vy: number, vz: number): number {
    let mask = 0xffffffff;
    for (let i = 0; i < planes.length; i++) {
        const pl = planes[i];
        if (pl.nx * vx + pl.ny * vy + pl.nz * vz < pl.threshold) mask ^= 1 << i;
    }
    return mask >>> 0;
}

export function primVisible(prim: Prim, mask: number): boolean {
    if (prim.type === 'face') return ((mask >>> prim.planeBit) & 1) !== 0;
    return (prim.mask & mask) !== 0;
}

/**
 * Port of decodeRleEdgeRow: the view-dependent order in which plane runs are drawn.
 * `visible(i)` is true when plane i faces the viewer.
 */
export function orderRuns(tree: Uint8Array, planeCount: number, mask: number): number[] {
    const out: number[] = [];
    const stState: number[] = [];
    const stParent: number[] = [];
    const node = (i: number) => (((mask >>> i) & 1) !== 0 || i >= planeCount ? 0x00 : 0xff);
    const src = (i: number) => tree[1 + i];
    let cx = tree[0];
    let guard = 0;
    outer: for (;;) {
        let dx = node(cx) === 0xff ? 2 : 0;
        for (;;) {
            if (++guard > 4096) break outer;
            let al: number;
            if (dx === 0) {
                dx = 1;
                al = src(cx * 2 + 1);
            } else if (dx === 1) {
                out.push(cx);
                dx = 4;
                al = src(cx * 2);
            } else if (dx === 2) {
                dx = 3;
                al = src(cx * 2);
            } else if (dx === 3) {
                out.push(cx);
                dx = 4;
                al = src(cx * 2 + 1);
            } else {
                if (stState.length === 0) break outer;
                dx = stState.pop()!;
                cx = stParent.pop()!;
                continue;
            }
            if (al === 0xff) continue;
            stState.push(dx);
            stParent.push(cx);
            cx = al;
            continue outer;
        }
    }
    return out;
}
