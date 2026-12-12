/**
 * The eg3drast.c entry points, for a renderer that is three.js instead of the
 * original scanline rasterizer. The matrix math is ported exactly (the HUD
 * projection and the flight model use it). Scene objects are recorded between
 * setup3DTransform and rasterize3DWorld and drawn by the host; the tac map's
 * flat ground tiles are filled into the page in software (drawMapTerrainTiles).
 */
import { gfx } from '../c/gfx';
import { type CPtr, i16, peek_i16, poke_i16 } from '../c/cstd';
import { orderRuns, selectLod, type ShapeBody, type ShapeNode } from '../model/shape';
import { D } from './egdata.generated';
import { host, type Scene3D } from './host';
import { worldShapes } from './world3d';
import { isReliefShape } from '../world/relief';

// ---------------------------------------------------------------- fixed-point helpers (eg3drast.c)
const imul16 = (a: number, b: number) => i16(a) * i16(b);
const hi16 = (v: number) => i16(Math.floor(v / 65536));
function hsine(angle: number): number {
    const a = angle & 0xffff;
    const idx = (a >> 8) & 0xff;
    const frac = a & 0xff;
    const v0 = D.g_angleLut[idx], v1 = D.g_angleLut[idx + 1];
    return i16(v0 + i16(Math.floor((imul16(v1 - v0, frac) + 0x80) / 256)));
}
const hcosine = (a: number) => hsine(a + 0x4000);
const q15hi = (a: number, b: number) => hi16(imul16(a, b) * 2);
const q15sum = (a: number, b: number, c: number, d: number, sub: boolean) => {
    const t = imul16(a, b) * 2, u = imul16(c, d) * 2;
    return hi16(sub ? t - u : t + u);
};

function buildRotationMatrix(m: CPtr, angleX: number, angleY: number, angleZ: number) {
    const SY = (D.g_rotSinYaw = hsine(angleX));
    const CY = (D.g_rotCosYaw = hcosine(angleX));
    const P = (D.g_spherePitch = hsine(angleZ));
    const Ro = (D.g_sphereRoll = hcosine(angleZ));
    const R = (D.g_sphereRadius = hsine(angleY));
    const Dz = (D.g_sphereDistZ = hcosine(angleY));
    const mSI = q15hi(R, P);
    const mBP = q15hi(R, Ro);
    const out = [
        q15sum(mSI, SY, CY, Ro, false),
        q15sum(mBP, SY, CY, P, true),
        q15hi(SY, Dz),
        q15hi(P, Dz),
        q15hi(Ro, Dz),
        -R,
        q15sum(mSI, CY, SY, Ro, true),
        q15sum(mBP, CY, SY, P, false),
        q15hi(CY, Dz)
    ];
    for (let i = 0; i < 9; i++) poke_i16(m, i * 2, out[i]);
}
export function buildRotationMatrixFar(m: CPtr, angleX: number, angleY: number, angleZ: number): number {
    buildRotationMatrix(m, angleX, angleY, angleZ);
    return 0;
}
export function multiplyMatrix3x3Far(A: CPtr, B: CPtr, R: CPtr): number {
    const a: number[] = [], b: number[] = [];
    for (let i = 0; i < 9; i++) {
        a.push(peek_i16(A, i * 2));
        b.push(peek_i16(B, i * 2));
    }
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            const acc = imul16(a[row * 3], b[col]) * 2 + imul16(a[row * 3 + 1], b[3 + col]) * 2 + imul16(a[row * 3 + 2], b[6 + col]) * 2;
            poke_i16(R, (row * 3 + col) * 2, hi16(acc));
        }
    }
    return 0;
}

/** LOD thresholds the rasterizer compares object distance against (colorLut+0x10). */
export function lodThresholds(): number[] {
    const t: number[] = [];
    for (let i = 0; i < 8; i++) t.push(peek_i16(D.colorLut, 0x10 + i * 2));
    return t;
}
export function selectBody(node: ShapeNode, distance: number): ShapeBody {
    return selectLod(node, distance >> D.g_extraScaleShift, lodThresholds());
}

// ---------------------------------------------------------------- scene recording
/** Called from setup3DTransform (via setupViewport/setViewRotation): start a scene. */
export function beginScene(viewParams: CPtr, angleX: number, angleY: number, angleZ: number, renderScene: boolean) {
    const top = peek_i16(viewParams, 7 * 2), bottom = peek_i16(viewParams, 8 * 2);
    const left = peek_i16(viewParams, 9 * 2), right = peek_i16(viewParams, 10 * 2);
    host.current = {
        page: peek_i16(viewParams, 0) & 0xf,
        left, top, right, bottom,
        centerY: top + D.g_viewCenterY,
        angleX, angleY, angleZ,
        terrain: null,
        sky: false,
        skyColor: peek_i16(viewParams, 2 * 2) & 0xff,
        objects: [],
        main: renderScene,
        scaleShift: D.g_extraScaleShift,
        colorLut: Array.from(D.colorLut.subarray(0, 16))
    };
}

/** projectSceneObject(model, yaw, pitch, roll, x, y, z): positions relative to g_viewPos. */
export function projectSceneObject(model: CPtr, yaw: number, pitch: number, roll: number, x: number, y: number, z: number): number {
    const s = host.current;
    if (!s) return 0;
    const offset = typeof model === 'number' ? model : modelOffset(model);
    s.objects.push({
        offset,
        x: i16(x) - D.g_viewPosX,
        y: i16(y) - D.g_viewPosY,
        z: i16(z) - D.g_viewPosZ,
        yaw: i16(yaw), pitch: i16(pitch), roll: i16(roll),
        scale: host.objScale,
        lod: D.g_curLod
    });
    return 0;
}
/** Byte offset of a pointer into g_world3dData. */
export function modelOffset(p: CPtr): number {
    if (ArrayBuffer.isView(p)) return p.byteOffset;
    return 0;
}

/** renderSortedListFar: the scene is complete; hand it to the host renderer and mark its page area. */
export function renderSortedListFar(): number {
    const s = host.current;
    host.current = null;
    if (!s) return 0;
    if (s.main || s.objects.length) {
        host.scenes.push(s);
        gfx.setLayer(s.page, s.left, s.top, s.right, s.bottom, s.main ? 0 : 2);
    }
    return 0;
}

/** The tile terrain of the main view (projectObjects): rendered by the host's world renderer. */
export function recordTerrain(heading: number, rangeGate: number, x: number, y: number, z: number) {
    const s = host.current;
    if (s) s.terrain = { x, y, z, heading, rangeGate };
}
/** drawProjectionSphere: sky and ground background. */
export function recordSky(skyColor: number) {
    const s = host.current;
    if (s) {
        s.sky = true;
        s.skyColor = skyColor & 0xff;
    }
}
export type { Scene3D };

// ---------------------------------------------------------------- unused rasterizer entry points
export const transformModelVerticesFar = () => 0;
export const resetScanlineSpans = () => 0;
export const flushSpanDirtyRect = () => 0;
export const advanceModelPointerLod = () => 0;
export const drawModelDisplayList = () => 0;
export const projectModelEdgesFar = () => 0;
export const rotatePoint3dFar = () => 0;
/** clipAndRasterizeEdge: line from (g_lineX1,g_lineY1) to (g_lineX2,g_lineY2) clipped to the viewport (drawVectorShape). */
export function clipAndRasterizeEdge(): number {
    gfx.drawLineClipped(D.g_lineX1, D.g_lineY1, D.g_lineX2, D.g_lineY2, D.g_clipMaxX, D.g_clipMaxY);
    return 0;
}

// ---------------------------------------------------------------- tac map ground tiles
/**
 * drawMapTileObject for one ground object: the flat polygons whose plane faces
 * up, filled in display-list order, vertices scaled by >> g_tileZoomShift around
 * (screenX, screenY) with the 3:4 aspect squeeze.
 */
export function drawMapTileObject(offset: number, screenX: number, screenY: number) {
    const shape = worldShapes()?.shapeAt(offset);
    if (!shape) return;
    if (host.relief && isReliefShape(shape)) return; // the height field decides (testWorldPosVisible)
    D.g_objDistance = 0;
    const body = selectBody(shape.root, 0);
    if (D.g_curLod >= 3 && ((body.sortFlag ? 0x40 : 0) !== D.g_modelEvenOddBit)) return;
    const cx = D.g_viewCenterX, cy = D.g_viewCenterY, zs = D.g_tileZoomShift;
    const shade = D.g_objShade;
    if (body.kind === 'point') {
        gfx.setColor(body.color);
        gfx.drawLineClipped(screenX + cx, -screenY + cy, screenX + cx, -screenY + cy, D.g_clipMaxX, D.g_clipMaxY);
        return;
    }
    if (body.kind !== 'mesh') return;
    // sign mask: plane visible from above when its normal's up component is >= 0
    let mask = 0;
    body.planes.forEach((p, i) => {
        if (p.nz >= 0) mask |= 1 << i;
    });
    const vx = body.vertices.map(v => (v.x >> zs) + screenX + cx);
    const vy = body.vertices.map(v => {
        const y = (v.y >> zs) + screenY;
        return -(y - (y >> 2)) + cy;
    });
    const lut = D.colorLut;
    const drawPrim = (p: any) => {
        if (p.type === 'face') {
            if (!(mask & (1 << p.planeBit))) return;
            if (p.color === 0xff) return; // renderPrimitiveCommand: colour 0xff = no fill
            // span fill between the face's edges, whatever their order and direction
            const xa: number[] = [], ya: number[] = [], xb: number[] = [], yb: number[] = [];
            for (const e of p.edges) {
                const ed = body.edges[e];
                if (!ed) continue;
                xa.push(vx[ed.a]); ya.push(vy[ed.a]);
                xb.push(vx[ed.b]); yb.push(vy[ed.b]);
            }
            gfx.setColor((lut[p.color] + shade) & 0xff);
            if (xa.length >= 2) gfx.fillEdges(xa, ya, xb, yb, xa.length, D.g_clipMaxX, D.g_clipMaxY);
            else if (xa.length === 1) gfx.drawLineClipped(xa[0], ya[0], xb[0], yb[0], D.g_clipMaxX, D.g_clipMaxY);
        } else {
            if (p.mask && !(p.mask & mask)) return;
            const ed = body.edges[p.edge];
            if (!ed) return;
            gfx.setColor((lut[p.color] + shade) & 0xff);
            gfx.drawLineClipped(vx[ed.a], vy[ed.a], vx[ed.b], vy[ed.b], D.g_clipMaxX, D.g_clipMaxY);
        }
    };
    if (Array.isArray(body.prims)) body.prims.forEach(drawPrim);
    else for (const ai of orderRuns(body.prims.tree, body.planes.length, mask)) body.prims.runs[ai]?.forEach(drawPrim);
}

/**
 * drawNearestTileObject's rotatePoint3d test: g_posVisibleFlag++ when the eye
 * is inside the nearest ground object's solid (every plane faces away).
 */
export function testInsideSolid(offset: number, relX: number, relY: number, relZ: number) {
    const shape = worldShapes()?.shapeAt(offset);
    if (!shape) return;
    if (host.relief && isReliefShape(shape)) return; // the height field decides (testWorldPosVisible)
    D.g_objDistance = 0;
    const body = selectBody(shape.root, 0);
    if (!body.sortFlag || body.kind !== 'mesh') return;
    const cnt = body.planes.length;
    let flipped = 0;
    for (const p of body.planes) {
        const dot = imul16(p.nx, -relX) + imul16(p.ny, -relY) + imul16(p.nz, -relZ);
        if (dot < p.threshold) flipped++;
    }
    if (cnt >= 4 && flipped === cnt) D.g_posVisibleFlag = D.g_posVisibleFlag + 1;
}
