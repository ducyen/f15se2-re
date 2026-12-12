/**
 * One flight: START's mission generator fills COMM, then EGAME runs exactly as
 * egmain.c main() does, one gameMainLoop iteration per simulation frame. Each
 * frame the 2D pages (cockpit, HUD, tac map, MFDs: drawn by the original code)
 * are composited with the 3D views it recorded, rendered by three.js.
 */
import * as THREE from 'three';
import { gfx, H, W } from '../c/gfx';
import { parse3DG, parse3DT } from '../data/formats';
import { THEATERS, type GameFiles } from '../data/gameFiles';
import { comm } from './comm';
import { buildPalette } from '../render/palette';
import type { ShapeLibrary } from '../render/shapeLibrary';
import { WorldRenderer, type RelativeObject, type RenderSettings, type ViewState } from '../render/worldRenderer';
import { TerrainGrid } from '../world/terrain';
import { Relief } from '../world/relief';
import { bootMission, finishEgame, startEgame, TICK_HZ, type MissionOptions } from './boot';
import { lookupTileEntry } from './eg3dmap';
import { at, D, TileSceneObject } from './egdata.generated';
import { ExitSignal } from './egext';
import { kbdInt9Handler, restoreInt9Handler } from './eginput';
import { gameMainLoopStep } from './egsys';
import { egAdvanceFrameTick } from './egtick';
import { host, type Scene3D } from './host';
import { Keyboard } from './keyboard';
import { gamepad } from '../input/gamepad';
import { buildWorldShapes } from './world3d';

export interface SessionOptions {
    resolutionScale: number;
    /** Displayed height / width: 0.75 = 4:3 as on a CRT (320x200 with 1.2:1 pixels), 0.625 = 8:5 square pixels. */
    aspect?: number;
    /** Not in the original: roads drawn as strips (render/roads.ts). */
    wideRoads?: boolean;
    /** Not in the original: mountains and hills as a rough height field, also for crashes (world/relief.ts). */
    relief?: boolean;
    /** Not in the original: no river lines over the river polygons (render/rivers.ts). */
    rivers?: boolean;
    /** Quick mission: generate one without the START menus. Without it, COMM already holds what START left. */
    mission?: MissionOptions;
}


const COMPOSE_VERTEX = /* glsl */ `
out vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const COMPOSE_FRAGMENT = /* glsl */ `
precision highp float;
precision highp usampler2D;
uniform usampler2D uPage;
uniform usampler2D uLayer;
uniform sampler2D uPalette;
uniform sampler2D uMain;
uniform sampler2D uInset;
in vec2 vUv;
out vec4 fragColor;
void main() {
    ivec2 p = ivec2(int(vUv.x * 320.0), int((1.0 - vUv.y) * 200.0));
    p = clamp(p, ivec2(0), ivec2(319, 199));
    uint layer = texelFetch(uLayer, p, 0).r;
    vec4 page = texelFetch(uPalette, ivec2(int(texelFetch(uPage, p, 0).r), 0), 0);
    if (layer == 0u) {
        fragColor = texture(uMain, vUv);
    } else if (layer == 2u) {
        vec4 inset = texture(uInset, vUv);
        fragColor = inset.a > 0.5 ? inset : page;
    } else {
        fragColor = page;
    }
    fragColor.a = 1.0;
}`;

export class Session {
    private readonly renderer: THREE.WebGLRenderer;
    private world!: WorldRenderer;
    private lib!: ShapeLibrary;
    private readonly resolution = new THREE.Vector2(320, 200);
    private mainTarget!: THREE.WebGLRenderTarget;
    private insetTarget!: THREE.WebGLRenderTarget;
    private readonly pageTex: THREE.DataTexture;
    private readonly layerTex: THREE.DataTexture;
    private readonly paletteTex: THREE.DataTexture;
    private readonly composeMat: THREE.ShaderMaterial;
    private readonly quad: THREE.Mesh;
    private readonly composeScene = new THREE.Scene();
    private readonly composeCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    private readonly keyboard: Keyboard;
    private palette = new Uint8Array(1024);
    private paletteKey = '';
    private running = true;
    private raf = 0;
    private lastTime = 0;
    private tickAcc = 0;
    /** Timer ticks since the last frame (waitFrameSync paces frames in ticks). */
    private ticksSinceFrame = 0;
    private scale: number;

    constructor(private readonly canvas: HTMLCanvasElement, private readonly files: GameFiles, private readonly options: SessionOptions, readonly onEnd: (exitCode: number) => void) {
        this.scale = options.resolutionScale;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
        this.renderer.setPixelRatio(1);
        this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        this.renderer.autoClear = true;

        this.pageTex = new THREE.DataTexture(gfx.pages[0], W, H, THREE.RedIntegerFormat, THREE.UnsignedByteType);
        this.pageTex.internalFormat = 'R8UI';
        this.layerTex = new THREE.DataTexture(gfx.layers[0], W, H, THREE.RedIntegerFormat, THREE.UnsignedByteType);
        this.layerTex.internalFormat = 'R8UI';
        for (const t of [this.pageTex, this.layerTex]) {
            t.magFilter = t.minFilter = THREE.NearestFilter;
            t.flipY = false;
            t.needsUpdate = true;
        }
        this.paletteTex = new THREE.DataTexture(this.palette, 256, 1, THREE.RGBAFormat);
        this.paletteTex.magFilter = this.paletteTex.minFilter = THREE.NearestFilter;
        this.paletteTex.colorSpace = THREE.NoColorSpace;
        this.setScale(this.scale);
        this.composeMat = new THREE.ShaderMaterial({
            glslVersion: THREE.GLSL3,
            vertexShader: COMPOSE_VERTEX,
            fragmentShader: COMPOSE_FRAGMENT,
            uniforms: {
                uPage: { value: this.pageTex },
                uLayer: { value: this.layerTex },
                uPalette: { value: this.paletteTex },
                uMain: { value: this.mainTarget.texture },
                uInset: { value: this.insetTarget.texture }
            },
            depthTest: false
        });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.composeMat);
        this.quad.position.set(0.5, 0.5, 0);
        this.composeScene.add(this.quad);

        this.keyboard = new Keyboard(scan => kbdInt9Handler(scan));
        this.boot();
        this.keyboard.attach(window);
        window.addEventListener('resize', this.onResize);
        this.onResize();
        this.lastTime = performance.now();
        this.raf = requestAnimationFrame(this.loop);
    }

    /** START (mission generation) then EGAME's main() up to its game loop. */
    private boot() {
        if (this.options.mission) bootMission(this.files, this.options.mission);
        else startEgame(this.files);
        const t = THEATERS.find(x => x.index === comm.gameData.theater) ?? THEATERS[0];
        this.lib = buildWorldShapes();
        const terrain = new TerrainGrid(parse3DG(this.files.get(t.region + ".3DG")), parse3DT(this.files.get(t.region + ".3DT")), t.index);
        this.world = new WorldRenderer(this.lib, terrain, this.resolution);
        this.world.wideRoads = this.options.wideRoads ?? false;
        this.world.cleanRivers = this.options.rivers ?? false;
        host.relief = this.options.relief ? Relief.fromTerrain(terrain, i => this.lib.shape(i)) : null;
        this.world.relief = host.relief;
        this.world.tileShape = (lod, cell, sub, tx, ty) => {
            // the live tile entry: addTileEntry sets bit 7 of its shape byte when the object is destroyed
            const entry = D.matrix3dt_2[lod * 32 + cell] + sub * 7;
            if (!(at(TileSceneObject, entry).shape & 0x80)) return null;
            const off = lookupTileEntry(lod, sub, tx, ty);
            return off ? this.lib.shapeAt(off & 0xffff) : null;
        };
    }

    dispose() {
        this.running = false;
        cancelAnimationFrame(this.raf);
        this.keyboard.detach(window);
        window.removeEventListener('resize', this.onResize);
        restoreInt9Handler();
        this.renderer.dispose();
    }

    private setScale(k: number) {
        this.scale = k;
        this.resolution.set(W * k, H * k);
        this.mainTarget?.dispose();
        this.insetTarget?.dispose();
        const opts = { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthBuffer: true } as const;
        this.mainTarget = new THREE.WebGLRenderTarget(W * k, H * k, opts);
        this.insetTarget = new THREE.WebGLRenderTarget(W * k, H * k, opts);
        this.mainTarget.texture.colorSpace = THREE.NoColorSpace;
        this.insetTarget.texture.colorSpace = THREE.NoColorSpace;
        if (this.composeMat) {
            this.composeMat.uniforms.uMain.value = this.mainTarget.texture;
            this.composeMat.uniforms.uInset.value = this.insetTarget.texture;
        }
    }

    private onResize = () => {
        const w = window.innerWidth, h = window.innerHeight;
        this.renderer.setSize(w, h, false);
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${h}px`;
    };

    private loop = (now: number) => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(this.loop);
        const dt = Math.min(0.25, (now - this.lastTime) / 1000);
        this.lastTime = now;
        try {
            this.advance(dt);
        } catch (e) {
            if (e instanceof ExitSignal) {
                this.finish(e.code);
                return;
            }
            throw e;
        }
    };

    private advance(dt: number) {
        if (host.waitingForKey) {
            // waitForKeyPress: any key but Alt-P (0x1900) resumes
            while (host.keyQueue.length) {
                if (host.keyQueue.shift() !== 0x1900) {
                    host.waitingForKey = false;
                    break;
                }
            }
            this.present();
            return;
        }
        this.tickAcc += dt * TICK_HZ;
        while (this.tickAcc >= 1) {
            this.tickAcc -= 1;
            egAdvanceFrameTick();
            this.ticksSinceFrame++;
        }
        // waitFrameSync(g_frameSyncWait): on a fast machine a frame lasts that many ticks
        const need = Math.max(1, D.g_frameSyncWait);
        if (this.ticksSinceFrame < need) return;
        this.ticksSinceFrame = Math.min(this.ticksSinceFrame - need, need);
        gamepad.pollFlight();
        const more = gameMainLoopStep();
        this.renderScenes();
        this.present();
        if (!more) this.finish(D.exitCode);
    }

    private finish(code: number) {
        if (!this.running) return;
        finishEgame();
        this.dispose();
        this.onEnd(code);
    }

    // ---------------------------------------------------------------- rendering
    private settings(): RenderSettings {
        return {
            detail: D.g_detailLevel,
            hudVisible: (D.g_viewMode & 0xc0) === 0,
            sortLimit: 35,
            night: D.g_nightMode !== 0
        };
    }

    private updatePalette() {
        const night = D.g_nightMode !== 0;
        const key = `${night}:${D.g_horizonGroundColor}:${gfx.fireColor}:${host.dacPalette}`;
        if (key === this.paletteKey && !host.paletteDirty) return;
        this.paletteKey = key;
        host.paletteDirty = false;
        const pal = buildPalette(night, D.g_horizonGroundColor, host.dacPalette);
        // gfx_dacCycle: the pulsing fire colour in DAC 0x8d, 0x9d .. 0xfd and 0x0d
        const f = gfx.fireColor * 4;
        for (let k = 0; k < 9; k++) pal.copyWithin(((0x8d + 0x10 * k) & 0xff) * 4, f, f + 3);
        this.palette.set(pal);
        this.paletteTex.needsUpdate = true;
        const remap = new Uint8Array(16);
        for (let i = 0; i < 16; i++) remap[i] = D.colorLut[i];
        this.world.configure(this.settings(), pal, remap);
    }

    private renderScenes() {
        this.updatePalette();
        const settings = this.settings();
        let insetDrawn = false;
        for (const s of host.scenes) {
            const target = s.main ? this.mainTarget : this.insetTarget;
            if (!s.main) insetDrawn = true;
            this.renderScene(s, target, settings);
            if (s.main) host.insideSolid = this.world.insideSolid;
        }
        if (!insetDrawn) {
            this.renderer.setRenderTarget(this.insetTarget);
            this.renderer.setClearColor(0x000000, 0);
            this.renderer.clear();
        }
    }

    private renderScene(s: Scene3D, target: THREE.WebGLRenderTarget, settings: RenderSettings) {
        const view: ViewState = s.terrain
            ? { x: s.terrain.x, y: s.terrain.y, z: s.terrain.z, heading: -s.angleX, pitch: s.angleY, roll: s.angleZ }
            : { x: 0, y: 0, z: 0, heading: -s.angleX, pitch: s.angleY, roll: s.angleZ };
        const cx = (s.left + s.right) / 2;
        this.world.scaleShift = s.scaleShift;
        this.world.setColorRemap(s.colorLut);
        this.world.setProjection(this.resolution.x, this.resolution.y, s.centerY, s.main ? 159 : cx);
        const relative: RelativeObject[] = [];
        for (const o of s.objects) {
            const shape = this.lib.shapeAt(o.offset & 0xffff);
            if (!shape) continue;
            relative.push({
                shape, lib: this.lib,
                x: o.x * o.scale, y: o.y * o.scale, z: o.z * o.scale,
                heading: -o.yaw, pitch: o.pitch, roll: o.roll,
                scale: o.scale
            });
        }
        if (!s.main) {
            this.renderer.setRenderTarget(target);
            this.renderer.setClearColor(0x000000, 0);
            this.renderer.clear();
        }
        this.world.spinAngle = D.g_spinAngle;
        this.world.render(this.renderer, target, view, settings, [], {
            terrain: s.main && s.terrain !== null,
            sky: s.main && s.sky,
            clearIndex: s.skyColor,
            relative,
            keepTarget: !s.main
        });
    }

    private present() {
        this.pageTex.image.data = gfx.pages[0];
        this.layerTex.image.data = gfx.layers[0];
        this.pageTex.needsUpdate = true;
        this.layerTex.needsUpdate = true;
        const w = window.innerWidth, h = window.innerHeight;
        // letterbox to the chosen shape: 4:3 (320x200 with 1.2:1 pixels) or 8:5 (square pixels)
        const aspect = this.options.aspect ?? 0.75;
        let vw = w, vh = w * aspect;
        if (vh > h) {
            vh = h;
            vw = h / aspect;
        }
        this.renderer.setRenderTarget(null);
        this.renderer.setViewport(0, 0, w, h);
        this.renderer.setClearColor(0x000000, 1);
        this.renderer.clear();
        // screen shake: the CRTC start address moves the picture left in 4-pixel steps
        this.quad.position.x = 0.5 - (gfx.shake * 4) / W;
        this.renderer.setViewport((w - vw) / 2, (h - vh) / 2, vw, vh);
        this.renderer.render(this.composeScene, this.composeCamera);
    }
}
