/**
 * The model segment g_world3dData as a shape library for the renderer: region
 * .3D3 data at 0, PHOTO.3D3 mission targets after it, 15FLT.3D3 aircraft at
 * 0xADD4. Shapes are decoded by byte offset (shapeDataOffset / buf3d3[]).
 */
import { ShapeLibrary } from '../render/shapeLibrary';
import { D } from './egdata.generated';
import { X } from './egext';

let lib: ShapeLibrary | null = null;

/** Build the library once the loaders (load15Flt3d3, load3DAll) have filled the segment. */
export function buildWorldShapes(): ShapeLibrary {
    const n = Math.max(0, D.size3d3 + 2);
    const offsets = new Uint16Array(n);
    for (let i = 0; i < n; i++) offsets[i] = D.buf3d3[i];
    lib = new ShapeLibrary({
        offsets,
        data: X.g_world3dData,
        refX: D.buf3d3_1.slice(),
        refY: D.buf3d3_2.slice(),
        refZ: D.buf3d3_3.slice(),
        poolX: new Int16Array(D.g_replayLog.vertexX),
        poolY: new Int16Array(D.g_modelVertY),
        poolZ: new Int16Array(D.g_modelVertZ)
    });
    return lib;
}
export function worldShapes(): ShapeLibrary | null {
    return lib;
}
