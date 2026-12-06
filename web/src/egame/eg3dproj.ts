/**
 * eg3dproj.c: projectObjects walks the terrain tiles around the eye. The tiles
 * are drawn by the host's three.js world renderer, so this records the request.
 */
import { recordTerrain } from './eg3dhost';

export function projectObjects(heading: number, rangeGate: number, worldX: number, worldY: number, worldZ: number): void {
    recordTerrain(heading, rangeGate, worldX, worldY, worldZ);
}

export function scaleCoordToLod(level: number, coord: number): number {
    coord >>>= 0;
    switch (level) {
        case 4: return ((coord + 0x20) >>> 6) >>> 0;
        case 3: return ((coord + 8) >>> 4) >>> 0;
        case 2: return ((coord + 2) >>> 2) >>> 0;
        case 1: return coord;
        case 0: return (coord << 1) >>> 0;
    }
    return 0;
}
