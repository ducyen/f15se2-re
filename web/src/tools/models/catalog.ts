/**
 * Names for the shapes of the flight shape library (15FLT.3D3 / STFLT.3DX),
 * read from the game's own tables in EGAME.EXE (F-15 SE II) or VGAME.EXE
 * (F-117A, LZEXE-packed):
 *   aircraft types: 32-byte records, char name[7], altName[11], maxSpeed,
 *     range, maneuverability, weapon, viewModelId (near), viewModelIdFar, kills
 *   weapons (missiles, SAMs, bombs): 18-byte records, char name[8], lockRange,
 *     maxSpeed, weaponClass, turnRate, modelId
 * The tables are found by content (the first aircraft is "MIG-23", the weapon
 * table by its SA-2 and SA-5 records), so both games' layouts work.
 */
import { exeImage } from '../../data/lzexe';

export interface AircraftType {
    name: string;
    altName: string;
    weapon: number;
    viewModelId: number;
    viewModelIdFar: number;
}

export interface Weapon {
    name: string;
    weaponClass: number;
    modelId: number;
}

export interface Catalog {
    aircraft: AircraftType[];
    weapons: Weapon[];
    /** Labels per shape index of the flight library. */
    labels: Map<number, string[]>;
}

/** Shapes the F-15 code draws by fixed index (egame: smoke, shadows, the player's own aircraft). */
const F15_FIXED: [number, string][] = [
    [3, 'smoke / particle'],
    [17, 'smoke / particle'],
    [5, 'aircraft shadow'],
    [6, 'F-15E (player)'],
    [7, 'F-15E (player, far)'],
    [14, 'falling wreck'],
    [21, 'own shadow']
];

/** F-117A shapes that are in no table: the player's aircraft (red: the game recolours it). */
const F117_FIXED: [number, string][] = [
    [24, 'F-117A (player)'],
    [31, 'F-117A?'],
    [33, 'F-117A?']
];

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);

function cString(b: Uint8Array, o: number, n: number): string | null {
    let s = '';
    for (let i = 0; i < n; i++) {
        const c = b[o + i];
        if (c === 0) return s;
        if (c < 0x20 || c > 0x7e) return null;
        s += String.fromCharCode(c);
    }
    return s;
}

function indexOf(b: Uint8Array, pat: string, from = 0): number {
    outer: for (let i = from; i + pat.length <= b.length; i++) {
        for (let k = 0; k < pat.length; k++) if (b[i + k] !== pat.charCodeAt(k)) continue outer;
        return i;
    }
    return -1;
}

function readAircraft(img: Uint8Array): AircraftType[] {
    const start = indexOf(img, 'MIG-23\0');
    if (start < 0) return [];
    const out: AircraftType[] = [];
    for (let o = start; o + 32 <= img.length && out.length < 64; o += 32) {
        const name = cString(img, o, 7);
        const altName = cString(img, o + 7, 11);
        if (!name || name.length < 2 || altName === null || name === 'None') break;
        out.push({ name, altName: altName.trim(), weapon: u16(img, o + 24), viewModelId: u16(img, o + 26), viewModelIdFar: u16(img, o + 28) });
    }
    return out;
}

function readWeapons(img: Uint8Array): Weapon[] {
    // Record 0 ("None") is not clean in F-15's copy, so anchor on SA-2 followed by SA-5.
    let start = -1;
    for (let i = indexOf(img, 'SA-2\0'); i >= 0; i = indexOf(img, 'SA-2\0', i + 1)) {
        if (cString(img, i + 18, 8) === 'SA-5') {
            start = i - 18;
            break;
        }
    }
    if (start < 0) return [];
    const out: Weapon[] = [];
    for (let o = start; o + 18 <= img.length && out.length < 64; o += 18) {
        const name = out.length === 0 ? 'None' : cString(img, o, 8);
        if (!name || (out.length > 0 && name === 'None') || !/^[A-Za-z0-9]/.test(name)) break;
        out.push({ name, weaponClass: u16(img, o + 12), modelId: u16(img, o + 16) });
    }
    return out;
}

/** `exe` is EGAME.EXE (F-15) or VGAME.EXE (F-117A); null when neither is available. */
export function readCatalog(exe: Uint8Array | null, game: 'f15' | 'f117'): Catalog {
    const img = exe ? exeImage(exe) : new Uint8Array(0);
    const aircraft = readAircraft(img);
    const weapons = readWeapons(img);
    const labels = new Map<number, string[]>();
    const add = (id: number, label: string) => {
        const l = labels.get(id) ?? [];
        if (!l.includes(label)) l.push(label);
        labels.set(id, l);
    };
    for (const [id, label] of game === 'f15' ? F15_FIXED : F117_FIXED) add(id, label);
    const farUsers = new Map<number, string[]>();
    for (const a of aircraft) {
        const name = `${a.name} ${a.altName}`.trim();
        add(a.viewModelId, name);
        if (a.viewModelIdFar !== a.viewModelId) farUsers.set(a.viewModelIdFar, [...(farUsers.get(a.viewModelIdFar) ?? []), a.name]);
    }
    for (const [id, names] of farUsers) add(id, names.length > 3 ? `distant aircraft (${names.length} types)` : `${names.join(', ')} (far)`);
    for (const w of weapons) if (w.name !== 'None') add(w.modelId, w.name);
    return { aircraft, weapons, labels };
}
