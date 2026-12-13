/**
 * Geometry of a relief solid (world/relief.ts), not in the original: its ring mesh's
 * triangles, in coordinates from the corner of its box. Each triangle takes the colour of
 * the original faces it leans like (reliefColor). Built once per solid.
 */
import * as THREE from 'three';
import { reliefColor, type ReliefSolid } from '../world/relief';
import { KIND_TRI, type BodyGeometry } from './shapeGeometry';

export function boxDistance(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, ex: number, ey: number, ez: number): number {
    const dx = Math.max(x0 - ex, 0, ex - x1);
    const dy = Math.max(y0 - ey, 0, ey - y1);
    const dz = Math.max(z0 - ez, 0, ez - z1);
    return Math.hypot(dx, dy, dz);
}

export function buildReliefSolid(s: ReliefSolid): BodyGeometry | null {
    const pos: number[] = [], info: number[] = [];
    const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
        // the face's normal (any winding: only its horizontal part along the axis matters)
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
        const color = reliefColor(s, nx, ny, nz);
        // model (x east, y north, z up) -> three.js (x, z, -y)
        pos.push(ax, az, -ay, bx, bz, -by, cx, cz, -cy);
        for (let q = 0; q < 3; q++) info.push(KIND_TRI, color, 0, -1);
    };
    const T = s.tri;
    for (let t = 0; t < T.length; t += 3) {
        const a = T[t], b = T[t + 1], c = T[t + 2];
        if (a === b || b === c || a === c) continue;
        if (s.H[a] <= 0 && s.H[b] <= 0 && s.H[c] <= 0) continue;
        tri(s.mx[a] - s.x0, s.my[a] - s.y0, s.H[a], s.mx[b] - s.x0, s.my[b] - s.y0, s.H[b], s.mx[c] - s.x0, s.my[c] - s.y0, s.H[c]);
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
