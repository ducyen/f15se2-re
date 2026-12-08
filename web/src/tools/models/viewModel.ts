/**
 * One model for both shape formats, in three.js coordinates (y up), so the
 * viewer draws F-15 SE II's .3D3 and F-117A's .3DX the same way.
 *   .3D3 model (x east, y north, z up)  -> three (x, z, -y)
 *   .3DX model (x, y up, z; nose at -z) -> three (x, y, z)
 */
import type { ShapeFile } from '../../data/formats';
import type { X3dxBody, X3dxShape } from '../../data/shape3dx';
import { decodeShape, orderRuns, primVisible, visiblePlaneMask, type MeshBody, type Prim, type ShapeBody, type ShapeNode } from '../../model/shape';
import { faceLoop } from '../../render/shapeGeometry';

export interface V3 {
    x: number;
    y: number;
    z: number;
}

export interface ViewPrim {
    kind: 'face' | 'line' | 'point';
    /** Face: the polygon; line: pairs of points; point: points. */
    pts: V3[];
    color: number;
    /** .3DX: the primitive had a 2-byte prefix (a condition the game tests). */
    prefixed: boolean;
}

export interface ViewBody {
    vertices: V3[];
    edges: [V3, V3][];
    radius: number;
    /** The primitives to draw, in the game's order, for an eye position (three.js coordinates). */
    draw(eye: V3, cull: boolean): ViewPrim[];
    stats: string;
    info: string[];
}

export interface ViewLod {
    label: string;
    body: ViewBody | null;
    error?: string;
}

export interface ViewShape {
    index: number;
    lods: ViewLod[];
    error?: string;
}

const radiusOf = (vs: V3[]) => Math.max(1, ...vs.map(v => Math.hypot(v.x, v.y, v.z)));

// ---------------------------------------------------------------- .3D3

const from3d3 = (v: V3): V3 => ({ x: v.x, y: v.z, z: -v.y });

function prim3d3(body: MeshBody, p: Prim): ViewPrim {
    if (p.type === 'face') {
        const pts = faceLoop(p.edges, body.edges, body.vertices).map(from3d3);
        return { kind: 'face', pts, color: p.color, prefixed: false };
    }
    const e = body.edges[p.edge];
    const pts = e && body.vertices[e.a] && body.vertices[e.b] ? [from3d3(body.vertices[e.a]), from3d3(body.vertices[e.b])] : [];
    return { kind: 'line', pts, color: p.color, prefixed: false };
}

function body3d3(body: ShapeBody): ViewBody {
    const flags = [body.sortFlag ? 'always depth-sorted' : '', body.spinSlot !== null ? `spins (slot ${body.spinSlot})` : ''].filter(Boolean);
    if (body.kind === 'point') {
        const prim: ViewPrim = { kind: 'point', pts: [{ x: 0, y: 0, z: 0 }], color: body.color, prefixed: false };
        return { vertices: [], edges: [], radius: 8, draw: () => [prim], stats: 'point', info: ['a single point', ...flags] };
    }
    if (body.kind === 'pointRun') {
        const pts = body.points.map(from3d3);
        const prim: ViewPrim = { kind: 'point', pts, color: 0x0f, prefixed: false };
        return { vertices: pts, edges: [], radius: radiusOf(pts), draw: () => [prim], stats: `${pts.length} points`, info: [`${pts.length} points`, ...flags] };
    }
    const vertices = body.vertices.map(from3d3);
    const edges = body.edges.filter(e => vertices[e.a] && vertices[e.b]).map(e => [vertices[e.a], vertices[e.b]] as [V3, V3]);
    const ordered = !Array.isArray(body.prims);
    const runs: { src: Prim; view: ViewPrim }[][] = Array.isArray(body.prims)
        ? [body.prims.map(src => ({ src, view: prim3d3(body, src) }))]
        : body.prims.runs.map(run => run.map(src => ({ src, view: prim3d3(body, src) })));
    const primCount = runs.reduce((a, r) => a + r.length, 0);
    const draw = (eye: V3, cull: boolean): ViewPrim[] => {
        const mask = cull ? visiblePlaneMask(body.planes, eye.x, -eye.z, eye.y) : 0xffffffff;
        const order = Array.isArray(body.prims) ? [0] : orderRuns(body.prims.tree, body.planes.length, mask);
        const out: ViewPrim[] = [];
        for (const r of order) for (const p of runs[r] ?? []) if (primVisible(p.src, mask)) out.push(p.view);
        return out;
    };
    return {
        vertices,
        edges,
        radius: radiusOf(vertices),
        draw,
        stats: `${vertices.length}v ${primCount}p`,
        info: [
            `${vertices.length} vertices, ${body.edges.length} edges, ${body.planes.length} planes, ${primCount} primitives`,
            ordered ? `ordered by a plane tree (${runs.length} runs)` : 'primitives in a flat list',
            ...flags
        ]
    };
}

/** All bodies of an F-15 LOD tree, nearest first, labelled by their path (n = near, f = far) and threshold index. */
function lods3d3(node: ShapeNode, path = ''): ViewLod[] {
    if (node.kind === 'lod') return [...lods3d3(node.near, `${path}n${node.thresholdIndex}`), ...lods3d3(node.far, `${path}f${node.thresholdIndex}`)];
    try {
        return [{ label: path === '' ? 'only' : path, body: body3d3(node) }];
    } catch (e) {
        return [{ label: path, body: null, error: (e as Error).message }];
    }
}

export function shapesFrom3D3(lib: ShapeFile): ViewShape[] {
    return Array.from(lib.offsets, (_, index) => {
        try {
            const shape = decodeShape(lib, index);
            return { index, lods: lods3d3(shape.root) };
        } catch (e) {
            return { index, lods: [], error: (e as Error).message };
        }
    });
}

// ---------------------------------------------------------------- .3DX

function body3dx(b: X3dxBody): ViewBody {
    const vertices: V3[] = b.vertices.map(v => ({ x: v.x, y: v.y, z: v.z }));
    const edgeObjs = b.edges.map(([a, c]) => ({ a, b: c }));
    const edges = b.edges.filter(([a, c]) => vertices[a] && vertices[c]).map(([a, c]) => [vertices[a], vertices[c]] as [V3, V3]);
    const lists = b.lists.map(l => ({
        plane: l.plane < 0 ? null : b.planes[l.plane],
        prims: l.prims.map((p): ViewPrim => {
            if (p.type === 'face') return { kind: 'face', pts: faceLoop(p.edges, edgeObjs, vertices).map(v => ({ ...v })), color: p.color, prefixed: p.prefix !== 0 };
            const pts = p.edges.flatMap(e => (b.edges[e] && vertices[b.edges[e][0]] && vertices[b.edges[e][1]] ? [vertices[b.edges[e][0]], vertices[b.edges[e][1]]] : []));
            return { kind: 'line', pts, color: p.color, prefixed: p.prefix !== 0 };
        })
    }));
    const primCount = lists.reduce((a, l) => a + l.prims.length, 0);
    const draw = (eye: V3, cull: boolean): ViewPrim[] => {
        const out: ViewPrim[] = [];
        for (const l of lists) {
            const pl = l.plane;
            if (cull && pl && pl.nx * eye.x + pl.ny * eye.y + pl.nz * eye.z + pl.d < 0) continue;
            out.push(...l.prims);
        }
        return out;
    };
    const groups = b.groups.length > 1 ? [`${b.groups.length} vertex groups: ${b.groups.map(g => (g.pivot ? `${g.count} about (${g.pivot.join(', ')})` : `${g.count}`)).join(', ')}`] : [];
    return {
        vertices,
        edges,
        radius: radiusOf(vertices),
        draw,
        stats: `${vertices.length}v ${primCount}p`,
        info: [`${vertices.length} vertices, ${b.edges.length} edges, ${b.planes.length} planes, ${primCount} primitives`, `radius field ${b.radius}`, ...groups, `body at file offset ${b.offset.toString(16)}h`]
    };
}

export function shapesFrom3DX(shapes: X3dxShape[]): ViewShape[] {
    return shapes.map((s, index) => ({
        index,
        lods: s.lods.map(l => {
            const label = l.level >= 0x80 ? 'last' : `level ${l.level}`;
            if (!l.body) return { label, body: null, error: l.error };
            try {
                return { label, body: body3dx(l.body) };
            } catch (e) {
                return { label, body: null, error: (e as Error).message };
            }
        })
    }));
}
