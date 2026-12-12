/**
 * Geometry of the relief height field (world/relief.ts), not in the original.
 *
 * A solid is drawn as the leaves of a quadtree over the world grid: a leaf of size S has
 * 8 x 8 cells of S / 8 (2048 -> 256, the field's own step), and a node splits while the
 * eye is nearer than S. Low-poly on purpose. Each cell is two triangles split like Relief.height(). A triangle
 * belongs to the solid with the highest base at its centre, so overlapping solids do not
 * draw the same ground twice, and takes the colour of that solid's face whose normal is
 * nearest its own: the original faces' fixed light, broken up by the roughness. Leaf edges
 * hang skirts so leaves of different steps leave no cracks.
 */
import * as THREE from 'three';
import { RELIEF_CELL, type Relief, type ReliefSolid } from '../world/relief';
import { KIND_TRI, type BodyGeometry } from './shapeGeometry';

export const LEAF_CELLS = 8;
export const MIN_LEAF = LEAF_CELLS * RELIEF_CELL;

export interface ReliefLeaf {
    x: number;
    y: number;
    size: number;
}

/** The quadtree leaves of a solid for an eye at (ex, ey, ez). */
export function reliefLeaves(s: ReliefSolid, ex: number, ey: number, ez: number): ReliefLeaf[] {
    let size = MIN_LEAF;
    while (size < Math.max(s.x1 - s.x0, s.y1 - s.y0)) size *= 2;
    size *= 2;
    const out: ReliefLeaf[] = [];
    const visit = (x: number, y: number, sz: number) => {
        if (x > s.x1 || x + sz < s.x0 || y > s.y1 || y + sz < s.y0) return;
        const d = boxDistance(x, y, sz, 0, s.top * 1.3, ex, ey, ez);
        if (sz > MIN_LEAF && d < sz) {
            const h = sz / 2;
            visit(x, y, h);
            visit(x + h, y, h);
            visit(x, y + h, h);
            visit(x + h, y + h, h);
        } else out.push({ x, y, size: sz });
    };
    const x0 = Math.floor(s.x0 / size) * size, y0 = Math.floor(s.y0 / size) * size;
    for (let y = y0; y <= s.y1; y += size) for (let x = x0; x <= s.x1; x += size) visit(x, y, size);
    return out;
}

export function boxDistance(x: number, y: number, size: number, z0: number, z1: number, ex: number, ey: number, ez: number): number {
    const dx = Math.max(x - ex, 0, ex - (x + size));
    const dy = Math.max(y - ey, 0, ey - (y + size));
    const dz = Math.max(z0 - ez, 0, ez - z1);
    return Math.hypot(dx, dy, dz);
}

/** Geometry of one leaf of a solid, in leaf-local coordinates (origin at the leaf corner). */
export function buildReliefLeaf(rel: Relief, s: ReliefSolid, leaf: ReliefLeaf): BodyGeometry | null {
    const n = LEAF_CELLS;
    const step = leaf.size / n; // world units per cell
    const k = step / RELIEF_CELL; // field steps per cell
    const gi0 = leaf.x / RELIEF_CELL, gj0 = leaf.y / RELIEF_CELL;
    const H = new Float32Array((n + 1) * (n + 1));
    let any = false;
    for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
            const h = rel.gridHeight(gi0 + i * k, gj0 + j * k);
            H[j * (n + 1) + i] = h;
            if (h > 0) any = true;
        }
    if (!any) return null;
    const h = (i: number, j: number) => H[j * (n + 1) + i];

    const pos: number[] = [], info: number[] = [], mix: number[] = [];
    /** Colour colB, or colA when t is 1 (aMask carries colA and t for the relief shader). */
    const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, t: number) => {
        // model (x east, y north, z up) -> three.js (x, z, -y)
        pos.push(ax, az, -ay, bx, bz, -by, cx, cz, -cy);
        for (let q = 0; q < 3; q++) {
            info.push(KIND_TRI, s.colB, 0, -1);
            mix.push(s.colA, t);
        }
    };
    /** Shade (0 = colB .. 1 = colA) of a triangle of this solid, or -1 when another solid (or nothing) owns it. */
    const colorOf = (x: number, y: number, nx: number, ny: number, nz: number, zs: number) => {
        const wx = leaf.x + x, wy = leaf.y + y;
        const b = rel.base(wx, wy);
        if (b.solid ? b.solid !== s : zs <= 0 || !inBox(s, wx, wy)) return -1;
        if (s.colA === s.colB) return 1;
        const len = Math.hypot(nx, ny, nz) || 1;
        const proj = (nx * s.axis[0] + ny * s.axis[1]) / len;
        // solid colours: the side the slope leans to (no dither)
        return (proj - s.sB) / (s.sA - s.sB) >= 0.5 ? 1 : 0;
    };
    for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
            const x0 = i * step, x1 = x0 + step, y0 = j * step, y1 = y0 + step;
            const h00 = h(i, j), h10 = h(i + 1, j), h01 = h(i, j + 1), h11 = h(i + 1, j + 1);
            // lower triangle (00, 10, 01), upper (11, 01, 10): the field's split
            if (h00 > 0 || h10 > 0 || h01 > 0) {
                const nx = -(h10 - h00) * step, ny = -(h01 - h00) * step, nz = step * step;
                const c = colorOf(x0 + step / 3, y0 + step / 3, nx, ny, nz, h00 + h10 + h01);
                if (c >= 0) tri(x0, y0, h00, x1, y0, h10, x0, y1, h01, c);
            }
            if (h11 > 0 || h10 > 0 || h01 > 0) {
                const nx = -(h11 - h01) * step, ny = -(h11 - h10) * step, nz = step * step;
                const c = colorOf(x1 - step / 3, y1 - step / 3, nx, ny, nz, h11 + h10 + h01);
                if (c >= 0) tri(x1, y1, h11, x0, y1, h01, x1, y0, h10, c);
            }
        }
    // skirts along the leaf edges
    const skirt = step * 0.75 + 30;
    const edge = (ax: number, ay: number, ha: number, bx: number, by: number, hb: number) => {
        if (ha <= 0 && hb <= 0) return;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        // the skirt shades like the slope it hangs from
        const c = colorOf(mx, my, -(hb - ha) * (by - ay !== 0 ? 0 : 1), -(hb - ha) * (by - ay !== 0 ? 1 : 0), step, ha + hb);
        if (c < 0) return;
        const la = Math.max(0, ha - skirt), lb = Math.max(0, hb - skirt);
        tri(ax, ay, ha, bx, by, hb, bx, by, lb, c);
        tri(ax, ay, ha, bx, by, lb, ax, ay, la, c);
    };
    for (let q = 0; q < n; q++) {
        const a = q * step, b = a + step;
        edge(a, 0, h(q, 0), b, 0, h(q + 1, 0));
        edge(a, leaf.size, h(q, n), b, leaf.size, h(q + 1, n));
        edge(0, a, h(0, q), 0, b, h(0, q + 1));
        edge(leaf.size, a, h(n, q), leaf.size, b, h(n, q + 1));
    }
    if (pos.length === 0) return null;
    const vcount = pos.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOther', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
    g.setAttribute('aMask', new THREE.Float32BufferAttribute(mix, 2));
    const idx = vcount > 65535 ? new Uint32Array(vcount) : new Uint16Array(vcount);
    for (let q = 0; q < vcount; q++) idx[q] = q;
    const fullIndex = new THREE.BufferAttribute(idx, 1);
    g.setIndex(fullIndex);
    return { body: { kind: 'point', color: 0, sortFlag: true, spinSlot: null }, geometry: g, ranges: [], runRanges: null, fullIndex, empty: false };
}

function inBox(s: ReliefSolid, x: number, y: number) {
    return x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1;
}
