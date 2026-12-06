import type { ShapeFile } from '../data/formats';
import { decodeShape, type Shape, type ShapeBody } from '../model/shape';
import { buildBodyGeometry, type BodyGeometry } from './shapeGeometry';

/** Lazily decoded shapes of one .3D3 file plus their GPU geometry. */
export class ShapeLibrary {
    private readonly shapes = new Map<number, Shape | null>();
    private readonly bodies = new Map<ShapeBody, BodyGeometry>();

    constructor(readonly file: ShapeFile) {}

    get count(): number {
        return this.file.offsets.length;
    }

    shape(index: number): Shape | null {
        let s = this.shapes.get(index);
        if (s === undefined) {
            try {
                s = index >= 0 && index < this.file.offsets.length ? decodeShape(this.file, index) : null;
            } catch (e) {
                console.warn(`shape ${index}: ${(e as Error).message}`);
                s = null;
            }
            this.shapes.set(index, s);
        }
        return s;
    }

    geometry(body: ShapeBody): BodyGeometry {
        let g = this.bodies.get(body);
        if (!g) {
            g = buildBodyGeometry(body);
            this.bodies.set(body, g);
        }
        return g;
    }

    /** Byte at an absolute offset in the model blob (e.g. g_world3dData[47], the horizon ground colour). */
    byteAt(offset: number): number {
        return this.file.data[offset] ?? 0;
    }
}
