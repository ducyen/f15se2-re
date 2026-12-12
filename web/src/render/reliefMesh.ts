/**
 * Geometry of a relief solid (world/relief.ts), not in the original: its grid's cells as two
 * triangles each, split like Relief.surface(), in coordinates from the corner of its box.
 * Each triangle takes one of the solid's two colours, the side its slope leans to (the
 * original faces' fixed light). Built once per solid.
 */
import * as THREE from 'three';
import type { ReliefSolid } from '../world/relief';
import { KIND_TRI, type BodyGeometry } from './shapeGeometry';

export function boxDistance(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, ex: number, ey: number, ez: number): number {
    const dx = Math.max(x0 - ex, 0, ex - x1);
    const dy = Math.max(y0 - ey, 0, ey - y1);
    const dz = Math.max(z0 - ez, 0, ez - z1);
    return Math.hypot(dx, dy, dz);
}

export function buildReliefSolid(s: ReliefSolid): BodyGeometry | null {
    const n = s.n, r = n + 1;
    const cw = (s.x1 - s.x0) / n, ch = (s.y1 - s.y0) / n;
    const h = (i: number, j: number) => s.H[j * r + i];
    const pos: number[] = [], info: number[] = [];
    const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
        // the face's normal (any winding: only its horizontal part along the axis matters)
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
        const len = Math.hypot(nx, ny, nz) || 1;
        const proj = (nx * s.axis[0] + ny * s.axis[1]) / len;
        const color = s.colA === s.colB || (proj - s.sB) / (s.sA - s.sB) >= 0.5 ? s.colA : s.colB;
        // model (x east, y north, z up) -> three.js (x, z, -y)
        pos.push(ax, az, -ay, bx, bz, -by, cx, cz, -cy);
        for (let q = 0; q < 3; q++) info.push(KIND_TRI, color, 0, -1);
    };
    for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
            const x0 = i * cw, x1 = x0 + cw, y0 = j * ch, y1 = y0 + ch;
            const h00 = h(i, j), h10 = h(i + 1, j), h01 = h(i, j + 1), h11 = h(i + 1, j + 1);
            // lower triangle (00, 10, 01), upper (11, 01, 10): the surface's split
            if (h00 > 0 || h10 > 0 || h01 > 0) tri(x0, y0, h00, x1, y0, h10, x0, y1, h01);
            if (h11 > 0 || h10 > 0 || h01 > 0) tri(x1, y1, h11, x0, y1, h01, x1, y0, h10);
        }
    if (pos.length === 0) return null;
    const vcount = pos.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOther', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
    g.setAttribute('aMask', new THREE.Float32BufferAttribute(new Float32Array(vcount * 2), 2));
    const idx = new Uint16Array(vcount);
    for (let q = 0; q < vcount; q++) idx[q] = q;
    const fullIndex = new THREE.BufferAttribute(idx, 1);
    g.setIndex(fullIndex);
    return { body: { kind: 'point', color: 0, sortFlag: true, spinSlot: null }, geometry: g, ranges: [], runRanges: null, fullIndex, empty: false };
}
