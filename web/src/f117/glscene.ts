/**
 * The hi-res renderer's input (not in the original): with `glScenes.enabled`, the
 * 3D engine (vg3dx.ts) still walks every shape as VGAME does (tiles, culling, LOD,
 * plane tests, draw order, prefix conditions, posVisibleFlag), but instead of
 * filling pixels it records each polygon and line in camera space, in drawing order,
 * and the sky bands in viewport pixels. glview.ts draws them with three.js at a
 * higher resolution; the page keeps everything else (HUD, cockpit, MFDs) and marks
 * the views' rectangles LAYER_3D so the 3D shows through where the HUD does not
 * draw. Map views (all planes visible, no perspective) stay software.
 */
import { gfx, H, LAYER_3D, W } from '../c/gfx';

/** Floats per vertex: pos xyz, other end xyz (lines), kind, colour word, side, fog scale. */
export const VERTEX_FLOATS = 10;
export const KIND_TRI = 0;
export const KIND_LINE = 1;
export const KIND_SCREEN = 2;

export interface GlScene {
    page: number;
    /** The viewport: origin on the page and size in pixels (clipped to the screen). */
    x: number;
    y: number;
    w: number;
    h: number;
    /** Projection centre in viewport pixels: x = cx + 256 X / Z, y = cy + 256 Y / Z. */
    cx: number;
    cy: number;
    verts: number[];
    /** Vertex indices where an AND/OR primitive (which reads the pixels under it) starts, and its count. */
    logic: [number, number][];
}

/**
 * The fog distance of what is drawn: camera Z times `scale`, the size of the object's LOD
 * layer's unit in the sort key's units (4^(lod-4)); -1: no fog (the sky, panels).
 * `entryLod`: the LOD each draw entry (by address) was queued in.
 */
export const glFog = { scale: -1, entryLod: new Map<number, number>() };

export const glScenes = {
    enabled: false,
    /** Scenes of the frame being drawn, in order. */
    list: [] as GlScene[],
    /** A scene was recorded since the renderer last took the list. */
    dirty: false
};

let current: GlScene | null = null;
let currentKey = '';
let fresh = false;

/** Before a vgStep: the scenes it records replace these (a step that draws no view keeps them). */
export function glBeginFrame(): void {
    fresh = true;
    current = null;
    currentKey = '';
}

/** setup3DTransform: a new view starts (even with the same rectangle). */
export function glNewView(): void {
    current = null;
    currentKey = '';
}

/** The scene for the current viewport (origin, clip size, centre, page); a new one when they change. */
function scene(cx: number, cy: number, maxX: number, maxY: number): GlScene {
    const ox = gfx.blitOffset % W, oy = Math.floor(gfx.blitOffset / W);
    const key = `${gfx.curPage}:${ox}:${oy}:${maxX}:${maxY}:${cx}:${cy}`;
    if (current && key === currentKey) return current;
    const w = Math.max(0, Math.min(W - ox, maxX + 1)), h = Math.max(0, Math.min(H - oy, maxY + 1));
    if (fresh) {
        glScenes.list = [];
        fresh = false;
    }
    current = { page: gfx.curPage, x: ox, y: oy, w, h, cx, cy, verts: [], logic: [] };
    currentKey = key;
    glScenes.list.push(current);
    glScenes.dirty = true;
    gfx.setLayer(gfx.curPage, ox, oy, ox + w - 1, oy + h - 1, LAYER_3D);
    return current;
}

const isLogic = (word: number) => {
    const hi = (word >> 8) & 0xff;
    return hi === 0xfe || hi === 0xfd;
};

function push(s: GlScene, p: number[], o: number[], kind: number, word: number, side: number) {
    s.verts.push(p[0], p[1], p[2], o[0], o[1], o[2], kind, word, side, kind === KIND_SCREEN ? -1 : glFog.scale);
}

/** A convex polygon in camera space (raw / 65536, in front of the near plane), in colour word `word`. */
export function glPolygon(pts: number[][], word: number, cx: number, cy: number, maxX: number, maxY: number): void {
    if (pts.length < 3 || ((word >> 8) & 0xff) === 0xfb) return;
    const s = scene(cx, cy, maxX, maxY);
    const start = s.verts.length / VERTEX_FLOATS;
    for (let i = 1; i + 1 < pts.length; i++) {
        push(s, pts[0], pts[0], KIND_TRI, word, 0);
        push(s, pts[i], pts[i], KIND_TRI, word, 0);
        push(s, pts[i + 1], pts[i + 1], KIND_TRI, word, 0);
    }
    if (isLogic(word)) s.logic.push([start, s.verts.length / VERTEX_FLOATS - start]);
}

/** A line between two camera-space points (both in front of the near plane), one colour. */
export function glLine(a: number[], b: number[], color: number, cx: number, cy: number, maxX: number, maxY: number): void {
    const s = scene(cx, cy, maxX, maxY);
    const word = 0xff00 | (color & 0xff);
    // a quad widened in the vertex shader: corners (a,-1) (a,+1) (b,+1) / (a,-1) (b,+1) (b,-1)
    push(s, a, b, KIND_LINE, word, -1);
    push(s, a, b, KIND_LINE, word, 1);
    push(s, b, a, KIND_LINE, word, -1);
    push(s, a, b, KIND_LINE, word, -1);
    push(s, b, a, KIND_LINE, word, -1);
    push(s, b, a, KIND_LINE, word, 1);
}

/** A polygon in viewport pixels (the sky bands), one colour. */
export function glScreenPolygon(xs: number[], ys: number[], color: number, cx: number, cy: number, maxX: number, maxY: number): void {
    if (xs.length < 3) return;
    const s = scene(cx, cy, maxX, maxY);
    const word = 0xff00 | (color & 0xff);
    const p = (i: number) => [xs[i], ys[i], 0];
    for (let i = 1; i + 1 < xs.length; i++) {
        push(s, p(0), p(0), KIND_SCREEN, word, 0);
        push(s, p(i), p(i), KIND_SCREEN, word, 0);
        push(s, p(i + 1), p(i + 1), KIND_SCREEN, word, 0);
    }
}

/** Clip a polygon (viewport pixels) to the half plane f(x, y) >= 0. */
export function clipHalfPlane(pts: [number, number][], f: (x: number, y: number) => number): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const fa = f(a[0], a[1]), fb = f(b[0], b[1]);
        if (fa >= 0) out.push(a);
        if ((fa >= 0) !== (fb >= 0)) {
            const t = fa / (fa - fb);
            out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
    }
    return out;
}
