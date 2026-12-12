/**
 * Per-frame scene assembly, ported from eg3dproj.c projectObjects and the
 * eg3drast.c object pipeline (transformAndCullObject, projectSceneObject,
 * insertSortedObject, renderSortedListFar).
 *
 * Draw order matches the original painter's algorithm: background, then ground
 * objects drawn immediately in enumeration order (coarse LOD first), then all
 * other objects sorted far to near. No depth buffer is used.
 */
import * as THREE from 'three';
import { COLOR_LUT_INIT, DIR_GRID_OFFSETS } from '../data/tables.generated';
import { orderRuns, primVisible, selectLod, visiblePlaneMask, type MeshBody, type Shape, type ShapeBody, type ShapeNode } from '../model/shape';
import { LOD_SCALE, NEIGHBOR_X, NEIGHBOR_Y, TerrainGrid, scaleCoordToLod } from '../world/terrain';
import { createShapeMaterial, createSkyMaterial, PaletteTexture } from './materials';
import { boxDistance, buildReliefLeaf, reliefLeaves } from './reliefMesh';
import type { Relief, ReliefSolid } from '../world/relief';
import { clipRiverBody, isRiverLineBody, isRiverPolygonBody, RIVER_COLOR_F15 } from './rivers';
import { coarseGridShapes, isRoadBody, ROAD_PIECE, ROAD_WIDTH, widenRoadBody } from './roads';
import type { BodyGeometry } from './shapeGeometry';
import type { ShapeLibrary } from './shapeLibrary';

const OVERLAY_BASE_X = [2, 44, 172, 344, 685, 1368, 2736, 5472, 2, 30, 117, 233, 465, 929, 1857, 3714];
const OVERLAY_BASE_Y = [3, 50, 197, 394, 786, 1570, 3139, 6278, 2, 26, 101, 202, 403, 805, 1609, 3217,
    4, 83, 325, 650, 1297, 2590, 5179, 10358, 2, 31, 120, 240, 478, 955, 1910, 3820];
/** colorLut+0x30: per render mode, how far behind the viewer an object origin may be. */
const NEAR_LIMIT = [-1, -23, -91, -182, -363, -725, -1450, -2900];

const ANGLE_TO_RAD = (Math.PI * 2) / 65536;
const toInt16 = (v: number) => ((v & 0xffff) ^ 0x8000) - 0x8000;

export interface ViewState {
    /** World position: x east, y north (0..0x100000), z compressed altitude. */
    x: number;
    y: number;
    z: number;
    heading: number; // 16-bit angles
    pitch: number;
    roll: number;
}

export interface DynamicObject {
    lib: ShapeLibrary;
    shape: number;
    x: number;
    y: number;
    z: number;
    heading: number;
    pitch: number;
    roll: number;
    /** LOD units (world units per model unit). */
    scale: number;
}

/** An object placed relative to the eye (the original's projectSceneObject), in world units. */
export interface RelativeObject {
    shape: Shape;
    lib: ShapeLibrary;
    x: number;
    y: number;
    z: number;
    heading: number;
    pitch: number;
    roll: number;
    /** World units per model unit. */
    scale: number;
}

export interface RenderOptions {
    /** Draw the tile terrain around the eye (projectObjects). Default true. */
    terrain?: boolean;
    /** Draw the sky/ground background. Default true. */
    sky?: boolean;
    /** Background colour (palette index) when the sky is off. */
    clearIndex?: number;
    relative?: RelativeObject[];
    /** Draw over the target's current contents (inset views). */
    keepTarget?: boolean;
}

export interface RenderSettings {
    detail: number; // 0..3
    hudVisible: boolean;
    sortLimit: number; // original: 35
    night: boolean;
}

interface DrawCmd {
    geo: BodyGeometry;
    index: THREE.BufferAttribute;
    pos: THREE.Vector3; // camera-relative, three.js space
    scale: number;
    quat: THREE.Quaternion | null;
    maskLo: number;
    maskHi: number;
    shade: number;
    depth: number; // world units, for sorting
    /** Relief: the leaves drawn in this command's place, with depth testing among themselves. */
    subs?: DrawCmd[];
    /** Relief leaf: depth range of its solid; the first leaf of a solid clears the depth buffer. */
    depthRange?: [number, number];
    clearDepth?: boolean;
}

export class WorldRenderer {
    readonly scene = new THREE.Scene();
    readonly camera = new THREE.PerspectiveCamera();
    readonly palette = new PaletteTexture();
    readonly colorLut = new Uint8Array(256);
    private readonly material: THREE.ShaderMaterial;
    private readonly reliefMaterial: THREE.ShaderMaterial;
    /**
     * Not in the original: mountains and hills drawn as a rough height field (world/relief.ts);
     * null draws the original solids.
     */
    relief: Relief | null = null;
    private readonly reliefGeo = new Map<string, { geo: BodyGeometry | null; used: boolean }>();
    private reliefView: ViewState | null = null;
    private readonly skyMaterial: THREE.ShaderMaterial;
    private readonly sky: THREE.Mesh;
    private readonly pool: THREE.Mesh[] = [];
    private readonly orderedIndexCache = new WeakMap<BodyGeometry, Map<string, THREE.BufferAttribute>>();
    private cmds: DrawCmd[] = [];
    private sorted: DrawCmd[] = [];
    readonly lodThresholds = new Int32Array(8);
    /** g_extraScaleShift of the scene being drawn: magnifies the view and scales LOD distances down. */
    scaleShift = 0;
    private maxDistance = 0;
    /** g_spinAngle: replaces the angle of a body's spin slot (rotating radar dishes). */
    spinAngle = 0;
    /**
     * Replacement shape for tile object `sub` of tile type `cell` (a destroyed bridge, building...),
     * or null to draw the file's shape. The game marks such objects with bit 7 of the shape byte in
     * its own copy of the tile data (eg3dmap addTileEntry), not in `terrain.tiles`.
     */
    tileShape: ((lod: number, cell: number, sub: number, tileX: number, tileY: number) => Shape | null) | null = null;
    /** g_posVisibleFlag: objects whose planes all face away from the eye during the last render. */
    insideSolid = 0;
    /** Not in the original: draw the road networks as strips ROAD_WIDTH wide under their lines (roads.ts). */
    wideRoads = false;
    /** No river lines of the LOD 2/3 grids over the LOD 1 river polygons (render/rivers.ts). */
    cleanRivers = false;
    private riverRects: number[][] = [];
    private riverKey = '';
    private readonly riverPolyShape = new Map<number, boolean>();
    /** Clipped river bodies by shape body, place and river tiles; dropped when not used in a frame. */
    private readonly riverBodies = new Map<string, { body: ShapeBody; used: boolean }>();
    private readonly bodyIds = new WeakMap<ShapeBody, number>();
    private nextBodyId = 0;
    private readonly layerEye = [0, 0];
    private roadCandidates: Set<number> | null = null;
    private readonly roadBodies = new Map<ShapeBody, (ShapeBody | null)[]>();
    /** The exact eye minus the LOD grid's rounded one, in its units: roads are placed from the exact eye (no jumps in width). */
    private readonly roadShift = [0, 0, 0];

    // camera basis in three.js space
    private readonly right = new THREE.Vector3();
    private readonly up = new THREE.Vector3();
    private readonly fwd = new THREE.Vector3();

    constructor(
        readonly world: ShapeLibrary,
        readonly terrain: TerrainGrid,
        readonly resolution: THREE.Vector2,
        readonly near = 0.5
    ) {
        this.colorLut.set(COLOR_LUT_INIT);
        this.material = createShapeMaterial(this.palette, resolution, near);
        this.reliefMaterial = createShapeMaterial(this.palette, resolution, near, true);
        this.skyMaterial = createSkyMaterial(this.palette, resolution);
        this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMaterial);
        this.sky.frustumCulled = false;
        this.sky.renderOrder = -1;
        this.scene.add(this.sky);
        this.camera.matrixAutoUpdate = false;
    }

    /** setupLodDistances + loadColorPalette + setupDac. */
    configure(settings: RenderSettings, palette: Uint8Array, colorRemap: ArrayLike<number>) {
        const d = Math.min(settings.detail, 2);
        for (let i = 0; i < 6; i++) this.lodThresholds[i] = 0x20 << (i + d);
        this.lodThresholds[6] = 0x2000;
        this.lodThresholds[7] = 0x4000;
        this.maxDistance = d * 0xd05 + 0xd05;
        this.rgbPalette = palette;
        for (let i = 0; i < 16; i++) this.colorLut[i] = colorRemap[i];
        this.palette.set(palette, this.colorLut);
    }

    private rgbPalette: Uint8Array | null = null;

    /** colorLut[0..15], the 16 shape colours to palette indices (loadColorPalette). */
    setColorRemap(colorRemap: ArrayLike<number>) {
        let same = true;
        for (let i = 0; i < 16; i++) {
            if (this.colorLut[i] !== colorRemap[i]) same = false;
            this.colorLut[i] = colorRemap[i];
        }
        if (!same && this.rgbPalette) this.palette.set(this.rgbPalette, this.colorLut);
    }

    /**
     * Projection matching the original: 256 px horizontal and 192 px vertical focal
     * length at 320x200, view centre (159, centerY).
     */
    setProjection(width: number, height: number, centerY: number, centerX = 159) {
        const k = width / 320;
        const z = 1 << this.scaleShift; // projectVertexToScreen: depth >> g_extraScaleShift
        const fx = 256 * k * z, fy = 192 * k * z;
        const cx = centerX * k, cy = centerY * k;
        const n = this.near, f = 4e6;
        const m = new THREE.Matrix4();
        m.set(
            (2 * fx) / width, 0, -((2 * (cx + 0.5)) / width - 1), 0,
            0, (2 * fy) / height, -(1 - (2 * (cy + 0.5)) / height), 0,
            0, 0, -(f + n) / (f - n), (-2 * f * n) / (f - n),
            0, 0, -1, 0
        );
        this.camera.projectionMatrix.copy(m);
        this.camera.projectionMatrixInverse.copy(m).invert();
    }

    render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, view: ViewState, settings: RenderSettings, dynamic: DynamicObject[], opts: RenderOptions = {}) {
        this.updateCamera(view);
        this.cmds = [];
        this.sorted = [];
        this.insideSolid = 0;

        const su = this.skyMaterial.uniforms;
        su.uInvProj.value.copy(this.camera.projectionMatrixInverse);
        su.uCamWorld.value.copy(this.camera.matrixWorld);
        su.uAltitude.value = view.z;
        su.uBanded.value = settings.detail >= 3 ? 1 : 0;
        su.uSkyIndex.value = this.colorLut[3];
        su.uGroundIndex.value = this.world.byteAt(47);

        this.sky.visible = opts.sky !== false;
        this.reliefView = view;
        if (opts.terrain !== false) {
            for (const r of this.reliefGeo.values()) r.used = false;
            this.projectObjects(view, settings);
            for (const [k, r] of this.reliefGeo) {
                if (r.used) continue;
                r.geo?.geometry.dispose();
                this.reliefGeo.delete(k);
            }
        }
        for (const d of dynamic) this.addDynamic(view, d, settings);
        for (const r of opts.relative ?? []) this.addRelative(r, settings);

        // the sorted list keeps at most `sortLimit` objects, dropping the farthest
        this.sorted.sort((a, b) => b.depth - a.depth);
        if (this.sorted.length > settings.sortLimit) this.sorted.splice(0, this.sorted.length - settings.sortLimit);
        const all = this.cmds.concat(this.sorted).flatMap(c => c.subs ?? [c]);

        for (const m of this.pool) m.visible = false;
        for (let i = 0; i < all.length; i++) {
            const mesh = this.mesh(i);
            const c = all[i];
            const g = mesh.geometry;
            g.attributes = c.geo.geometry.attributes;
            g.setIndex(c.index);
            mesh.position.copy(c.pos);
            mesh.scale.setScalar(c.scale);
            if (c.quat) mesh.quaternion.copy(c.quat);
            else mesh.quaternion.identity();
            mesh.updateMatrix();
            mesh.renderOrder = i;
            mesh.material = c.depthRange ? this.reliefMaterial : this.material;
            mesh.visible = true;
            mesh.userData.cmd = c;
        }
        renderer.setRenderTarget(target);
        const autoClear = renderer.autoClear;
        if (opts.keepTarget) {
            renderer.autoClear = false;
        } else if (opts.sky === false) {
            renderer.setClearColor(this.palette.rgb(opts.clearIndex ?? 0), 1);
            renderer.clear();
        }
        renderer.render(this.scene, this.camera);
        renderer.autoClear = autoClear;
    }

    private mesh(i: number): THREE.Mesh {
        let m = this.pool[i];
        if (!m) {
            m = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
            m.frustumCulled = false;
            m.matrixAutoUpdate = false;
            m.onBeforeRender = renderer => {
                const c = m.userData.cmd as DrawCmd;
                const mat = c.depthRange ? this.reliefMaterial : this.material;
                const u = mat.uniforms;
                u.uMaskLo.value = c.maskLo;
                u.uMaskHi.value = c.maskHi;
                u.uShade.value = c.shade;
                u.uLodScale.value = c.scale;
                if (c.depthRange) u.uDepthRange.value.set(c.depthRange[0], c.depthRange[1]);
                mat.uniformsNeedUpdate = true;
                if (c.clearDepth) {
                    renderer.state.buffers.depth.setMask(true);
                    renderer.clearDepth();
                }
            };
            this.pool[i] = m;
            this.scene.add(m);
        }
        return m;
    }

    private updateCamera(v: ViewState) {
        const e = new THREE.Euler(v.pitch * ANGLE_TO_RAD, -v.heading * ANGLE_TO_RAD, -v.roll * ANGLE_TO_RAD, 'YXZ');
        this.camera.quaternion.setFromEuler(e);
        this.camera.position.set(0, 0, 0);
        this.camera.updateMatrix();
        this.camera.updateMatrixWorld(true);
        this.right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
        this.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
        this.fwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    }

    /** transformAndCullObject: returns the LOD distance metric, or -1 if culled. rel* in LOD units (x east, y north, z up). */
    private cull(rx: number, ry: number, rz: number, renderMode: number, hud: boolean): { dist: number; depth: number } | null {
        // three.js space: (x, z, -y)
        const depth = rx * this.fwd.x + rz * this.fwd.y - ry * this.fwd.z;
        const side = rx * this.right.x + rz * this.right.y - ry * this.right.z;
        const vert = rx * this.up.x + rz * this.up.y - ry * this.up.z;
        const rm = renderMode & 7;
        if (depth > this.maxDistance) return null;
        if (depth < NEAR_LIMIT[rm]) return null;
        const ad = Math.abs(depth);
        let sx = (ad + OVERLAY_BASE_X[rm]) / 2;
        sx = sx / 4 + sx;
        if (Math.abs(side) > sx) return null;
        const ax = (ad + OVERLAY_BASE_Y[rm + (hud ? 16 : 0)]) / 2;
        const bound = hud ? (ax / 8 + ax) / 2 : ax;
        if (Math.abs(vert) > bound) return null;
        const dist = (Math.abs(side) + Math.abs(vert)) / 4 + ad;
        if (dist > this.maxDistance) return null;
        return { dist, depth };
    }

    private projectObjects(view: ViewState, settings: RenderSettings) {
        const dirSector = ((view.heading + 0x1000) & 0xffff) >> 13;
        this.findRiverTiles(view, settings, dirSector);
        for (const r of this.riverBodies.values()) r.used = false;
        try {
            this.projectLayers(view, settings, dirSector);
        } finally {
            for (const [k, r] of this.riverBodies) {
                if (r.used) continue;
                this.world.release(r.body);
                this.riverBodies.delete(k);
            }
        }
    }

    /** The grid's tile pick as projectLayers makes it (sample s of LOD lod). */
    private gridOffset(view: ViewState, settings: RenderSettings, dirSector: number, lod: number, s: number): [number, number] {
        const highSamples = lod === 4 && settings.detail >= 2;
        if (highSamples || toInt16(view.pitch) >= -0x2aab) return [DIR_GRID_OFFSETS[s + 9 * dirSector], DIR_GRID_OFFSETS[s + 9 * ((dirSector + 2) & 7)]];
        return [NEIGHBOR_X[s], NEIGHBOR_Y[s]];
    }

    /** Not in the original: this frame's LOD 1 tiles that hold a river polygon, as world rectangles. */
    private findRiverTiles(view: ViewState, settings: RenderSettings, dirSector: number) {
        const rects: number[][] = [];
        if (this.cleanRivers && scaleCoordToLod(1, view.z) < 0x7fff) {
            const sx = scaleCoordToLod(1, view.x), sy = scaleCoordToLod(1, view.y);
            const tileX = Math.floor(sx / 0x1000), tileY = Math.floor(sy / 0x1000);
            for (let s = 0; s < 9; s++) {
                if (settings.detail < 2 && s < 4) continue;
                const [gx, gy] = this.gridOffset(view, settings, dirSector, 1, s);
                const cell = this.terrain.cell(1, tileX + gx, tileY + gy);
                if (cell === -1) continue;
                const objs = this.terrain.tiles[1]?.[cell];
                if (!objs?.some(o => this.isRiverPolygonShape(o.shape & 0x7f))) continue;
                const x0 = (tileX + gx) * 0x1000 * LOD_SCALE[1], y0 = (tileY + gy) * 0x1000 * LOD_SCALE[1];
                rects.push([x0, x0 + 0x1000 * LOD_SCALE[1], y0, y0 + 0x1000 * LOD_SCALE[1]]);
            }
        }
        this.riverRects = rects;
        this.riverKey = rects.map(r => r[0] + ',' + r[2]).join(';');
    }

    private isRiverPolygonShape(index: number): boolean {
        let v = this.riverPolyShape.get(index);
        if (v === undefined) {
            const shape = this.world.shape(index);
            const leaves = (n: ShapeNode): ShapeBody[] => (n.kind === 'lod' ? [...leaves(n.near), ...leaves(n.far)] : [n]);
            v = !!shape && leaves(shape.root).some(b => isRiverPolygonBody(b, RIVER_COLOR_F15));
            this.riverPolyShape.set(index, v);
        }
        return v;
    }

    /** A river line body clipped to outside this frame's river tiles (null: nothing left). */
    private riverBody(body: ShapeBody & MeshBody, lod: number, rx: number, ry: number): ShapeBody | null {
        let id = this.bodyIds.get(body);
        if (id === undefined) this.bodyIds.set(body, (id = this.nextBodyId++));
        const ox = this.layerEye[0] + rx, oy = this.layerEye[1] + ry;
        const key = `${id}|${lod}|${ox}|${oy}|${this.riverKey}`;
        let r = this.riverBodies.get(key);
        if (!r) {
            const clipped = clipRiverBody(body, ox, oy, LOD_SCALE[lod], this.riverRects);
            r = { body: { ...clipped, sortFlag: body.sortFlag, spinSlot: body.spinSlot }, used: true };
            this.riverBodies.set(key, r);
        }
        r.used = true;
        return ((r.body as MeshBody).prims as unknown[]).length ? r.body : null;
    }

    private projectLayers(view: ViewState, settings: RenderSettings, dirSector: number) {
        for (let lod = settings.detail !== 0 ? 4 : 3; lod >= 1; lod--) {
            const sx = scaleCoordToLod(lod, view.x);
            const sy = scaleCoordToLod(lod, view.y);
            const sz = scaleCoordToLod(lod, view.z);
            if (sz >= 0x7fff) continue;
            const localZ = Math.max(2, sz);
            const tileX = Math.floor(sx / 0x1000), fracX = sx - tileX * 0x1000;
            const tileY = Math.floor(sy / 0x1000), fracY = sy - tileY * 0x1000;
            const scale = LOD_SCALE[lod];
            this.roadShift[0] = view.x / scale - sx;
            this.roadShift[1] = view.y / scale - sy;
            this.roadShift[2] = Math.max(2, view.z / scale) - localZ;
            this.layerEye[0] = sx;
            this.layerEye[1] = sy;
            // Each LOD is rendered from its own rounded viewer position; place
            // objects relative to that so coarse terrain lines up as in the original.
            const highSamples = lod === 4 && settings.detail >= 2;
            const samples = highSamples ? 15 : 9;
            for (let s = 0; s < samples; s++) {
                let gx: number, gy: number;
                if (highSamples || toInt16(view.pitch) >= -0x2aab) {
                    gx = DIR_GRID_OFFSETS[s + 9 * dirSector];
                    gy = DIR_GRID_OFFSETS[s + 9 * ((dirSector + 2) & 7)];
                } else {
                    gx = NEIGHBOR_X[s];
                    gy = NEIGHBOR_Y[s];
                }
                if (!highSamples && lod !== 4 && settings.detail < 2 && s < 4) continue;
                const localX = fracX - gx * 0x1000 - 0x800;
                const localY = fracY - gy * 0x1000 - 0x800;
                if (highSamples && !this.cull(-localX, -localY, -localZ, 7, settings.hudVisible)) continue;
                const cell = this.terrain.cell(lod, tileX + gx, tileY + gy);
                if (cell === -1) continue;
                const objs = this.terrain.tiles[lod]?.[cell];
                if (!objs) continue;
                if (s >= 4 || settings.detail >= 2) {
                    objs.forEach((o, k) => {
                        const sh = this.tileShape ? this.tileShape(lod, cell, k, tileX + gx, tileY + gy) : null;
                        this.addTileObject(sh ?? o.shape & 0x7f, o.x - localX, o.y - localY, o.z - localZ, o.z === 0, scale, settings, lod);
                    });
                } else if (lod === 4 && objs.length > 0) {
                    const o = objs[0];
                    this.addTileObject(o.shape & 0x7f, o.x - localX, o.y - localY, o.z - localZ, o.z === 0, scale, settings, lod);
                }
            }
        }
    }

    /**
     * projectSceneObject for an unrotated terrain object; rel* in LOD units. Objects
     * standing at z = 0 without the sort flag are drawn immediately (ground layer).
     */
    private addTileObject(shapeRef: number | Shape, rx: number, ry: number, rz: number, onGround: boolean, scale: number, settings: RenderSettings, lod: number) {
        if (this.relief && typeof shapeRef === 'number' && lod >= 2) {
            const solid = this.relief.solidAt(lod, this.layerEye[0] + rx, this.layerEye[1] + ry);
            if (solid) {
                this.addRelief(solid);
                return;
            }
        }
        const shape = typeof shapeRef === 'number' ? this.world.shape(shapeRef) : shapeRef;
        if (!shape) return;
        const c = this.cull(rx, ry, rz, shape.renderMode, settings.hudVisible);
        if (!c) return;
        let body = selectLod(shape.root, c.dist >> this.scaleShift, this.lodThresholds);
        if (this.wideRoads && typeof shapeRef === 'number') {
            const wide = this.roadBody(shapeRef, body, lod);
            if (wide !== body) {
                body = wide;
                rx -= this.roadShift[0];
                ry -= this.roadShift[1];
                rz -= this.roadShift[2];
            }
        }
        if (lod >= 2 && this.riverRects.length && isRiverLineBody(body, RIVER_COLOR_F15)) {
            const clipped = this.riverBody(body, lod, rx, ry);
            if (!clipped) return;
            body = clipped;
        }
        const cmd = this.makeCmd(this.world, body, rx, ry, rz, scale, this.orientation(body, 0, 0, 0), c.depth);
        if (!cmd) return;
        if (!body.sortFlag && onGround) this.cmds.push(cmd);
        else this.sorted.push(cmd);
    }

    /**
     * Not in the original: a relief solid as the leaves of its height field, sorted with the
     * other objects by its origin like the solid it replaces.
     */
    private addRelief(s: ReliefSolid) {
        const v = this.reliefView;
        if (!v || !this.relief) return;
        const ex = v.x, ey = v.y, ez = v.z;
        const subs: DrawCmd[] = [];
        let near = Infinity, far = 0;
        for (const leaf of reliefLeaves(s, ex, ey, ez)) {
            const key = `${s.id}|${leaf.x}|${leaf.y}|${leaf.size}`;
            let r = this.reliefGeo.get(key);
            if (!r) this.reliefGeo.set(key, (r = { geo: buildReliefLeaf(this.relief, s, leaf), used: true }));
            r.used = true;
            if (!r.geo) continue;
            const rx = leaf.x - ex, ry = leaf.y - ey, rz = -ez;
            // whole leaf behind the eye?
            const hs = leaf.size / 2, rad = Math.hypot(hs, hs, s.top);
            const cx = rx + hs, cy = ry + hs, cz = rz + s.top / 2;
            const depth = cx * this.fwd.x + cz * this.fwd.y - cy * this.fwd.z;
            if (depth < -rad) continue;
            near = Math.min(near, boxDistance(leaf.x, leaf.y, leaf.size, 0, s.top * 1.3, ex, ey, ez));
            far = Math.max(far, Math.hypot(Math.max(Math.abs(rx), Math.abs(rx + leaf.size)), Math.max(Math.abs(ry), Math.abs(ry + leaf.size)), Math.max(Math.abs(rz), Math.abs(rz + s.top * 1.3))));
            const band = Math.min(7, Math.max(0, Math.floor(depth / LOD_SCALE[s.lod] / 256) >> 1));
            subs.push({
                geo: r.geo,
                index: r.geo.fullIndex,
                pos: new THREE.Vector3(rx, rz, -ry),
                scale: 1,
                quat: null,
                maskLo: 0xffff,
                maskHi: 0xffff,
                shade: 0x80 + band * 16,
                depth
            });
        }
        if (subs.length === 0) return;
        const range: [number, number] = [Math.max(0.5, near * 0.8), far * 1.2 + 10];
        for (const c of subs) c.depthRange = range;
        subs[0].clearDepth = true;
        const ox = s.x - ex, oy = s.y - ey;
        const depth = ox * this.fwd.x - ez * this.fwd.y - oy * this.fwd.z;
        this.sorted.push({ ...subs[0], depth, subs });
    }

    /** The widened body of a road network shape (cached per LOD grid, whose unit sets the width), else `body`. */
    private roadBody(index: number, body: ShapeBody, lod: number): ShapeBody {
        if (body.kind !== 'mesh') return body;
        this.roadCandidates ??= coarseGridShapes(this.terrain.tiles);
        if (!this.roadCandidates.has(index)) return body;
        let perLod = this.roadBodies.get(body);
        if (!perLod) {
            perLod = [];
            this.roadBodies.set(body, perLod);
        }
        let wide = perLod[lod];
        if (wide === undefined) {
            wide = isRoadBody(body) ? { ...widenRoadBody(body, ROAD_WIDTH / 2 / LOD_SCALE[lod], ROAD_PIECE / LOD_SCALE[lod]), sortFlag: body.sortFlag, spinSlot: body.spinSlot } : null;
            perLod[lod] = wide;
        }
        return wide ?? body;
    }

    private addDynamic(view: ViewState, d: DynamicObject, settings: RenderSettings) {
        const shape = d.lib.shape(d.shape);
        if (!shape) return;
        const rx = (d.x - view.x) / d.scale;
        const ry = (d.y - view.y) / d.scale;
        const rz = (d.z - view.z) / d.scale;
        const c = this.cull(rx, ry, rz, shape.renderMode, settings.hudVisible);
        if (!c) return;
        const body = selectLod(shape.root, c.dist >> this.scaleShift, this.lodThresholds);
        const q = this.orientation(body, d.heading, d.pitch, d.roll) ?? new THREE.Quaternion();
        const cmd = this.makeCmd(d.lib, body, rx, ry, rz, d.scale, q, c.depth);
        if (cmd) this.sorted.push(cmd);
    }

    private addRelative(r: RelativeObject, settings: RenderSettings) {
        const rx = r.x / r.scale, ry = r.y / r.scale, rz = r.z / r.scale;
        const c = this.cull(rx, ry, rz, r.shape.renderMode, settings.hudVisible);
        if (!c) return;
        const body = selectLod(r.shape.root, c.dist >> this.scaleShift, this.lodThresholds);
        const cmd = this.makeCmd(r.lib, body, rx, ry, rz, r.scale, this.orientation(body, r.heading, r.pitch, r.roll), c.depth);
        if (cmd) this.sorted.push(cmd);
    }

    /**
     * The object's rotation, or null for none. projectSceneObject: a body opening with
     * 0x60|slot takes g_spinAngle as its angle of that slot (1 yaw, 2 pitch, 3 roll).
     * Yaw is stored here as heading = -yaw, as the callers pass it.
     */
    private orientation(body: ShapeBody, heading: number, pitch: number, roll: number): THREE.Quaternion | null {
        if (body.spinSlot === 1) heading = -this.spinAngle;
        else if (body.spinSlot === 2) pitch = this.spinAngle;
        else if (body.spinSlot === 3) roll = this.spinAngle;
        if (!heading && !pitch && !roll) return null;
        return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * ANGLE_TO_RAD, -heading * ANGLE_TO_RAD, -roll * ANGLE_TO_RAD, 'YXZ'));
    }

    private makeCmd(lib: ShapeLibrary, body: ShapeBody, rx: number, ry: number, rz: number, scale: number, quat: THREE.Quaternion | null, depthLod: number): DrawCmd | null {
        const geo = lib.geometry(body);
        if (geo.empty) return null;
        let mask = 0xffffffff;
        let index = geo.fullIndex;
        if (body.kind === 'mesh') {
            // viewer relative to the object, in the object's model space
            let vx = -rx, vy = -ry, vz = -rz;
            if (quat) {
                const v = new THREE.Vector3(vx, vz, -vy).applyQuaternion(quat.clone().invert());
                vx = v.x;
                vy = -v.z;
                vz = v.y;
            }
            mask = visiblePlaneMask(body.planes, vx, vy, vz);
            // rotatePoint3d: the eye is inside a solid when every plane faces away
            const n = body.planes.length;
            if (n >= 4 && (n >= 32 ? mask === 0 : (mask & ((1 << n) - 1)) === 0)) this.insideSolid++;
            if (geo.runRanges && !Array.isArray(body.prims)) {
                index = this.orderedIndex(geo, body, mask);
            }
        }
        const depthWorld = depthLod * scale;
        // processSceneObject: haze band from the object's depth in its own LOD units
        const h = Math.floor(depthLod / 256);
        const band = h < 0 ? 0 : Math.min(7, h >> 1);
        return {
            geo,
            index,
            pos: new THREE.Vector3(rx * scale, rz * scale, -ry * scale),
            scale,
            quat,
            maskLo: mask & 0xffff,
            maskHi: (mask >>> 16) & 0xffff,
            shade: 0x80 + band * 16,
            depth: depthWorld
        };
    }

    private orderedIndex(geo: BodyGeometry, body: ShapeBody & { kind: 'mesh' }, mask: number): THREE.BufferAttribute {
        const prims = body.prims;
        if (Array.isArray(prims) || !geo.runRanges) return geo.fullIndex;
        const order = orderRuns(prims.tree, body.planes.length, mask);
        const key = order.join(',') + ':' + mask.toString(16);
        let cache = this.orderedIndexCache.get(geo);
        if (!cache) {
            cache = new Map();
            this.orderedIndexCache.set(geo, cache);
        }
        let attr = cache.get(key);
        if (!attr) {
            const src = geo.fullIndex.array as ArrayLike<number>;
            const out: number[] = [];
            for (const ai of order) {
                const run = geo.runRanges[ai];
                const runPrims = prims.runs[ai];
                if (!run) continue;
                for (let k = 0; k < run.length; k++) {
                    if (!primVisible(runPrims[k], mask)) continue;
                    const r = geo.ranges[run[k]];
                    for (let j = 0; j < r.count; j++) out.push(src[r.start + j]);
                }
            }
            attr = new THREE.BufferAttribute(src instanceof Uint32Array ? new Uint32Array(out) : new Uint16Array(out), 1);
            cache.set(key, attr);
        }
        return attr;
    }
}
