import { describe, expect, it } from 'vitest';
import type { MeshBody } from '../src/model/shape';
import { isRoadBody, roadPolygons, widenRoadBody } from '../src/render/roads';

/** A tile's road network like F-15 VN #6: four lines from the centre and edges, colour 8. */
function network(): MeshBody {
    const vertices = [
        { x: 0, y: 2048, z: 0 },
        { x: 0, y: 0, z: 0 },
        { x: 2048, y: 0, z: 0 },
        { x: 0, y: -2048, z: 0 },
        { x: -2048, y: 0, z: 0 }
    ];
    const edges = [{ a: 0, b: 1 }, { a: 2, b: 3 }, { a: 1, b: 2 }, { a: 4, b: 1 }];
    return { kind: 'mesh', planes: [], vertices, edges, prims: edges.map((_, edge) => ({ type: 'line' as const, mask: 0xffff, edge, color: 8 })) };
}

describe('wide roads', () => {
    it('recognises a road network and not a single river line', () => {
        expect(isRoadBody(network())).toBe(true);
        const river: MeshBody = { ...network(), prims: [{ type: 'line', mask: 0xffff, edge: 0, color: 9 }] };
        expect(isRoadBody(river)).toBe(false);
        const raised: MeshBody = { ...network(), vertices: network().vertices.map(v => ({ ...v, z: 10 })) };
        expect(isRoadBody(raised)).toBe(false);
    });

    it('makes a strip per segment and an octagon per end point', () => {
        const polys = roadPolygons([{ ax: 0, ay: 0, bx: 100, by: 0 }, { ax: 100, ay: 0, bx: 100, by: 50 }], 5);
        expect(polys.filter(p => p.length === 4)).toHaveLength(2);
        expect(polys.filter(p => p.length === 8)).toHaveLength(3); // the shared corner once
        const [strip] = polys;
        expect(strip.map(([, y]) => Math.abs(y))).toEqual([5, 5, 5, 5]);
    });

    it('keeps the original lines after the strips', () => {
        const b = network();
        const wide = widenRoadBody(b, 4);
        const prims = wide.prims as MeshBody['prims'] & unknown[];
        expect(prims.slice(-4)).toEqual(b.prims);
        expect((prims as { type: string }[]).filter(p => p.type === 'face')).toHaveLength(4 + 5);
        expect(wide.vertices.every(v => v.z === 0)).toBe(true);
    });
});
