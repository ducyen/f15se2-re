import type { ShapeFile } from '../data/formats';
import { decodeShape, decodeShapeAt, type Shape, type ShapeBody } from '../model/shape';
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

    private readonly byOffset = new Map<number, Shape | null>();
    /** Shape at a byte offset of the model blob (shapeDataOffset / g_modelStreamPtr). */
    shapeAt(offset: number): Shape | null {
        let s = this.byOffset.get(offset);
        if (s === undefined) {
            try {
                s = decodeShapeAt(this.file, offset);
            } catch (e) {
                console.warn(`shape @${offset.toString(16)}: ${(e as Error).message}`);
                s = null;
            }
            this.byOffset.set(offset, s);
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

    /** Drop the GPU geometry of a body made for one frame or place (clipped rivers). */
    release(body: ShapeBody): void {
        const g = this.bodies.get(body);
        if (!g) return;
        g.geometry.dispose();
        this.bodies.delete(body);
    }

    /** Byte at an absolute offset in the model blob (e.g. g_world3dData[47], the horizon ground colour). */
    byteAt(offset: number): number {
        return this.file.data[offset] ?? 0;
    }
}
