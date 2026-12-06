/**
 * Turns decoded shape bodies into three.js geometry.
 *
 * Every primitive (filled face, line, point) becomes triangles in one buffer so a
 * whole object is drawn with a single draw call in display-list order, exactly
 * like the original's painter-style rasteriser. Lines and points are expanded
 * to screen-space quads in the vertex shader. Model space (x east, y north,
 * z up) maps to three.js space as (x, z, -y).
 */
import * as THREE from 'three';
import type { Edge, MeshBody, Prim, ShapeBody, Vertex } from '../model/shape';

export const KIND_TRI = 0;
export const KIND_LINE = 1;
export const KIND_POINT = 2;
/** Distance-coloured point (opcode 0x3E): colour picked from depth, never hazed. */
export const KIND_RUN_POINT = 3;

export interface PrimRange {
    start: number; // first index
    count: number; // index count
}

export interface BodyGeometry {
    body: ShapeBody;
    geometry: THREE.BufferGeometry;
    /** Index range of each primitive, in display-list order (flat list for unordered bodies). */
    ranges: PrimRange[];
    /** For ordered bodies: per plane run, the indices into `ranges`. */
    runRanges: number[][] | null;
    /** Index buffer covering every primitive in list order (unordered bodies). */
    fullIndex: THREE.BufferAttribute;
    /** True when the body has no geometry worth drawing. */
    empty: boolean;
}

class Builder {
    pos: number[] = [];
    other: number[] = [];
    info: number[] = []; // kind, colour byte, side/corner, plane bit
    mask: number[] = [];
    index: number[] = [];

    private push(v: Vertex, o: Vertex, kind: number, color: number, side: number, bit: number, mlo: number, mhi: number): number {
        const n = this.pos.length / 3;
        this.pos.push(v.x, v.z, -v.y);
        this.other.push(o.x, o.z, -o.y);
        this.info.push(kind, color, side, bit);
        this.mask.push(mlo, mhi);
        return n;
    }

    tri(poly: Vertex[], color: number, bit: number) {
        const base = poly.map(v => this.push(v, v, KIND_TRI, color, 0, bit, 0, 0));
        for (let i = 1; i + 1 < base.length; i++) this.index.push(base[0], base[i], base[i + 1]);
        if (base.length === 2) {
            // degenerate face: draw as a line so it does not vanish
            this.line(poly[0], poly[1], color, 0xffffffff);
        }
    }

    line(a: Vertex, b: Vertex, color: number, mask: number) {
        const lo = mask & 0xffff;
        const hi = (mask >>> 16) & 0xffff;
        const a0 = this.push(a, b, KIND_LINE, color, -1, -1, lo, hi);
        const a1 = this.push(a, b, KIND_LINE, color, 1, -1, lo, hi);
        const b0 = this.push(b, a, KIND_LINE, color, 1, -1, lo, hi);
        const b1 = this.push(b, a, KIND_LINE, color, -1, -1, lo, hi);
        this.index.push(a0, a1, b0, a0, b0, b1);
    }

    point(v: Vertex, color: number, kind: number) {
        const c = [0, 1, 2, 3].map(k => this.push(v, v, kind, color, k, -1, 0xffff, 0xffff));
        this.index.push(c[0], c[1], c[2], c[0], c[2], c[3]);
    }

    build(): { geometry: THREE.BufferGeometry; fullIndex: THREE.BufferAttribute } {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
        g.setAttribute('aOther', new THREE.Float32BufferAttribute(this.other, 3));
        g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 4));
        g.setAttribute('aMask', new THREE.Float32BufferAttribute(this.mask, 2));
        const n = this.pos.length / 3;
        const arr = n > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index);
        const fullIndex = new THREE.BufferAttribute(arr, 1);
        g.setIndex(fullIndex);
        g.computeBoundingSphere();
        return { geometry: g, fullIndex };
    }
}

/** Order the vertices of a face given as an unordered set of edges (span-filled in the original). */
export function faceLoop(edgeIdx: number[], edges: Edge[], vertices: Vertex[]): Vertex[] {
    const es = edgeIdx.map(i => edges[i]).filter(e => e !== undefined);
    if (es.length === 0) return [];
    // try to chain the edges into a closed loop
    const remaining = es.slice(1);
    const loop = [es[0].a, es[0].b];
    let ok = true;
    while (remaining.length > 0) {
        const tail = loop[loop.length - 1];
        const k = remaining.findIndex(e => e.a === tail || e.b === tail);
        if (k < 0) {
            ok = false;
            break;
        }
        const e = remaining.splice(k, 1)[0];
        loop.push(e.a === tail ? e.b : e.a);
    }
    if (ok && loop[0] === loop[loop.length - 1]) loop.pop();
    let ids = ok ? loop : Array.from(new Set(es.flatMap(e => [e.a, e.b])));
    ids = ids.filter((v, i) => ids.indexOf(v) === i);
    const poly = ids.map(i => vertices[i]).filter(v => v !== undefined);
    return ok ? poly : convexOrder(poly);
}

/** Fallback: sort points by angle around their centroid in their best-fit plane (span fill is convex per scanline anyway). */
function convexOrder(poly: Vertex[]): Vertex[] {
    if (poly.length <= 3) return poly;
    const c = poly.reduce((a, v) => ({ x: a.x + v.x / poly.length, y: a.y + v.y / poly.length, z: a.z + v.z / poly.length }), { x: 0, y: 0, z: 0 });
    // Newell normal
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        nx += (a.y - b.y) * (a.z + b.z);
        ny += (a.z - b.z) * (a.x + b.x);
        nz += (a.x - b.x) * (a.y + b.y);
    }
    const n = new THREE.Vector3(nx, ny, nz);
    if (n.lengthSq() < 1e-9) n.set(0, 0, 1);
    n.normalize();
    const u = new THREE.Vector3(1, 0, 0);
    if (Math.abs(n.dot(u)) > 0.9) u.set(0, 1, 0);
    u.cross(n).normalize();
    const w = new THREE.Vector3().crossVectors(n, u);
    return poly
        .map(v => ({ v, a: Math.atan2((v.x - c.x) * w.x + (v.y - c.y) * w.y + (v.z - c.z) * w.z, (v.x - c.x) * u.x + (v.y - c.y) * u.y + (v.z - c.z) * u.z) }))
        .sort((p, q) => p.a - q.a)
        .map(p => p.v);
}

function addPrim(b: Builder, body: MeshBody, prim: Prim) {
    if (prim.type === 'face') {
        const poly = faceLoop(prim.edges, body.edges, body.vertices);
        if (prim.color === 0xff || poly.length === 0) return;
        if (poly.length === 1) b.point(poly[0], prim.color, KIND_POINT);
        else b.tri(poly, prim.color, prim.planeBit);
    } else {
        const e = body.edges[prim.edge];
        if (!e) return;
        const va = body.vertices[e.a], vb = body.vertices[e.b];
        if (!va || !vb) return;
        b.line(va, vb, prim.color, prim.mask);
    }
}

export function buildBodyGeometry(body: ShapeBody): BodyGeometry {
    const b = new Builder();
    const ranges: PrimRange[] = [];
    let runRanges: number[][] | null = null;
    const mark = (fn: () => void) => {
        const start = b.index.length;
        fn();
        ranges.push({ start, count: b.index.length - start });
        return ranges.length - 1;
    };
    const origin = { x: 0, y: 0, z: 0 };
    if (body.kind === 'point') {
        mark(() => b.point(origin, body.color, KIND_POINT));
    } else if (body.kind === 'pointRun') {
        for (const p of body.points) mark(() => b.point(p, 0, KIND_RUN_POINT));
    } else if (Array.isArray(body.prims)) {
        for (const prim of body.prims) mark(() => addPrim(b, body, prim));
    } else {
        runRanges = body.prims.runs.map(run => run.map(prim => mark(() => addPrim(b, body, prim))));
    }
    const { geometry, fullIndex } = b.build();
    return { body, geometry, ranges, runRanges, fullIndex, empty: b.index.length === 0 };
}
