/**
 * Rivers without their coarse lines over the water (not in the original).
 *
 * Near the eye the LOD 1 grid draws rivers as polygons; the LOD 2 and 3 grids draw the
 * same rivers as lines. Those shapes leave their near branch empty to keep the lines off
 * the polygons, but the branch is picked by the distance to the shape's centre, so a long
 * river shape whose centre is far still draws its line across the polygons near the eye.
 * With the option on, the lines skip the LOD 1 tiles of this frame that hold a river
 * polygon. F-15 SE II: rivers are colour 9 (lines and polygons; lakes too, but a lake piece
 * seldom reaches the piece edge). F-117A does the same in vg3dx.ts (colours FAh / 39h).
 */
import type { Edge, MeshBody, Prim, ShapeBody, Vertex } from '../model/shape';

export const RIVER_COLOR_F15 = 9;
/** F-15 ground pieces are 1024 units square (four to a tile side). */
const PIECE_EDGE = 512;

const plainPrims = (b: MeshBody): Prim[] | null => (Array.isArray(b.prims) ? b.prims : null);
const onGround = (b: MeshBody) => b.vertices.every(v => v.z === 0);

/** A river line shape: only lines, all in the river colour, on the ground. */
export function isRiverLineBody(body: ShapeBody, color: number): body is ShapeBody & MeshBody {
    if (body.kind !== 'mesh') return false;
    const prims = plainPrims(body);
    return !!prims && prims.length > 0 && onGround(body) && prims.every(p => p.type === 'line' && p.color === color);
}

/** A river polygon shape: only faces in the river colour, on the ground, reaching the piece edge. */
export function isRiverPolygonBody(body: ShapeBody, color: number): boolean {
    if (body.kind !== 'mesh') return false;
    const prims = plainPrims(body);
    return (
        !!prims &&
        prims.length > 0 &&
        onGround(body) &&
        prims.every(p => p.type === 'face' && p.color === color) &&
        body.vertices.some(v => Math.abs(v.x) === PIECE_EDGE || Math.abs(v.y) === PIECE_EDGE)
    );
}

/** The parts (0..1) of the segment a + t d inside the rectangle [x0, x1] x [y0, y1], or null. */
function inside(ax: number, ay: number, dx: number, dy: number, [x0, x1, y0, y1]: number[]): [number, number] | null {
    let t0 = 0, t1 = 1;
    for (const [o, d, lo, hi] of [[ax, dx, x0, x1], [ay, dy, y0, y1]]) {
        if (Math.abs(d) < 1e-9) {
            if (o < lo || o > hi) return null;
            continue;
        }
        let u = (lo - o) / d, v = (hi - o) / d;
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u);
        t1 = Math.min(t1, v);
        if (t0 >= t1) return null;
    }
    return [t0, t1];
}

/** The parts (0..1) of segment a-b outside every rectangle, in order. */
export function outsideParts(ax: number, ay: number, bx: number, by: number, rects: number[][]): [number, number][] {
    const ins = rects.map(r => inside(ax, ay, bx - ax, by - ay, r)).filter((v): v is [number, number] => v !== null);
    ins.sort((p, q) => p[0] - q[0]);
    const out: [number, number][] = [];
    let t = 0;
    for (const [s0, s1] of ins) {
        if (s0 > t + 1e-6) out.push([t, s0]);
        t = Math.max(t, s1);
    }
    if (t < 1 - 1e-6) out.push([t, 1]);
    return out;
}

/**
 * A river line body without its parts over `rects` (world units). A model point (x, y)
 * is at ((ox + x) k, (oy + y) k) in the world: (ox, oy) the shape's place in its grid's
 * units, k that grid's unit.
 */
export function clipRiverBody(body: MeshBody, ox: number, oy: number, k: number, rects: number[][]): MeshBody {
    const vertices: Vertex[] = [];
    const edges: Edge[] = [];
    const prims: Prim[] = [];
    for (const p of body.prims as Prim[]) {
        if (p.type !== 'line') continue;
        const e = body.edges[p.edge];
        const a = body.vertices[e.a], b = body.vertices[e.b];
        const parts = outsideParts((ox + a.x) * k, (oy + a.y) * k, (ox + b.x) * k, (oy + b.y) * k, rects);
        for (const [t0, t1] of parts) {
            const at = (t: number): Vertex => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 0 });
            vertices.push(at(t0), at(t1));
            edges.push({ a: vertices.length - 2, b: vertices.length - 1 });
            prims.push({ ...p, edge: edges.length - 1 });
        }
    }
    return { kind: 'mesh', planes: body.planes, vertices, edges, prims };
}
