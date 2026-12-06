/**
 * Ties together the simulation (fixed 15 Hz game frames, as g_frameRateScaling
 * at its maximum), the 3D renderer (every display frame, with interpolation),
 * the cockpit overlay, input and sound.
 */
import * as THREE from 'three';
import { Audio } from './audio/audio';
import { parse3D3, parse3DG, parse3DT, parseWLD } from './data/formats';
import { decodePic } from './data/pic';
import { COLOR_PALETTES } from './data/tables.generated';
import type { GameFiles, Theater } from './data/gameFiles';
import { Input, type Command } from './input/input';
import { buildPalette } from './render/palette';
import { ShapeLibrary } from './render/shapeLibrary';
import { WorldRenderer, type DynamicObject, type RenderSettings, type ViewState } from './render/worldRenderer';
import { FlightSim, ViewMode, type Base } from './sim/flight';
import { Cockpit } from './ui/cockpit';
import { SCREEN_H, SCREEN_W } from './ui/screen2d';
import { TerrainGrid } from './world/terrain';

export interface GameOptions {
    theater: Theater;
    baseIndex: number;
    airborne: boolean;
    resolutionScale: number;
    detail: number;
}

const SIM_HZ = 15;

/** Friendly landable bases from a .WLD file (flags: 0x001 airbase, 0x200 carrier, 0x400 friendly). */
export function friendlyBases(files: GameFiles, theater: Theater): Base[] {
    const wld = parseWLD(files.get(theater.world));
    return wld.objects
        .filter(o => (o.targetFlags & 0x201) !== 0)
        .map(o => ({ name: o.name, mapX: o.x, mapY: o.y, flags: o.targetFlags & 0xffff }));
}

export class Game {
    private readonly renderer: THREE.WebGLRenderer;
    private readonly world: WorldRenderer;
    private readonly flt: ShapeLibrary;
    private readonly sim: FlightSim;
    private readonly cockpit: Cockpit;
    private readonly input: Input;
    private readonly audio: Audio;
    private target!: THREE.WebGLRenderTarget;
    private readonly resolution = new THREE.Vector2(320, 200);
    private readonly composeScene = new THREE.Scene();
    private readonly composeCamera = new THREE.OrthographicCamera(0, SCREEN_W, SCREEN_H, 0, -1, 1);
    private readonly viewQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    private readonly overlayCanvas = document.createElement('canvas');
    private readonly overlayTexture: THREE.CanvasTexture;
    private readonly overlayCtx: CanvasRenderingContext2D;
    private readonly palette: { day: Uint8Array; night: Uint8Array };
    private settings: RenderSettings;
    private scale: number;
    private night = false;
    private paused = false;
    private accumulator = 0;
    private lastTime = 0;
    private prevView: ViewState | null = null;
    private curView: ViewState | null = null;
    private running = true;
    private raf = 0;

    constructor(private readonly canvas: HTMLCanvasElement, files: GameFiles, private readonly options: GameOptions, readonly onQuit: () => void) {
        const t = options.theater;
        const worldLib = new ShapeLibrary(parse3D3(files.get(`${t.region}.3D3`)));
        this.flt = new ShapeLibrary(parse3D3(files.get('15FLT.3D3')));
        const terrain = new TerrainGrid(parse3DG(files.get(`${t.region}.3DG`)), parse3DT(files.get(`${t.region}.3DT`)), t.index);

        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
        this.renderer.autoClear = true;
        this.renderer.setPixelRatio(1);
        // palette colours are final display values: no colour-space conversion anywhere
        this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        this.world = new WorldRenderer(worldLib, terrain, this.resolution);

        const groundColor = worldLib.byteAt(47);
        this.palette = { day: buildPalette(false, groundColor), night: buildPalette(true, groundColor) };
        this.settings = { detail: options.detail, hudVisible: true, sortLimit: 35, night: false };
        this.scale = options.resolutionScale;
        this.applyPalette();
        this.setScale(this.scale);

        const pic = (n: string) => (files.has(n) ? decodePic(files.get(n)) : undefined);
        this.cockpit = new Cockpit({ pit: pic('256PIT.PIC'), left: pic('256LEFT.PIC'), right: pic('256RIGHT.PIC'), rear: pic('256REAR.PIC') });

        this.audio = new Audio();
        this.input = new Input(window);
        this.sim = new FlightSim(friendlyBases(files, t), {
            message: m => this.cockpit.showMessage(m, SIM_HZ * 3),
            sound: id => this.audio.effect(id),
            engine: () => {},
            crash: () => this.cockpit.showMessage('', 1)
        });
        this.sim.start(options.baseIndex, t.index, options.airborne);

        // compose: 3D view + 320x200 overlay, shown at 4:3
        this.viewQuad = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({ map: this.target.texture, depthTest: false }));
        this.viewQuad.position.set(SCREEN_W / 2, SCREEN_H / 2, 0);
        this.composeScene.add(this.viewQuad);
        this.overlayCanvas.width = SCREEN_W;
        this.overlayCanvas.height = SCREEN_H;
        this.overlayCtx = this.overlayCanvas.getContext('2d')!;
        this.overlayTexture = new THREE.CanvasTexture(this.overlayCanvas);
        this.overlayTexture.magFilter = THREE.NearestFilter;
        this.overlayTexture.minFilter = THREE.NearestFilter;
        this.overlayTexture.colorSpace = THREE.NoColorSpace;
        const overlay = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({ map: this.overlayTexture, transparent: true, depthTest: false }));
        overlay.position.set(SCREEN_W / 2, SCREEN_H / 2, 0);
        overlay.renderOrder = 1;
        this.composeScene.add(overlay);

        window.addEventListener('resize', this.onResize);
        this.onResize();
        void this.audio.resume();
        this.lastTime = performance.now();
        this.raf = requestAnimationFrame(this.loop);
    }

    dispose() {
        this.running = false;
        cancelAnimationFrame(this.raf);
        window.removeEventListener('resize', this.onResize);
        this.audio.setEngine(0, 0, false);
        this.renderer.dispose();
    }

    private setScale(k: number) {
        this.scale = k;
        this.resolution.set(320 * k, 200 * k);
        this.target?.dispose();
        this.target = new THREE.WebGLRenderTarget(320 * k, 200 * k, {
            magFilter: THREE.NearestFilter,
            minFilter: THREE.NearestFilter,
            depthBuffer: false
        });
        this.target.texture.colorSpace = THREE.NoColorSpace;
        if (this.viewQuad) this.viewQuad.material.map = this.target.texture;
    }

    private applyPalette() {
        const pal = this.night ? this.palette.night : this.palette.day;
        const remap = COLOR_PALETTES.subarray(this.night ? 16 : 0, this.night ? 32 : 16);
        this.world.configure(this.settings, pal, remap);
    }

    private onResize = () => {
        const w = window.innerWidth, h = window.innerHeight;
        this.renderer.setSize(w, h, false);
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${h}px`;
        // letterbox to 4:3 (320x200 with 1.2:1 pixels)
        const aspect = 4 / 3;
        let vw = w, vh = w / aspect;
        if (vh > h) {
            vh = h;
            vw = h * aspect;
        }
        this.renderer.setViewport((w - vw) / 2, (h - vh) / 2, vw, vh);
    };

    private handle(cmd: Command) {
        const s = this.sim;
        switch (cmd) {
            case 'throttleUp': s.throttleUp(); break;
            case 'throttleDown': s.throttleDown(); break;
            case 'fullThrottle': s.fullThrottle(); break;
            case 'idle': s.idle(); break;
            case 'afterburner': s.afterburner(); break;
            case 'brakes': s.toggleBrakes(); this.cockpit.showMessage(s.brakes ? 'Brakes on' : 'Brakes off', SIM_HZ * 2); break;
            case 'gear': s.toggleGear(); this.cockpit.showMessage(s.gearDown ? 'Landing gear lowered' : 'Landing gear raised', SIM_HZ * 2); break;
            case 'pause': this.paused = !this.paused; break;
            case 'quit': this.running = false; this.dispose(); this.onQuit(); return;
            case 'detail':
                this.settings.detail = (this.settings.detail + 3) % 4;
                this.applyPalette();
                this.cockpit.showMessage(`Detail level ${this.settings.detail}`, SIM_HZ * 2);
                break;
            case 'resolution':
                this.setScale((this.scale % 4) + 1);
                this.cockpit.showMessage(`3D resolution ${320 * this.scale}x${200 * this.scale}`, SIM_HZ * 2);
                break;
            case 'night':
                this.night = !this.night;
                this.applyPalette();
                break;
            case 'viewCockpit': s.viewMode = ViewMode.Cockpit; break;
            case 'viewForward': s.viewMode = ViewMode.Forward; break;
            case 'viewLeft': s.viewMode = ViewMode.Left; break;
            case 'viewRight': s.viewMode = ViewMode.Right; break;
            case 'viewRear': s.viewMode = ViewMode.Rear; break;
            case 'viewFollow': s.viewMode = ViewMode.ExtFollow; break;
            case 'viewDynamic': s.viewMode = ViewMode.ExtDynamic; break;
            case 'viewSide': s.viewMode = ViewMode.ExtSide; break;
            case 'camCloser': s.externalCamDist--; break;
            case 'camFarther': s.externalCamDist++; break;
        }
    }

    private loop = (now: number) => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(this.loop);
        const dt = Math.min(0.25, (now - this.lastTime) / 1000);
        this.lastTime = now;

        this.input.pollGamepad();
        for (const c of this.input.commands()) {
            this.handle(c);
            if (!this.running) return;
        }

        if (!this.paused) {
            this.accumulator += dt;
            while (this.accumulator >= 1 / SIM_HZ) {
                this.accumulator -= 1 / SIM_HZ;
                this.sim.collision = this.world.insideSolid > 0 && !this.sim.crashed;
                this.sim.frame(this.input.stick());
                this.cockpit.tick();
                this.world.spinAngle = (this.world.spinAngle - 0x3000 / SIM_HZ) & 0xffff;
                this.prevView = this.curView;
                this.curView = this.viewState();
            }
        }
        this.audio.setEngine(this.sim.knots, this.sim.thrust, !this.paused && !this.sim.crashed);
        this.render(this.paused ? 1 : this.accumulator * SIM_HZ);
    };

    private viewState(): ViewState {
        const c = this.sim.camera();
        return { x: c.x, y: c.y, z: c.z, heading: c.heading, pitch: c.pitch, roll: c.roll };
    }

    private render(alpha: number) {
        const cur = this.curView ?? this.viewState();
        const prev = this.prevView ?? cur;
        const lerpAngle = (a: number, b: number) => a + ((((b - a) << 16) >> 16) * alpha);
        const view: ViewState = {
            x: prev.x + (cur.x - prev.x) * alpha,
            y: prev.y + (cur.y - prev.y) * alpha,
            z: prev.z + (cur.z - prev.z) * alpha,
            heading: lerpAngle(prev.heading, cur.heading),
            pitch: lerpAngle(prev.pitch, cur.pitch),
            roll: lerpAngle(prev.roll, cur.roll)
        };
        const mode = this.sim.viewMode;
        const rows = Cockpit.viewportRows(mode);
        this.settings.hudVisible = (mode & 0xc0) === 0;
        this.world.setProjection(this.resolution.x, this.resolution.y, rows === 97 ? 56 : 100);

        const dynamic: DynamicObject[] = [];
        if (mode & 0x80) {
            const s = this.sim;
            dynamic.push({
                lib: this.flt,
                shape: s.gearDown ? 7 : 6,
                x: s.ViewX, y: s.ViewY, z: s.viewZ + 0x10,
                heading: s.ourHead, pitch: s.ourPitch, roll: s.ourRoll,
                scale: 2
            });
            if (s.viewZ < 1000 && !this.night) {
                dynamic.push({ lib: this.flt, shape: 21, x: s.ViewX, y: s.ViewY, z: s.groundAltitude, heading: s.ourHead, pitch: 0, roll: 0, scale: 2 });
            }
        }
        this.world.render(this.renderer, this.target, view, this.settings, dynamic);

        this.cockpit.draw(this.sim, this.paused);
        const scr = this.cockpit.screen;
        scr.toRgba(this.night ? this.palette.night : this.palette.day);
        this.overlayCtx.putImageData(new ImageData(scr.rgba, SCREEN_W, SCREEN_H), 0, 0);
        this.overlayTexture.needsUpdate = true;

        this.renderer.setRenderTarget(null);
        this.renderer.setClearColor(0x000000);
        this.renderer.render(this.composeScene, this.composeCamera);
    }
}
