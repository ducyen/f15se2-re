/**
 * Browser-side state shared by the translated programs: the game files, the
 * keyboard queue, the 3D scenes recorded during a frame, and page loading.
 */
import { gfx, LAYER_PAGE } from '../c/gfx';
import type { GameFiles } from '../data/gameFiles';
import { decodePic } from '../data/pic';

/** The sound driver behind EGAME's audio_* slots. */
export interface AudioSink {
    /** audio_playSound: a sound effect by id. */
    effect(id: number): void;
    /** audio_playSample: a digitised voice cue from F15DGTL.BIN. */
    sample(n: number): void;
    /** audio_engineDroneOn/Off. */
    drone(on: boolean): void;
    /** audio_setEnginePitch. */
    engine(knots: number, thrust: number): void;
}

/** One object handed to the rasterizer (projectSceneObject). */
export interface SceneObject {
    /** Byte offset of the shape in g_world3dData. */
    offset: number;
    /** Position relative to the eye in model units: x east, y north, z up. */
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    roll: number;
    /** World units per model unit (2^-shift). */
    scale: number;
    /** LOD level of the object (g_curLod), for haze and LOD thresholds. */
    lod: number;
}

/** A 3D view recorded between setup3DTransform and rasterize3DWorld. */
export interface Scene3D {
    page: number;
    /** Viewport rectangle in screen pixels (inclusive). */
    left: number;
    top: number;
    right: number;
    bottom: number;
    /** View centre row used by the projection (g_viewCenterY in page coordinates). */
    centerY: number;
    /** setViewRotation angles as passed by the caller (yaw, pitch, roll). */
    angleX: number;
    angleY: number;
    angleZ: number;
    /** Terrain from projectObjects: eye position in world units, or null. */
    terrain: { x: number; y: number; z: number; heading: number; rangeGate: number } | null;
    /** Sky and ground background (drawProjectionSphere). */
    sky: boolean;
    skyColor: number;
    objects: SceneObject[];
    /** true for the main view (layer 0), false for an inset (layer 2). */
    main: boolean;
}

class Host {
    files: GameFiles | null = null;
    audio: AudioSink | null = null;
    /** Called when the game writes a file (fclose of a file opened for writing). */
    onFileSaved: ((name: string, data: Uint8Array) => void) | null = null;
    /** BIOS keyboard buffer: scancode << 8 | ascii. */
    readonly keyQueue: number[] = [];
    paletteDirty = true;
    /** World units per model unit for the next projectSceneObject (drawWorldObject). */
    objScale = 1;
    fadeSteps = 12;
    /** waitForKeyPress: simulation paused until a key other than P (0x1900). */
    waitingForKey = false;
    /** Scenes completed this frame, in draw order. */
    scenes: Scene3D[] = [];
    /** Scene being recorded. */
    current: Scene3D | null = null;

    loadPicToPage(data: Uint8Array, page: number) {
        const img = decodePic(data);
        gfx.pages[page].set(img.subarray(0, gfx.pages[page].length));
        gfx.layers[page].fill(LAYER_PAGE);
    }
}

export const host = new Host();
