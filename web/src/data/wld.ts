/**
 * Lossless reader/writer for the theater world files (.WLD), used by the map
 * editor. The layout follows stgen.c's loader (fread sequence):
 *
 *   u16  magic                     (wldReadBuf1, kept as is)
 *   u16  objectCount               (readItemSize)
 *   u16  groundUnitCount           objects [0, groundUnitCount) carry SAM/ship units
 *   u16  worldObjectCount          objects [3, worldObjectCount) are waypoint/patrol sites,
 *                                  [worldObjectCount, objectCount) are home-base candidates
 *   16 * objectCount               struct WorldObject
 *   u16  flightUnitCount
 *   36 * flightUnitCount           struct FlightUnit (templates: only planeType/flags matter)
 *   100  table7, 100 table8        (wldReadBuf7/8, opaque)
 *   100  objectTypeTable           category of each type id (0 = not a target)
 *   256  terrainGrid               16x16 cells of 2048 map units: bits 0-1 = no random
 *                                  targets here, bit 4 = cleared at random by difficulty
 *   ...  name table                NUL-separated strings (fread of up to 750 bytes);
 *                                  unitRef and objectIdx & 0x7f index it
 *
 * Coordinates are map units (64 per game km), x east, y south, 0..0x7fff.
 */

export const FIRST_REAL_ITEM = 3;
/** worldObjects[0x4B] in START; the EGAME plane table holds 74. */
export const MAX_OBJECTS = 74;
/** flightUnits[0x13]. */
export const MAX_FLIGHT_UNITS = 19;
/** WORLD_BUFSZ: START reads at most this many bytes of names. */
export const NAME_TABLE_SIZE = 750;
export const MAX_NAMES = 100;
export const MAP_SIZE = 0x8000;
export const GRID_CELL = 0x800;

export interface WldObject {
    unitRef: number;
    x: number;
    y: number;
    unitType: number;
    targetFlags: number;
    occupantType: number;
    patrolCount: number;
    objectIdx: number;
}

export interface WldFlightUnit {
    waypointIdx: number;
    x: number;
    y: number;
    altitude: number;
    xPrecise: number;
    yPrecise: number;
    heading: number;
    pitch: number;
    roll: number;
    planeType: number;
    flags: number;
    maxSpeed: number;
    fuel: number;
    reserved: number[]; // 6 bytes
}

export interface WldFile {
    magic: number;
    groundUnitCount: number;
    worldObjectCount: number;
    objects: WldObject[];
    flights: WldFlightUnit[];
    table7: number[];
    table8: number[];
    objectTypeTable: number[];
    terrainGrid: number[];
    /** Every NUL-separated piece of the name area, including trailing empties, so the file round-trips. */
    names: string[];
}

const OBJ_FIELDS: (keyof WldObject)[] = ['unitRef', 'x', 'y', 'unitType', 'targetFlags', 'occupantType', 'patrolCount', 'objectIdx'];
const OBJ_SIGNED = new Set<keyof WldObject>(['unitType', 'targetFlags', 'occupantType', 'patrolCount', 'objectIdx']);

export function parseWld(bytes: Uint8Array): WldFile {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let p = 0;
    const need = (n: number) => {
        if (p + n > bytes.length) throw new Error(`Truncated .WLD file (offset ${p}, need ${n})`);
    };
    const u16 = () => (need(2), (p += 2), dv.getUint16(p - 2, true));
    const i16 = () => (need(2), (p += 2), dv.getInt16(p - 2, true));
    const i32 = () => (need(4), (p += 4), dv.getInt32(p - 4, true));
    const bytesN = (n: number) => (need(n), (p += n), Array.from(bytes.subarray(p - n, p)));

    const magic = u16();
    const count = u16();
    const groundUnitCount = u16();
    const worldObjectCount = u16();
    if (count > 0x100) throw new Error(`Not a .WLD file (object count ${count})`);
    const objects: WldObject[] = [];
    for (let i = 0; i < count; i++) {
        const o = {} as WldObject;
        for (const f of OBJ_FIELDS) o[f] = OBJ_SIGNED.has(f) ? i16() : u16();
        objects.push(o);
    }
    const flightCount = u16();
    if (flightCount > 0x40) throw new Error(`Not a .WLD file (flight count ${flightCount})`);
    const flights: WldFlightUnit[] = [];
    for (let i = 0; i < flightCount; i++) {
        flights.push({
            waypointIdx: i16(),
            x: u16(),
            y: u16(),
            altitude: u16(),
            xPrecise: i32(),
            yPrecise: i32(),
            heading: i16(),
            pitch: i16(),
            roll: i16(),
            planeType: i16(),
            flags: i16(),
            maxSpeed: i16(),
            fuel: u16(),
            reserved: bytesN(6)
        });
    }
    const table7 = bytesN(100);
    const table8 = bytesN(100);
    const objectTypeTable = bytesN(100);
    const terrainGrid = bytesN(256);
    const rest = bytes.subarray(p);
    const names: string[] = [];
    let cur = '';
    for (const b of rest) {
        if (b === 0) {
            names.push(cur);
            cur = '';
        } else cur += String.fromCharCode(b);
    }
    names.push(cur);
    return { magic, groundUnitCount, worldObjectCount, objects, flights, table7, table8, objectTypeTable, terrainGrid, names };
}

/** The bytes of the name area: the pieces joined by NUL. */
export function nameTableBytes(w: WldFile): Uint8Array {
    const s = w.names.join('\0');
    return Uint8Array.from(s, ch => ch.charCodeAt(0) & 0xff);
}

export function serializeWld(w: WldFile): Uint8Array {
    const names = nameTableBytes(w);
    const size = 8 + w.objects.length * 16 + 2 + w.flights.length * 36 + 300 + 256 + names.length;
    const out = new Uint8Array(size);
    const dv = new DataView(out.buffer);
    let p = 0;
    const w16 = (v: number) => (dv.setUint16(p, v & 0xffff, true), (p += 2));
    const w32 = (v: number) => (dv.setInt32(p, v | 0, true), (p += 4));
    const wb = (a: number[], n: number) => {
        for (let i = 0; i < n; i++) out[p + i] = (a[i] ?? 0) & 0xff;
        p += n;
    };
    w16(w.magic);
    w16(w.objects.length);
    w16(w.groundUnitCount);
    w16(w.worldObjectCount);
    for (const o of w.objects) for (const f of OBJ_FIELDS) w16(o[f]);
    w16(w.flights.length);
    for (const f of w.flights) {
        w16(f.waypointIdx);
        w16(f.x);
        w16(f.y);
        w16(f.altitude);
        w32(f.xPrecise);
        w32(f.yPrecise);
        w16(f.heading);
        w16(f.pitch);
        w16(f.roll);
        w16(f.planeType);
        w16(f.flags);
        w16(f.maxSpeed);
        w16(f.fuel);
        wb(f.reserved, 6);
    }
    wb(w.table7, 100);
    wb(w.table8, 100);
    wb(w.objectTypeTable, 100);
    wb(w.terrainGrid, 256);
    out.set(names, p);
    return out;
}

/** The string START sees at name index i (wldOffsets[i]). */
export function nameAt(w: WldFile, i: number): string {
    return i >= 0 && i < MAX_NAMES ? (w.names[i] ?? '') : '';
}

/** Which list an object belongs to, from its index. */
export type Section = 'reserved' | 'ground' | 'site' | 'base';
export function sectionOf(w: WldFile, i: number): Section {
    if (i < FIRST_REAL_ITEM) return 'reserved';
    if (i < w.groundUnitCount) return 'ground';
    if (i < w.worldObjectCount) return 'site';
    return 'base';
}

/** Insert an object at the end of a section, keeping the section counts and flight references consistent. Returns its index. */
export function insertObject(w: WldFile, section: Exclude<Section, 'reserved'>, o: WldObject): number {
    const at = section === 'ground' ? w.groundUnitCount : section === 'site' ? w.worldObjectCount : w.objects.length;
    w.objects.splice(at, 0, o);
    if (section === 'ground') w.groundUnitCount++;
    if (section !== 'base') w.worldObjectCount++;
    for (const f of w.flights) if (f.waypointIdx >= at) f.waypointIdx++;
    return at;
}

/** Objects referenced by a flight unit's waypoint cannot be removed. */
export function objectReferences(w: WldFile, i: number): number[] {
    return w.flights.map((f, k) => (f.waypointIdx === i && i !== 0 ? k : -1)).filter(k => k >= 0);
}

export function removeObject(w: WldFile, i: number) {
    if (i < FIRST_REAL_ITEM) throw new Error('Objects 0-2 are reserved for the mission targets');
    w.objects.splice(i, 1);
    if (i < w.groundUnitCount) w.groundUnitCount--;
    if (i < w.worldObjectCount) w.worldObjectCount--;
    for (const f of w.flights) if (f.waypointIdx > i) f.waypointIdx--;
}

export interface WldIssue {
    level: 'error' | 'warning';
    text: string;
}

/** Limits the original programs rely on. */
export function validateWld(w: WldFile): WldIssue[] {
    const out: WldIssue[] = [];
    const n = nameTableBytes(w).length;
    if (n > NAME_TABLE_SIZE) out.push({ level: 'error', text: `Name table is ${n} bytes; START reads only ${NAME_TABLE_SIZE}.` });
    if (w.objects.length > MAX_OBJECTS) out.push({ level: 'error', text: `${w.objects.length} objects; the game holds at most ${MAX_OBJECTS}.` });
    if (w.flights.length > MAX_FLIGHT_UNITS) out.push({ level: 'error', text: `${w.flights.length} flight units; START holds at most ${MAX_FLIGHT_UNITS}.` });
    if (w.objects.length < FIRST_REAL_ITEM) out.push({ level: 'error', text: 'Objects 0-2 (mission target slots) are missing.' });
    if (!(FIRST_REAL_ITEM <= w.groundUnitCount && w.groundUnitCount <= w.worldObjectCount && w.worldObjectCount <= w.objects.length))
        out.push({ level: 'error', text: 'Section counts are inconsistent (3 <= ground <= sites <= objects).' });
    if (w.worldObjectCount >= w.objects.length) out.push({ level: 'warning', text: 'No home-base candidates (objects after the waypoint sites): START cannot pick a base.' });
    w.objects.forEach((o, i) => {
        if (i < FIRST_REAL_ITEM) return;
        if (o.x >= MAP_SIZE || o.y >= MAP_SIZE) out.push({ level: 'warning', text: `Object ${i} lies outside the map (${o.x}, ${o.y}).` });
        if (o.unitRef >= MAX_NAMES) out.push({ level: 'warning', text: `Object ${i}: name index ${o.unitRef} is past the 100 names START indexes.` });
    });
    for (let i = MAX_NAMES; i < w.names.length; i++) {
        if (w.names[i]) {
            out.push({ level: 'warning', text: `Name ${i} ("${w.names[i]}") is past the 100 names START indexes.` });
            break;
        }
    }
    return out;
}
