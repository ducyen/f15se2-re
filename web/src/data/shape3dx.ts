/**
 * Reader for F-117A Nighthawk's shape libraries (.3DX), the successor of F-15
 * SE II's .3D3 (src/model/shape.ts). Worked out from the files, not from the
 * game's code, so some fields are still unexplained (marked below).
 *
 * File:
 *   u16 n, u16 offset[n] (absolute file offsets), u8 flags[n] (meaning unknown)
 * Shape: a LOD table of 4-byte entries {u8 last, u8 level, u16 body}, ending
 *   with last = 1 (whose level is 80h). Levels are 1, 2, 4, 8, 10h: the first
 *   entry is the most detailed.
 * Body:
 *   u16 radius
 *   u16 groupCount, then per group u16 count (+ i16 pivot x, y, z for all but
 *     the last group); the last count is the number of vertices. Groups are
 *     parts that move (a helicopter's rotor).
 *   i16 planeCount (its sign is not understood; |planeCount| planes)
 *   planes: i16 nx, ny, nz (1.0 = 4000h), i32 d; the plane faces the viewer
 *     when n . eye + d >= 0 (eye in model units)
 *   (unknown block: lists of vertex indices, probably for culling)
 *   vertices: i16 x, y, z each (y up, the nose towards -z); a word 8001h
 *     separates the groups
 *   u16 edgeCount, u8 a, b per edge
 *   u16 pointer[|planeCount|] (absolute) to each plane's primitive list, or,
 *     with no planes, the one list right here
 *   primitive list, until FFh:
 *     n < 40h:   a face of n edges: u8 edge[n], u8 colour
 *     40h + k:   lines: u8 colour, u8 edge[k]
 *     >= 80h:    a 2-byte prefix (a condition such as night lights; unknown)
 */

export interface X3dxPlane {
    nx: number;
    ny: number;
    nz: number;
    d: number;
}

export interface X3dxVertex {
    x: number;
    y: number;
    z: number;
}

export type X3dxPrim =
    | { type: 'face'; edges: number[]; color: number; prefix: number }
    | { type: 'line'; edges: number[]; color: number; prefix: number };

export interface X3dxBody {
    offset: number;
    radius: number;
    groups: { count: number; pivot: [number, number, number] | null }[];
    planeCount: number;
    planes: X3dxPlane[];
    vertices: X3dxVertex[];
    edges: [number, number][];
    /** Primitive lists: one per plane (drawn when the plane faces the viewer), or one with plane -1. */
    lists: { plane: number; prims: X3dxPrim[] }[];
}

export interface X3dxLod {
    level: number;
    body: X3dxBody | null;
    error?: string;
}

export interface X3dxShape {
    offset: number;
    flags: number;
    lods: X3dxLod[];
}

export function parse3DX(b: Uint8Array): X3dxShape[] {
    const u16 = (o: number) => {
        if (o < 0 || o + 1 >= b.length) throw new Error(`read past the end (${o})`);
        return b[o] | (b[o + 1] << 8);
    };
    const i16 = (o: number) => (u16(o) << 16) >> 16;
    const i32 = (o: number) => u16(o) | (u16(o + 2) << 16);
    const n = u16(0);
    if (n === 0 || 2 + 3 * n > b.length) throw new Error('not a .3DX file');
    const shapes: X3dxShape[] = [];
    for (let i = 0; i < n; i++) {
        const offset = u16(2 + 2 * i);
        const lods: X3dxLod[] = [];
        for (let e = offset, guard = 0; guard < 8; e += 4, guard++) {
            const last = b[e], level = b[e + 1], ptr = u16(e + 2);
            try {
                lods.push({ level, body: parseBody(ptr) });
            } catch (err) {
                lods.push({ level, body: null, error: (err as Error).message });
            }
            if (last) break;
        }
        shapes.push({ offset, flags: b[2 + 2 * n + i], lods });
    }
    return shapes;

    function parseBody(body: number): X3dxBody {
        const radius = u16(body);
        const groupCount = u16(body + 2);
        if (groupCount === 0) throw new Error('a flat body (group count 0), not decoded yet');
        if (groupCount > 8) throw new Error(`group count ${groupCount}`);
        let p = body + 4, vertexCount = 0;
        const groups: X3dxBody['groups'] = [];
        for (let g = 0; g < groupCount; g++) {
            const count = u16(p);
            p += 2;
            let pivot: [number, number, number] | null = null;
            if (g < groupCount - 1) {
                pivot = [i16(p), i16(p + 2), i16(p + 4)];
                p += 6;
            }
            groups.push({ count, pivot });
            vertexCount = count;
        }
        const planeCount = i16(p);
        p += 2;
        const np = Math.abs(planeCount);
        const planes: X3dxPlane[] = [];
        for (let k = 0; k < np; k++, p += 10) planes.push({ nx: i16(p), ny: i16(p + 2), nz: i16(p + 4), d: i32(p + 6) });
        const vbytes = 6 * vertexCount + 2 * (groupCount - 1);
        // Find the pointer table (entry 0 points just past it) behind the edge list
        // (u16 count + pairs) and the vertices; the block before the vertices is skipped.
        let table = -1, edgeAt = -1;
        if (np > 0) {
            for (let q = p; q + 2 * np < b.length && table < 0; q++) {
                if (u16(q) !== q + 2 * np) continue;
                for (let e = q - 2; e >= p + vbytes; e--) {
                    if (e + 2 + 2 * u16(e) === q) {
                        table = q;
                        edgeAt = e;
                        break;
                    }
                }
            }
            if (table < 0) throw new Error('primitive table not found');
        } else {
            edgeAt = p + vbytes;
        }
        const vertices: X3dxVertex[] = [];
        for (let q = edgeAt - vbytes; vertices.length < vertexCount && q < edgeAt; ) {
            if (u16(q) === 0x8001) {
                q += 2;
                continue;
            }
            vertices.push({ x: i16(q), y: i16(q + 2), z: i16(q + 4) });
            q += 6;
        }
        const edgeCount = u16(edgeAt);
        const edges: [number, number][] = [];
        for (let k = 0; k < edgeCount; k++) edges.push([b[edgeAt + 2 + 2 * k], b[edgeAt + 3 + 2 * k]]);
        const starts: [number, number][] = np > 0 ? planes.map((_, k) => [k, u16(table + 2 * k)]) : [[-1, edgeAt + 2 + 2 * edgeCount]];
        const lists = starts.map(([plane, start]) => ({ plane, prims: parseList(start) }));
        return { offset: body, radius, groups, planeCount, planes, vertices, edges, lists };
    }

    function parseList(q: number): X3dxPrim[] {
        const prims: X3dxPrim[] = [];
        let prefix = 0;
        for (let guard = 0; guard < 512; guard++) {
            if (q >= b.length) throw new Error('primitive list runs past the end');
            const c = b[q];
            if (c === 0xff) return prims;
            if (c >= 0x80) {
                prefix = (c << 8) | b[q + 1];
                q += 2;
                continue;
            }
            if (c >= 0x40) {
                const k = c - 0x40;
                prims.push({ type: 'line', color: b[q + 1], edges: Array.from(b.subarray(q + 2, q + 2 + k)), prefix });
                q += 2 + k;
            } else {
                prims.push({ type: 'face', edges: Array.from(b.subarray(q + 1, q + 1 + c)), color: b[q + 1 + c], prefix });
                q += c + 2;
            }
            prefix = 0;
        }
        throw new Error('primitive list too long');
    }
}
