/**
 * Parsers for the original game's 3D and world data files.
 * Each function mirrors the fread() sequence of the C loader it is named after.
 */
import { BinaryReader } from './binary';

const SIGNATURE_3D3 = 0x3333;
const SIGNATURE_3DT = 0x3131;
const SIGNATURE_3DG = 0x3232;

/**
 * Shape library (.3D3): an offset table into one blob of model display lists,
 * plus an optional shared vertex pool used by "packed" models (terrain tiles).
 * See eg3dload.c load3D3() and egmath.c load15Flt3d3().
 */
export interface ShapeFile {
    /** Byte offset of each shape inside `data`. */
    offsets: Uint16Array;
    /** Model display-list bytes (g_world3dData / g_aircraftModels). */
    data: Uint8Array;
    /** Shared vertex pool: vertex i = (poolX[refX[i]], poolY[refY[i]], poolZ[refZ[i]]). */
    refX: Uint8Array;
    refY: Uint8Array;
    refZ: Uint8Array;
    poolX: Int16Array;
    poolY: Int16Array;
    poolZ: Int16Array;
}

export function parse3D3(bytes: Uint8Array): ShapeFile {
    const r = new BinaryReader(bytes);
    const sign = r.u16();
    if (sign !== SIGNATURE_3D3) throw new Error('Bad Obj file format.');
    const count = r.u16();
    const offsets = r.u16Array(count);
    const size = r.u16();
    const data = r.bytesN(size);
    let refX: Uint8Array = new Uint8Array(0), refY: Uint8Array = new Uint8Array(0), refZ: Uint8Array = new Uint8Array(0);
    let poolX: Int16Array = new Int16Array(0), poolY: Int16Array = new Int16Array(0), poolZ: Int16Array = new Int16Array(0);
    if (r.remaining > 0) {
        const n = r.u8();
        if (n !== 0) {
            refX = r.bytesN(n);
            refY = r.bytesN(n);
            refZ = r.bytesN(n);
            poolX = r.i16Array(r.u8());
            poolY = r.i16Array(r.u8());
            poolZ = r.i16Array(r.u8());
        }
    }
    return { offsets, data, refX, refY, refZ, poolX, poolY, poolZ };
}

/** One object placed in a terrain tile (struct TileSceneObject). Coordinates are in the tile's LOD units, relative to the tile centre. */
export interface TileObject {
    x: number;
    y: number;
    z: number;
    shape: number;
}

/** Tile library (.3DT): for each of the 5 LOD levels, up to 32 tile types, each a list of placed shapes. See load3DT(). */
export type TileFile = TileObject[][][];

export function parse3DT(bytes: Uint8Array): TileFile {
    const r = new BinaryReader(bytes);
    if (r.u16() !== SIGNATURE_3DT) throw new Error('Bad Tile file format.');
    const sizes = r.u16Array(5);
    const counts: Uint16Array[] = [];
    for (let lod = 0; lod < 5; lod++) {
        if (sizes[lod] > 32) throw new Error('Too many tiles.');
        counts.push(r.u16Array(sizes[lod]));
    }
    const out: TileFile = [];
    for (let lod = 0; lod < 5; lod++) {
        const tiles: TileObject[][] = [];
        for (let t = 0; t < sizes[lod]; t++) {
            const objs: TileObject[] = [];
            for (let o = 0; o < counts[lod][t]; o++) {
                const x = r.i16();
                const y = r.i16();
                const z = r.i16();
                const shape = r.i16() & 0xff;
                objs.push({ x, y, z, shape });
            }
            tiles.push(objs);
        }
        out.push(tiles);
    }
    return out;
}

/**
 * Grid file (.3DG): the tile-type maps for LOD 3..0 (LOD 4 comes from THEATER_GRIDS).
 * LOD 3 is a 16x16 map; each lower LOD splits a cell into a 4x4 block whose index
 * is the parent cell's value. See load3DG() and eg3dgrid.c process3dg().
 */
export interface GridFile {
    lod3: Int8Array; // 0x100
    lod2: Int8Array; // 0x200: 32 blocks of 16
    lod1: Int8Array; // 0x200
    lod0: Int8Array; // 0x200
}

export function parse3DG(bytes: Uint8Array): GridFile {
    const r = new BinaryReader(bytes);
    if (r.u16() !== SIGNATURE_3DG) throw new Error('Bad Grid file format.');
    r.bytesN(16);
    const asI8 = (b: Uint8Array) => new Int8Array(b.buffer, b.byteOffset, b.length);
    return {
        lod3: asI8(r.bytesN(0x100)),
        lod2: asI8(r.bytesN(0x200)),
        lod1: asI8(r.bytesN(0x200)),
        lod0: asI8(r.bytesN(0x200))
    };
}

/** struct WorldObject: a target/base/site from the .WLD file. x/y are map units (world >> 5), y grows south. */
export interface WorldObject {
    unitRef: number;
    x: number;
    y: number;
    unitType: number;
    targetFlags: number;
    occupantType: number;
    patrolCount: number;
    objectIdx: number;
    name: string;
}

export interface WorldFile {
    groundUnitCount: number;
    objects: WorldObject[];
    names: string[];
    terrainGrid: Uint8Array;
}

/** Mirrors stgen.c's .WLD reader. */
export function parseWLD(bytes: Uint8Array): WorldFile {
    const r = new BinaryReader(bytes);
    r.u16();
    const count = r.u16();
    const groundUnitCount = r.u16();
    r.u16(); // worldObjectCount
    const raw: Omit<WorldObject, 'name'>[] = [];
    for (let i = 0; i < count; i++) {
        raw.push({
            unitRef: r.u16(),
            x: r.u16(),
            y: r.u16(),
            unitType: r.i16(),
            targetFlags: r.i16(),
            occupantType: r.i16(),
            patrolCount: r.i16(),
            objectIdx: r.i16()
        });
    }
    const flightUnitCount = r.u16();
    r.bytesN(36 * flightUnitCount);
    r.bytesN(100 * 3);
    const terrainGrid = r.bytesN(0x100);
    const nameBuf = r.bytesN(Math.min(750, r.remaining));
    const names: string[] = [];
    let cur = '';
    for (const b of nameBuf) {
        if (b === 0) {
            names.push(cur);
            cur = '';
            if (names.length >= 100) break;
        } else cur += String.fromCharCode(b);
    }
    const objects = raw.map(o => ({ ...o, name: names[o.unitRef] ?? '' }));
    return { groundUnitCount, objects, names, terrainGrid };
}
