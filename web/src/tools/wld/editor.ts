/**
 * Theater map editor: view and edit a .WLD file over the theater's own ground
 * (rendered from the .3D3/.3DG/.3DT files the way the tactical map draws it).
 *
 * The game files come from the dev server (F15_DATA_DIR) or a folder the user
 * picks; nothing is uploaded. An edited map can be downloaded, or stored in
 * localStorage under the key the web game reads saved files from, so the next
 * mission START generates uses it.
 */
import { parse3D3, parse3DG, parse3DT } from '../../data/formats';
import { GameFiles, THEATERS, type Theater } from '../../data/gameFiles';
import {
    FIRST_REAL_ITEM,
    GRID_CELL,
    MAP_SIZE,
    MAX_FLIGHT_UNITS,
    MAX_NAMES,
    MAX_OBJECTS,
    NAME_TABLE_SIZE,
    insertObject,
    nameAt,
    nameTableBytes,
    objectReferences,
    parseWld,
    removeObject,
    sectionOf,
    serializeWld,
    validateWld,
    type Section,
    type WldFile,
    type WldObject
} from '../../data/wld';
import { buildPalette } from '../../render/palette';
import { D as SD } from '../../start/stdata.generated';
import { renderTerrain, terrainLines, type TerrainLines } from './terrainImage';

/** Same prefix main.ts restores game files from. */
const SAVE_PREFIX = 'f15se2.file.';
const UNITS_PER_KM = 64;
const TERRAIN_PX = 2048;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const hex = (v: number, w = 4) => '0x' + (v & 0xffff).toString(16).padStart(w, '0');
const cstr = (a: Int8Array) => {
    let s = '';
    for (const b of a) {
        if (b === 0) break;
        s += String.fromCharCode(b & 0xff);
    }
    return s;
};

/** START's SAM table (aNone, indexed by WorldObject.unitType) and plane table (planes, by planeType). */
const SAM_NAMES = Array.from(SD.aNone, w => cstr(w.name));
const PLANE_NAMES = Array.from(SD.planes, p => `${cstr(p.name)} ${cstr(p.nickname)}`.trim());

/** What stgen.c / egame do with each targetFlags bit. */
const TARGET_FLAG_BITS: [number, string][] = [
    [0x001, 'airfield: can host patrols / be a base'],
    [0x008, 'removed at random by the difficulty roll'],
    [0x100, 'allied base (far from the action)'],
    [0x200, 'carrier: start airborne at 140, no runway offset'],
    [0x400, 'base: never a patrol waypoint'],
    [0x800, 'disabled'],
    [0x002, 'bit 0x002'],
    [0x004, 'bit 0x004'],
    [0x010, 'bit 0x010'],
    [0x020, 'bit 0x020'],
    [0x040, 'bit 0x040'],
    [0x080, 'bit 0x080']
];
const CELL_BITS: [number, string][] = [
    [0x01, 'no random targets (bit 0)'],
    [0x02, 'no random targets (bit 1)'],
    [0x10, 'cleared at random by difficulty'],
    [0x04, 'bit 2'],
    [0x08, 'bit 3'],
    [0x20, 'bit 5'],
    [0x40, 'bit 6'],
    [0x80, 'bit 7']
];
const SECTION_LABEL: Record<Section, string> = {
    reserved: 'Mission target slots',
    ground: 'Ground units (SAM sites / ships)',
    site: 'Sites (waypoints / patrols)',
    base: 'Home base candidates'
};
const SECTION_COLOR: Record<Section, string> = { reserved: '#888', ground: '#f44', site: '#ff5', base: '#5ff' };

// ------------------------------------------------------------------ state
let files: GameFiles | null = null;
let theater: Theater = THEATERS[0];
let wld: WldFile | null = null;
let fileName = '';
let undoStack: string[] = [];
let redoStack: string[] = [];
let sel = -1;
let selCell = -1;
let tab = 'objects';
const view = { scale: 0, x: 0, y: 0 }; // px per map unit, map coords of the canvas' top-left corner
const terrainCache = new Map<string, HTMLCanvasElement | null>();
const linesCache = new Map<string, TerrainLines | null>();
let measure: { x0: number; y0: number; x1: number; y1: number } | null = null;
let cursor: { x: number; y: number } | null = null;

const canvas = $<HTMLCanvasElement>('map');
const ctx = canvas.getContext('2d')!;
const theaterSel = $<HTMLSelectElement>('theater');
const layer = (id: string) => $<HTMLInputElement>(id).checked;

// ------------------------------------------------------------------ files
theaterSel.innerHTML = THEATERS.map(t => `<option value="${t.index}">${t.name}</option>`).join('');
theaterSel.disabled = false;

function savedCopy(t: Theater): Uint8Array | null {
    const s = localStorage.getItem(SAVE_PREFIX + t.world);
    return s ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : null;
}

function updateGameState() {
    const inGame = savedCopy(theater) !== null;
    $('game-state').textContent = inGame ? `Game uses the edited ${theater.world}` : `Game uses the original ${theater.world}`;
    $<HTMLButtonElement>('revert').disabled = !(files?.has(theater.world) || inGame);
}

function setWld(w: WldFile, name: string) {
    wld = w;
    fileName = name;
    undoStack = [];
    redoStack = [];
    sel = -1;
    selCell = -1;
    for (const id of ['download', 'use-in-game']) $<HTMLButtonElement>(id).disabled = false;
    refreshAll();
}

function loadTheater(t: Theater, preferSaved = true) {
    theater = t;
    theaterSel.value = String(t.index);
    const saved = preferSaved ? savedCopy(t) : null;
    try {
        if (saved) setWld(parseWld(saved), t.world);
        else if (files?.has(t.world)) setWld(parseWld(files.get(t.world)), t.world);
        else {
            wld = null;
            refreshAll();
        }
    } catch (e) {
        alert(`Cannot read ${t.world}: ${(e as Error).message}`);
    }
    updateGameState();
    fitView();
}

function useFiles(f: GameFiles) {
    files = f;
    terrainCache.clear();
    linesCache.clear();
    $('pick-label').hidden = true;
    loadTheater(THEATERS.find(t => f.has(t.world)) ?? THEATERS[0]);
}

theaterSel.addEventListener('change', () => loadTheater(THEATERS[+theaterSel.value]));

$<HTMLInputElement>('pick').addEventListener('change', async e => {
    const list = (e.target as HTMLInputElement).files;
    if (list) useFiles(await GameFiles.fromFileList(list));
});

$<HTMLInputElement>('open').addEventListener('change', async e => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
        const w = parseWld(new Uint8Array(await f.arrayBuffer()));
        const t = THEATERS.find(t => t.world === f.name.toUpperCase());
        if (t) {
            theater = t;
            theaterSel.value = String(t.index);
        }
        setWld(w, f.name);
        updateGameState();
        fitView();
    } catch (err) {
        alert(`Cannot read ${f.name}: ${(err as Error).message}`);
    }
});

$('download').addEventListener('click', () => {
    if (!wld) return;
    const blob = new Blob([serializeWld(wld) as BlobPart], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName.toUpperCase().endsWith('.WLD') ? fileName : theater.world;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('use-in-game').addEventListener('click', () => {
    if (!wld) return;
    const errors = validateWld(wld).filter(i => i.level === 'error');
    if (errors.length && !confirm(`This map has errors the game may not survive:\n${errors.map(e => '- ' + e.text).join('\n')}\n\nUse it anyway?`)) return;
    const bytes = serializeWld(wld);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    localStorage.setItem(SAVE_PREFIX + theater.world, btoa(bin));
    updateGameState();
});

$('revert').addEventListener('click', () => {
    if (!confirm(`Discard the edits and go back to the original ${theater.world}? The game will use the original too.`)) return;
    localStorage.removeItem(SAVE_PREFIX + theater.world);
    loadTheater(theater, false);
});

// ------------------------------------------------------------------ undo
function pushUndo() {
    if (!wld) return;
    undoStack.push(JSON.stringify(wld));
    if (undoStack.length > 200) undoStack.shift();
    redoStack = [];
    updateUndoButtons();
}

function undo(stack: string[], other: string[]) {
    if (!wld || stack.length === 0) return;
    other.push(JSON.stringify(wld));
    wld = JSON.parse(stack.pop()!) as WldFile;
    if (sel >= wld.objects.length) sel = -1;
    refreshAll();
}

function updateUndoButtons() {
    $<HTMLButtonElement>('undo').disabled = undoStack.length === 0;
    $<HTMLButtonElement>('redo').disabled = redoStack.length === 0;
}

$('undo').addEventListener('click', () => undo(undoStack, redoStack));
$('redo').addEventListener('click', () => undo(redoStack, undoStack));

// ------------------------------------------------------------------ terrain
/** The theater's rivers and roads (see terrainLines), or null without its files. */
function linesFor(t: Theater): TerrainLines | null {
    if (!files) return null;
    if (linesCache.has(t.region)) return linesCache.get(t.region)!;
    let l: TerrainLines | null = null;
    try {
        l = terrainLines({
            shapes: parse3D3(files.get(t.region + '.3D3')),
            grid: parse3DG(files.get(t.region + '.3DG')),
            tiles: parse3DT(files.get(t.region + '.3DT')),
            theater: t.index
        });
    } catch (e) {
        console.warn(`No rivers or roads for ${t.name}:`, e);
    }
    linesCache.set(t.region, l);
    return l;
}

/** Map-unit segments as one path: stroked twice, a dark casing under the colour. */
function strokeSegs(lists: number[][], color: string, width: number) {
    ctx.beginPath();
    for (const segs of lists)
        for (let i = 0; i < segs.length; i += 4) {
            const [ax, ay] = toScreen(segs[i], segs[i + 1]);
            const [bx, by] = toScreen(segs[i + 2], segs[i + 3]);
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
        }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0006';
    ctx.lineWidth = width + 2;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.lineCap = 'butt';
}

function drawLines(l: TerrainLines) {
    // wider as the map grows: about 30 m of road, 60 m of river, at least a pixel and a half
    const w = (m: number) => Math.max(1.5, Math.min(6, m * view.scale * (UNITS_PER_KM / 1000)));
    if (layer('l-rivers') && l.rivers.length) {
        // the LOD 2 and 3 grids draw the same rivers; the finer is enough
        const finest = l.rivers.reduce((a, b) => (b.lod < a.lod ? b : a));
        strokeSegs([finest.segs], '#4cf', w(60));
    }
    if (layer('l-roads')) strokeSegs(l.roads.map(r => r.segs), '#f2eee0', w(30));
}

function terrainFor(t: Theater): HTMLCanvasElement | null {
    if (!files) return null;
    if (terrainCache.has(t.region)) return terrainCache.get(t.region)!;
    let c: HTMLCanvasElement | null = null;
    try {
        const src = {
            shapes: parse3D3(files.get(t.region + '.3D3')),
            grid: parse3DG(files.get(t.region + '.3DG')),
            tiles: parse3DT(files.get(t.region + '.3DT')),
            theater: t.index
        };
        const img = renderTerrain(src, TERRAIN_PX);
        const pal = buildPalette(false, 6, 1); // EGAME's day palette with MGRAPHIC DAC set 1
        c = document.createElement('canvas');
        c.width = c.height = img.size;
        const cc = c.getContext('2d')!;
        const data = cc.createImageData(img.size, img.size);
        for (let i = 0; i < img.pixels.length; i++) {
            const k = img.pixels[i];
            if (k === 0xff) continue;
            data.data.set(pal.subarray(k * 4, k * 4 + 4), i * 4);
        }
        cc.putImageData(data, 0, 0);
    } catch (e) {
        console.warn(`No terrain for ${t.name}:`, e);
    }
    terrainCache.set(t.region, c);
    return c;
}

// ------------------------------------------------------------------ view
const toScreen = (x: number, y: number) => [(x - view.x) * view.scale, (y - view.y) * view.scale] as const;
const toMap = (sx: number, sy: number) => [sx / view.scale + view.x, sy / view.scale + view.y] as const;

function fitView() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    view.scale = Math.min(w, h) / MAP_SIZE * 0.96;
    view.x = -(w / view.scale - MAP_SIZE) / 2;
    view.y = -(h / view.scale - MAP_SIZE) / 2;
    draw();
}

function zoomAt(sx: number, sy: number, factor: number) {
    const [mx, my] = toMap(sx, sy);
    view.scale = Math.min(Math.max(view.scale * factor, 0.005), 8);
    view.x = mx - sx / view.scale;
    view.y = my - sy / view.scale;
    draw();
}

function objectLabel(w: WldFile, o: WldObject): string {
    const place = nameAt(w, o.unitRef);
    const type = nameAt(w, o.objectIdx & 0x7f);
    let s = o.unitRef ? place : type || '(unnamed)';
    if (o.unitRef && type && type !== place) s += ` · ${type}`;
    if (o.unitType > 0) s += ` [${SAM_NAMES[o.unitType] ?? 'unit ' + o.unitType}]`;
    return s;
}

let drawQueued = false;
function draw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => {
        drawQueued = false;
        drawNow();
    });
}

function drawNow() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const [x0, y0] = toScreen(0, 0);
    const side = MAP_SIZE * view.scale;
    ctx.fillStyle = '#012';
    ctx.fillRect(x0, y0, side, side);
    const terrain = layer('l-terrain') ? terrainFor(theater) : null;
    if (terrain) {
        ctx.imageSmoothingEnabled = view.scale * MAP_SIZE < terrain.width;
        ctx.drawImage(terrain, x0, y0, side, side);
    }
    if (layer('l-rivers') || layer('l-roads')) {
        const lines = linesFor(theater);
        if (lines) drawLines(lines);
    }
    const cell = GRID_CELL * view.scale;
    if (wld && (layer('l-cells') || tab === 'cells')) {
        ctx.font = '10px monospace';
        for (let i = 0; i < 256; i++) {
            const v = wld.terrainGrid[i];
            const cx = x0 + (i & 15) * cell, cy = y0 + (i >> 4) * cell;
            if (v & 3) {
                ctx.fillStyle = '#0008';
                ctx.fillRect(cx, cy, cell, cell);
            }
            if (v & 0x10) {
                ctx.strokeStyle = '#f80';
                ctx.lineWidth = 2;
                ctx.strokeRect(cx + 3, cy + 3, cell - 6, cell - 6);
            }
            if (v && cell > 28) {
                ctx.fillStyle = '#ff5';
                ctx.fillText(hex(v, 2), cx + 4, cy + 12);
            }
        }
    }
    if (layer('l-grid') || tab === 'cells') {
        ctx.strokeStyle = '#ffffff30';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
            ctx.moveTo(x0 + i * cell, y0);
            ctx.lineTo(x0 + i * cell, y0 + side);
            ctx.moveTo(x0, y0 + i * cell);
            ctx.lineTo(x0 + side, y0 + i * cell);
        }
        ctx.stroke();
    }
    if (wld && selCell >= 0 && tab === 'cells') {
        ctx.strokeStyle = '#ff5';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + (selCell & 15) * cell, y0 + (selCell >> 4) * cell, cell, cell);
    }
    ctx.strokeStyle = '#2a2';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, side, side);

    if (wld) drawObjects(wld);
    if (measure) drawMeasure(measure);
    updateStatus();
}

function drawObjects(w: WldFile) {
    const labels = layer('l-labels');
    ctx.font = '12px monospace';
    ctx.textBaseline = 'middle';
    w.objects.forEach((o, i) => {
        if (i < FIRST_REAL_ITEM) return;
        const [sx, sy] = toScreen(o.x, o.y);
        const sec = sectionOf(w, i);
        ctx.fillStyle = SECTION_COLOR[sec];
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (sec === 'ground') {
            ctx.moveTo(sx, sy - 6);
            ctx.lineTo(sx + 5.5, sy + 4);
            ctx.lineTo(sx - 5.5, sy + 4);
            ctx.closePath();
        } else if (sec === 'base') ctx.rect(sx - 4.5, sy - 4.5, 9, 9);
        else ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (o.targetFlags & 0x800) {
            ctx.strokeStyle = '#f00';
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy - 6);
            ctx.lineTo(sx + 6, sy + 6);
            ctx.stroke();
        }
        if (i === sel) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sx, sy, 10, 0, Math.PI * 2);
            ctx.stroke();
        }
    });
    // labels after the markers, the selected one first; each moves up or down until it does not overlap one already placed
    const order = w.objects.map((_, i) => i).filter(i => i >= FIRST_REAL_ITEM && (labels || i === sel));
    order.sort((a, b) => (b === sel ? 1 : 0) - (a === sel ? 1 : 0));
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    for (const i of order) {
        const o = w.objects[i];
        const [sx, sy] = toScreen(o.x, o.y);
        const text = objectLabel(w, o);
        const tw = ctx.measureText(text).width;
        let ly = sy;
        for (const dy of [0, 13, -13, 26, -26, 39, -39]) {
            const r = { x0: sx + 9, y0: sy + dy - 6, x1: sx + 9 + tw, y1: sy + dy + 6 };
            if (!placed.some(p => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)) {
                ly = sy + dy;
                placed.push(r);
                break;
            }
        }
        if (ly !== sy) {
            ctx.strokeStyle = '#fff8';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(sx + 4, sy);
            ctx.lineTo(sx + 8, ly);
            ctx.stroke();
        }
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#000';
        ctx.strokeText(text, sx + 9, ly);
        ctx.fillStyle = i === sel ? '#fff' : SECTION_COLOR[sectionOf(w, i)];
        ctx.fillText(text, sx + 9, ly);
    }
}

function drawMeasure(m: NonNullable<typeof measure>) {
    const [ax, ay] = toScreen(m.x0, m.y0);
    const [bx, by] = toScreen(m.x1, m.y1);
    ctx.strokeStyle = '#fff';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    const d = Math.hypot(m.x1 - m.x0, m.y1 - m.y0);
    const bearing = (Math.atan2(m.x1 - m.x0, -(m.y1 - m.y0)) * 180 / Math.PI + 360) % 360;
    const text = `${(d / UNITS_PER_KM).toFixed(1)} km · ${Math.round(d)} units · ${bearing.toFixed(0)}°`;
    ctx.font = '12px monospace';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeText(text, bx + 8, by - 10);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, bx + 8, by - 10);
}

function updateStatus() {
    let s = '';
    if (cursor) {
        const x = Math.round(cursor.x), y = Math.round(cursor.y);
        s = `x ${x}  y ${y}  (${(x / UNITS_PER_KM).toFixed(1)}, ${(y / UNITS_PER_KM).toFixed(1)} km)`;
        if (x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE) {
            const c = (x >> 11) + (y >> 11) * 16;
            s += `  cell ${x >> 11},${y >> 11}` + (wld ? ` = ${hex(wld.terrainGrid[c], 2)}` : '');
        }
    }
    if (!wld) s = (files ? `No ${theater.world} in the game folder. ` : 'Choose the game folder or open a .WLD file. ') + s;
    $('status').textContent = s;
}

new ResizeObserver(() => (view.scale ? draw() : fitView())).observe(canvas);
for (const id of ['l-terrain', 'l-rivers', 'l-roads', 'l-grid', 'l-cells', 'l-labels']) $(id).addEventListener('change', draw);

// ------------------------------------------------------------------ mouse
function hitObject(sx: number, sy: number): number {
    if (!wld) return -1;
    let best = -1, bestD = 9;
    wld.objects.forEach((o, i) => {
        if (i < FIRST_REAL_ITEM) return;
        const [ox, oy] = toScreen(o.x, o.y);
        const d = Math.hypot(ox - sx, oy - sy);
        if (d < bestD) {
            bestD = d;
            best = i;
        }
    });
    return best;
}

const clampCoord = (v: number) => Math.min(MAP_SIZE - 1, Math.max(0, Math.round(v)));
const snap = (v: number) => ($<HTMLInputElement>('snap').checked ? Math.round(v / 64) * 64 : v);

let drag: { mode: 'pan' | 'move' | 'measure'; sx: number; sy: number; moved: boolean; vx: number; vy: number } | null = null;

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => {
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (e.button === 2) {
        const [mx, my] = toMap(sx, sy);
        measure = { x0: mx, y0: my, x1: mx, y1: my };
        drag = { mode: 'measure', sx, sy, moved: false, vx: 0, vy: 0 };
        draw();
        return;
    }
    if (e.button !== 0) return;
    const hit = tab === 'cells' ? -1 : hitObject(sx, sy);
    if (hit >= 0) {
        select(hit);
        drag = { mode: 'move', sx, sy, moved: false, vx: 0, vy: 0 };
    } else drag = { mode: 'pan', sx, sy, moved: false, vx: view.x, vy: view.y };
});

window.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const [mx, my] = toMap(sx, sy);
    cursor = { x: mx, y: my };
    if (drag) {
        if (!drag.moved && Math.hypot(sx - drag.sx, sy - drag.sy) < 3) return draw();
        if (drag.mode === 'pan') {
            view.x = drag.vx - (sx - drag.sx) / view.scale;
            view.y = drag.vy - (sy - drag.sy) / view.scale;
        } else if (drag.mode === 'move' && wld && sel >= 0) {
            if (!drag.moved) pushUndo();
            const o = wld.objects[sel];
            o.x = clampCoord(snap(mx));
            o.y = clampCoord(snap(my));
        } else if (drag.mode === 'measure' && measure) {
            measure.x1 = mx;
            measure.y1 = my;
        }
        drag.moved = true;
    }
    draw();
});

window.addEventListener('mouseup', e => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.mode === 'measure') {
        if (!d.moved) measure = null;
        draw();
        return;
    }
    if (d.mode === 'move' && d.moved) refreshPanels();
    if (d.mode === 'pan' && !d.moved && e.target === canvas) {
        const [mx, my] = toMap(d.sx, d.sy);
        if (tab === 'cells' && mx >= 0 && my >= 0 && mx < MAP_SIZE && my < MAP_SIZE) {
            selCell = (Math.floor(mx) >> 11) + (Math.floor(my) >> 11) * 16;
            renderCellEditor();
        } else select(-1);
    }
    draw();
});

canvas.addEventListener('mouseleave', () => {
    cursor = null;
    draw();
});

canvas.addEventListener(
    'wheel',
    e => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        zoomAt(e.clientX - r.left, e.clientY - r.top, Math.pow(1.2, -e.deltaY / 100));
    },
    { passive: false }
);

canvas.addEventListener('dblclick', e => {
    const r = canvas.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, 2);
});

window.addEventListener('keydown', e => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) undo(redoStack, undoStack);
        else undo(undoStack, redoStack);
        return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        undo(redoStack, undoStack);
        return;
    }
    if (e.key === 'Home') return fitView();
    if (e.key === 'Escape' && measure) {
        measure = null;
        return draw();
    }
    if (!wld || sel < FIRST_REAL_ITEM) return;
    if (e.key === 'Delete') {
        e.preventDefault();
        deleteSelected();
        return;
    }
    const step = $<HTMLInputElement>('snap').checked ? 64 : e.shiftKey ? 16 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d) {
        e.preventDefault();
        pushUndo();
        const o = wld.objects[sel];
        o.x = clampCoord(o.x + d[0]);
        o.y = clampCoord(o.y + d[1]);
        refreshPanels();
        draw();
    }
});

// ------------------------------------------------------------------ tabs & panels
for (const b of document.querySelectorAll<HTMLButtonElement>('#tabs button')) {
    b.addEventListener('click', () => showTab(b.dataset.tab!));
}

function showTab(name: string) {
    tab = name;
    for (const b of document.querySelectorAll<HTMLButtonElement>('#tabs button')) b.classList.toggle('active', b.dataset.tab === name);
    for (const s of document.querySelectorAll<HTMLElement>('.tab')) s.hidden = s.id !== 'tab-' + name;
    refreshPanels();
    draw();
}

function select(i: number) {
    sel = i;
    if (i >= 0 && tab !== 'objects') showTab('objects');
    refreshPanels();
    draw();
}

function centerOn(i: number) {
    if (!wld) return;
    const o = wld.objects[i];
    view.x = o.x - canvas.clientWidth / 2 / view.scale;
    view.y = o.y - canvas.clientHeight / 2 / view.scale;
    draw();
}

function refreshAll() {
    updateUndoButtons();
    refreshPanels();
    draw();
}

function refreshPanels() {
    updateUndoButtons();
    const issues = wld ? validateWld(wld) : [];
    const fileTab = document.querySelector<HTMLButtonElement>('#tabs button[data-tab="file"]')!;
    fileTab.textContent = issues.some(i => i.level === 'error') ? 'File ⚠' : 'File';
    if (tab === 'objects') {
        renderObjectEditor();
        renderObjectList();
    } else if (tab === 'names') renderNames();
    else if (tab === 'flights') renderFlights();
    else if (tab === 'cells') renderCellEditor();
    else renderFileInfo(issues);
}

/** Apply an edit made from a form control. */
function edit(fn: (w: WldFile) => void) {
    if (!wld) return;
    pushUndo();
    fn(wld);
    refreshPanels();
    draw();
}

function nameOptions(w: WldFile, current: number, withTypeHint: boolean): string {
    let html = '';
    const n = Math.max(MAX_NAMES, current + 1);
    for (let i = 0; i < n; i++) {
        const s = nameAt(w, i);
        const hint = withTypeHint && w.objectTypeTable[i] ? ` {cat ${w.objectTypeTable[i]}}` : '';
        if (!s && i !== 0 && i !== current) continue;
        html += `<option value="${i}" ${i === current ? 'selected' : ''}>${i}: ${esc(s || '(none)')}${hint}</option>`;
    }
    return html;
}

function renderObjectEditor() {
    const box = $('obj-editor');
    if (!wld || sel < FIRST_REAL_ITEM || sel >= wld.objects.length) {
        box.innerHTML = '';
        return;
    }
    const w = wld;
    const o = w.objects[sel];
    const sec = sectionOf(w, sel);
    const samOpts = SAM_NAMES.map((s, i) => `<option value="${i}" ${i === o.unitType ? 'selected' : ''}>${i}: ${esc(s || '-')}</option>`).join('') +
        (o.unitType < 0 || o.unitType >= SAM_NAMES.length ? `<option value="${o.unitType}" selected>${o.unitType}</option>` : '');
    const flags = TARGET_FLAG_BITS.map(([b, label]) => `<label><input type="checkbox" data-bit="${b}" ${o.targetFlags & b ? 'checked' : ''}/> ${hex(b, 3)} ${esc(label)}</label>`).join('');
    const refs = objectReferences(w, sel);
    box.innerHTML = `
        <table class="form">
        <tr><td>Object</td><td>#${sel} · <span style="color:${SECTION_COLOR[sec]}">${SECTION_LABEL[sec]}</span></td></tr>
        <tr><td>Place name</td><td><select id="f-unitRef">${nameOptions(w, o.unitRef, false)}</select></td></tr>
        <tr><td>Type</td><td><select id="f-type">${nameOptions(w, o.objectIdx & 0x7f, true)}</select>
            high bits <input type="text" id="f-typeHi" value="${hex(o.objectIdx & ~0x7f, 3)}" size="5"/></td></tr>
        <tr><td>x / y</td><td><input type="number" id="f-x" min="0" max="${MAP_SIZE - 1}" value="${o.x}"/> <input type="number" id="f-y" min="0" max="${MAP_SIZE - 1}" value="${o.y}"/></td></tr>
        <tr><td></td><td class="dim">${(o.x / UNITS_PER_KM).toFixed(1)} km E, ${(o.y / UNITS_PER_KM).toFixed(1)} km S of the NW corner</td></tr>
        <tr><td>SAM / unit</td><td><select id="f-unitType">${samOpts}</select></td></tr>
        <tr><td>Flags</td><td><input type="text" id="f-flags" value="${hex(o.targetFlags)}" size="7"/></td></tr>
        <tr><td></td><td class="flags">${flags}</td></tr>
        <tr><td>Occupant</td><td><input type="number" id="f-occupant" value="${o.occupantType}"/> <span class="dim">${esc(PLANE_NAMES[o.occupantType] ?? '')}</span></td></tr>
        <tr><td>Patrols</td><td><input type="number" id="f-patrol" value="${o.patrolCount}"/></td></tr>
        </table>
        <div class="row" style="margin-top:6px">
            <button id="f-center">Centre</button>
            <button id="f-dup">Duplicate</button>
            <button id="f-del" ${refs.length ? `disabled title="Used by flight unit ${refs.join(', ')}"` : ''}>Delete</button>
        </div>`;
    const num = (id: string, fn: (v: number) => void) =>
        $<HTMLInputElement>(id).addEventListener('change', e => {
            const v = Number((e.target as HTMLInputElement).value);
            if (Number.isFinite(v)) edit(() => fn(v));
        });
    const parseNum = (s: string) => (s.trim().toLowerCase().startsWith('0x') ? parseInt(s, 16) : parseInt(s, 10));
    $<HTMLSelectElement>('f-unitRef').addEventListener('change', e => edit(() => (o.unitRef = +(e.target as HTMLSelectElement).value)));
    $<HTMLSelectElement>('f-type').addEventListener('change', e => edit(() => (o.objectIdx = (o.objectIdx & ~0x7f) | +(e.target as HTMLSelectElement).value)));
    $<HTMLInputElement>('f-typeHi').addEventListener('change', e => {
        const v = parseNum((e.target as HTMLInputElement).value);
        if (Number.isFinite(v)) edit(() => (o.objectIdx = ((v & ~0x7f) | (o.objectIdx & 0x7f)) << 16 >> 16));
    });
    num('f-x', v => (o.x = clampCoord(v)));
    num('f-y', v => (o.y = clampCoord(v)));
    $<HTMLSelectElement>('f-unitType').addEventListener('change', e => edit(() => (o.unitType = +(e.target as HTMLSelectElement).value)));
    $<HTMLInputElement>('f-flags').addEventListener('change', e => {
        const v = parseNum((e.target as HTMLInputElement).value);
        if (Number.isFinite(v)) edit(() => (o.targetFlags = (v << 16) >> 16));
    });
    for (const cb of box.querySelectorAll<HTMLInputElement>('.flags input')) {
        cb.addEventListener('change', () => edit(() => (o.targetFlags = ((o.targetFlags ^ +cb.dataset.bit!) << 16) >> 16)));
    }
    num('f-occupant', v => (o.occupantType = v));
    num('f-patrol', v => (o.patrolCount = v));
    $('f-center').addEventListener('click', () => centerOn(sel));
    $('f-dup').addEventListener('click', () => {
        if (sec === 'reserved') return;
        let at = -1;
        edit(w => (at = insertObject(w, sec, { ...o, x: clampCoord(o.x + 128), y: clampCoord(o.y + 128) })));
        select(at);
    });
    $('f-del').addEventListener('click', deleteSelected);
}

function deleteSelected() {
    if (!wld || sel < FIRST_REAL_ITEM) return;
    if (objectReferences(wld, sel).length) return alert('A flight unit uses this object as its waypoint; change the flight unit first.');
    edit(w => removeObject(w, sel));
    sel = -1;
    refreshPanels();
}

function renderObjectList() {
    const box = $('obj-list');
    if (!wld) {
        box.innerHTML = '';
        return;
    }
    const w = wld;
    let html = '<table class="list">';
    let last: Section | null = null;
    w.objects.forEach((o, i) => {
        if (i < FIRST_REAL_ITEM) return;
        const sec = sectionOf(w, i);
        if (sec !== last) {
            last = sec;
            html += `<tr class="sec"><td colspan="3">${SECTION_LABEL[sec]}</td></tr>`;
        }
        html += `<tr data-i="${i}" class="${i === sel ? 'sel' : ''}"><td class="dim">${i}</td><td>${esc(objectLabel(w, o))}</td><td class="dim">${o.x},${o.y}</td></tr>`;
    });
    html += '</table>';
    html += `<p class="dim">${w.objects.length} / ${MAX_OBJECTS} objects</p>`;
    box.innerHTML = html;
    for (const tr of box.querySelectorAll<HTMLTableRowElement>('tr[data-i]')) {
        tr.addEventListener('click', () => select(+tr.dataset.i!));
        tr.addEventListener('dblclick', () => centerOn(+tr.dataset.i!));
    }
    box.querySelector('tr.sel')?.scrollIntoView({ block: 'nearest' });
}

$('add').addEventListener('click', () => {
    if (!wld) return;
    if (wld.objects.length >= MAX_OBJECTS) return alert(`The game holds at most ${MAX_OBJECTS} objects.`);
    const section = $<HTMLSelectElement>('add-section').value as Exclude<Section, 'reserved'>;
    const [mx, my] = toMap(canvas.clientWidth / 2, canvas.clientHeight / 2);
    // start from a neighbour of the same kind so the type fields are sensible
    const w = wld;
    const like = w.objects.find((_, i) => i >= FIRST_REAL_ITEM && sectionOf(w, i) === section);
    const o: WldObject = like
        ? { ...like, unitRef: 0, x: clampCoord(snap(mx)), y: clampCoord(snap(my)), occupantType: 0, patrolCount: 0 }
        : { unitRef: 0, x: clampCoord(snap(mx)), y: clampCoord(snap(my)), unitType: 0, targetFlags: 0, occupantType: 0, patrolCount: 0, objectIdx: 0 };
    let at = -1;
    edit(w => (at = insertObject(w, section, o)));
    select(at);
});

function renderNames() {
    const box = $('names');
    if (!wld) {
        box.innerHTML = '';
        return;
    }
    const w = wld;
    const used = new Map<number, string[]>();
    const note = (i: number, s: string) => used.set(i, [...(used.get(i) ?? []), s]);
    w.objects.forEach((o, i) => {
        if (i < FIRST_REAL_ITEM) return;
        if (o.unitRef) note(o.unitRef, `place of #${i}`);
        note(o.objectIdx & 0x7f, `type of #${i}`);
    });
    const bytes = nameTableBytes(w).length;
    $('names-usage').innerHTML = `<p class="${bytes > NAME_TABLE_SIZE ? 'err' : 'ok'}">${bytes} / ${NAME_TABLE_SIZE} bytes</p>`;
    let html = '<table class="form">';
    for (let i = 1; i < MAX_NAMES; i++) {
        const u = used.get(i) ?? [];
        const cat = w.objectTypeTable[i];
        html += `<tr><td>${i}</td><td><input type="text" data-i="${i}" maxlength="40" value="${esc(nameAt(w, i))}"/>
            <div class="dim">${cat ? `category ${cat}; ` : ''}${u.length ? esc(u.slice(0, 4).join(', ')) + (u.length > 4 ? ` +${u.length - 4}` : '') : ''}</div></td></tr>`;
    }
    html += '</table>';
    box.innerHTML = html;
    for (const inp of box.querySelectorAll<HTMLInputElement>('input[data-i]')) {
        inp.addEventListener('change', () => {
            const i = +inp.dataset.i!;
            const v = inp.value.replace(/[^\x20-\x7e]/g, '');
            edit(w => {
                while (w.names.length <= i) w.names.push('');
                w.names[i] = v;
            });
        });
    }
}

function renderFlights() {
    const box = $('flights');
    if (!wld) {
        box.innerHTML = '';
        return;
    }
    const w = wld;
    const planeOpts = (cur: number) =>
        PLANE_NAMES.map((s, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${i}: ${esc(s)}</option>`).join('') +
        (cur < 0 || cur >= PLANE_NAMES.length ? `<option value="${cur}" selected>${cur}</option>` : '');
    let html = '<table class="form"><tr><th>#</th><th>plane</th><th>flags</th><th></th></tr>';
    w.flights.forEach((f, k) => {
        html += `<tr><td>${k}</td><td><select data-k="${k}" data-f="planeType">${planeOpts(f.planeType)}</select></td>
            <td><input type="text" size="6" data-k="${k}" data-f="flags" value="${hex(f.flags)}"/></td>
            <td><button data-del="${k}" title="Remove">✕</button></td></tr>
            <tr><td></td><td colspan="3" class="dim">extra bytes ${f.reserved.map(b => b.toString(16).padStart(2, '0')).join(' ')}${f.waypointIdx ? `; waypoint #${f.waypointIdx}` : ''}</td></tr>`;
    });
    html += '</table>';
    html += `<div class="row" style="margin-top:6px"><button id="fl-add" ${w.flights.length >= MAX_FLIGHT_UNITS ? 'disabled' : ''}>Add flight unit</button><span class="dim">${w.flights.length} / ${MAX_FLIGHT_UNITS}</span></div>`;
    box.innerHTML = html;
    for (const el of box.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-f]')) {
        el.addEventListener('change', () => {
            const k = +el.dataset.k!;
            const s = el.value.trim().toLowerCase();
            const v = s.startsWith('0x') ? parseInt(s, 16) : parseInt(s, 10);
            if (!Number.isFinite(v)) return;
            edit(w => ((w.flights[k] as unknown as Record<string, number>)[el.dataset.f!] = (v << 16) >> 16));
        });
    }
    for (const b of box.querySelectorAll<HTMLButtonElement>('[data-del]')) {
        b.addEventListener('click', () => edit(w => w.flights.splice(+b.dataset.del!, 1)));
    }
    $('fl-add')?.addEventListener('click', () =>
        edit(w => {
            const last = w.flights[w.flights.length - 1];
            w.flights.push(
                last
                    ? { ...last, reserved: [...last.reserved] }
                    : { waypointIdx: 0, x: 0, y: 0, altitude: 0, xPrecise: 0, yPrecise: 0, heading: 0, pitch: 0, roll: 0, planeType: 0, flags: 1, maxSpeed: 0, fuel: 0, reserved: [0, 0, 0, 0, 0, 0] }
            );
        })
    );
}

function renderCellEditor() {
    const box = $('cell-editor');
    if (!wld || selCell < 0) {
        box.innerHTML = wld ? '<p class="dim">Click a cell on the map.</p>' : '';
        return;
    }
    const v = wld.terrainGrid[selCell];
    const col = selCell & 15, row = selCell >> 4;
    box.innerHTML = `
        <table class="form">
        <tr><td>Cell</td><td>${col}, ${row} · x ${col * GRID_CELL}-${(col + 1) * GRID_CELL - 1}, y ${row * GRID_CELL}-${(row + 1) * GRID_CELL - 1}</td></tr>
        <tr><td>Value</td><td><input type="text" id="c-val" size="5" value="${hex(v, 2)}"/></td></tr>
        <tr><td></td><td class="flags">${CELL_BITS.map(([b, l]) => `<label><input type="checkbox" data-bit="${b}" ${v & b ? 'checked' : ''}/> ${hex(b, 2)} ${esc(l)}</label>`).join('')}</td></tr>
        </table>`;
    const i = selCell;
    $<HTMLInputElement>('c-val').addEventListener('change', e => {
        const s = (e.target as HTMLInputElement).value.trim().toLowerCase();
        const n = s.startsWith('0x') ? parseInt(s, 16) : parseInt(s, 10);
        if (Number.isFinite(n)) edit(w => (w.terrainGrid[i] = n & 0xff));
    });
    for (const cb of box.querySelectorAll<HTMLInputElement>('.flags input')) {
        cb.addEventListener('change', () => edit(w => (w.terrainGrid[i] ^= +cb.dataset.bit!)));
    }
}

function renderFileInfo(issues: ReturnType<typeof validateWld>) {
    if (!wld) {
        $('file-info').innerHTML = '';
        $('issues').innerHTML = '';
        return;
    }
    const w = wld;
    const size = serializeWld(w).length;
    $('file-info').innerHTML = `<table class="form">
        <tr><td>File</td><td>${esc(fileName)}</td></tr>
        <tr><td>Theater</td><td>${esc(theater.name)}</td></tr>
        <tr><td>Size</td><td>${size} bytes</td></tr>
        <tr><td>Header word</td><td>${hex(w.magic)}</td></tr>
        <tr><td>Objects</td><td>${w.objects.length} (ground units 3-${w.groundUnitCount - 1}, sites ${w.groundUnitCount}-${w.worldObjectCount - 1}, bases ${w.worldObjectCount}-${w.objects.length - 1})</td></tr>
        <tr><td>Flight units</td><td>${w.flights.length}</td></tr>
        <tr><td>Name table</td><td>${nameTableBytes(w).length} bytes</td></tr>
        </table>`;
    $('issues').innerHTML = issues.length
        ? issues.map(i => `<p class="${i.level === 'error' ? 'err' : 'warn'}">${i.level}: ${esc(i.text)}</p>`).join('')
        : '<p class="ok">No problems found.</p>';
}

// ------------------------------------------------------------------ start
void GameFiles.fromDevServer().then(f => {
    if (f && THEATERS.some(t => f.has(t.world))) useFiles(f);
    else {
        updateGameState();
        fitView();
    }
});
