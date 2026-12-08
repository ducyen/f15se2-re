/**
 * Model viewer for the shape libraries of F-15 Strike Eagle II (.3D3) and
 * F-117A Nighthawk (.3DX), which share one engine. The flight libraries'
 * shapes are named from each game's aircraft and weapon tables.
 *
 * The game files come from the dev server (F15_DATA_DIR at gamedata/,
 * F117_DATA_DIR at gamedata117/) or a folder the user picks; nothing is
 * uploaded. The location hash (#game/FILE/shape) keeps the current shape.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { parse3D3 } from '../../data/formats';
import { GameFiles } from '../../data/gameFiles';
import { parse3DX } from '../../data/shape3dx';
import { buildPalette } from '../../render/palette';
import { readCatalog, type Catalog } from './catalog';
import { shapesFrom3D3, shapesFrom3DX, type ViewBody, type ViewPrim, type ViewShape } from './viewModel';

type Game = 'f15' | 'f117';

interface Source {
    id: string;
    label: string;
    game: Game;
    files: GameFiles;
}

const GAME_NAMES: Record<Game, string> = { f15: 'F-15 SE II', f117: 'F-117A' };
const FLIGHT_FILE: Record<Game, string> = { f15: '15FLT.3D3', f117: 'STFLT.3DX' };
const WANTED: Record<Game, RegExp> = { f15: /\.3d3$|^egame\.exe$/i, f117: /\.3dx$|^palettes\.pal$|^vgame\.exe$/i };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ui = {
    source: $<HTMLSelectElement>('source'),
    pick: $<HTMLInputElement>('pick'),
    file: $<HTMLSelectElement>('file'),
    lod: $<HTMLSelectElement>('lod'),
    palette: $<HTMLSelectElement>('palette'),
    painter: $<HTMLInputElement>('painter'),
    cull: $<HTMLInputElement>('cull'),
    prefixed: $<HTMLInputElement>('prefixed'),
    wire: $<HTMLInputElement>('wire'),
    axes: $<HTMLInputElement>('axes'),
    spin: $<HTMLInputElement>('spin'),
    filter: $<HTMLInputElement>('filter'),
    shapes: $<HTMLDivElement>('shapes'),
    info: $<HTMLDivElement>('info'),
    status: $<HTMLDivElement>('status'),
    view: $<HTMLDivElement>('view')
};

// ---------------------------------------------------------------- three.js

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
ui.view.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x203040);
const camera = new THREE.PerspectiveCamera(40, 1, 1, 1e6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
const model = new THREE.Group();
scene.add(model);

function resize() {
    const w = ui.view.clientWidth, h = ui.view.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(ui.view);

// ---------------------------------------------------------------- state

const sources: Source[] = [];
let source: Source | null = null;
let catalog: Catalog | null = null;
let shapes: ViewShape[] = [];
let current = 0;
let body: ViewBody | null = null;
let palette: Uint8Array = new Uint8Array(256 * 4);
/** One object per primitive of the current body, made when first drawn. */
let objects = new Map<ViewPrim, THREE.Object3D>();
let extras: THREE.Object3D[] = [];

function colorOf(index: number): THREE.Color {
    const i = (index & 0xff) * 4;
    return new THREE.Color().setRGB(palette[i] / 255, palette[i + 1] / 255, palette[i + 2] / 255, THREE.SRGBColorSpace);
}

function makeObject(p: ViewPrim): THREE.Object3D {
    const color = colorOf(p.color);
    const pos: number[] = [];
    if (p.kind === 'face') {
        for (let i = 1; i + 1 < p.pts.length; i++) for (const v of [p.pts[0], p.pts[i], p.pts[i + 1]]) pos.push(v.x, v.y, v.z);
    } else {
        for (const v of p.pts) pos.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (p.kind === 'face') return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    if (p.kind === 'line') return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color }));
    return new THREE.Points(g, new THREE.PointsMaterial({ color, size: 4, sizeAttenuation: false }));
}

function clearModel() {
    for (const o of [...objects.values(), ...extras]) {
        model.remove(o);
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material)?.dispose();
    }
    objects = new Map();
    extras = [];
}

function buildExtras() {
    for (const o of extras) model.remove(o);
    extras = [];
    if (!body) return;
    if (ui.wire.checked && body.edges.length > 0) {
        const pos = body.edges.flatMap(([a, b]) => [a.x, a.y, a.z, b.x, b.y, b.z]);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x80ff80, depthTest: false, transparent: true, opacity: 0.6 }));
        lines.renderOrder = 1e6;
        extras.push(lines);
    }
    if (ui.axes.checked) {
        const axes = new THREE.AxesHelper(body.radius * 1.3);
        (axes.material as THREE.Material).depthTest = false;
        axes.renderOrder = 1e6 + 1;
        extras.push(axes);
    }
    for (const o of extras) model.add(o);
}

/** Show the primitives the game would draw from the current eye position, in its order. */
function updateVisible() {
    if (!body) return;
    const eye = model.worldToLocal(camera.position.clone());
    const list = body.draw(eye, ui.cull.checked).filter(p => ui.prefixed.checked || !p.prefixed);
    for (const o of objects.values()) o.visible = false;
    const painter = ui.painter.checked;
    list.forEach((p, i) => {
        let o = objects.get(p);
        if (!o) {
            o = makeObject(p);
            objects.set(p, o);
            model.add(o);
        }
        o.visible = true;
        o.renderOrder = i;
        const m = (o as THREE.Mesh).material as THREE.Material;
        m.depthTest = !painter;
        m.depthWrite = !painter;
        m.polygonOffset = !painter;
        m.polygonOffsetFactor = 0;
        m.polygonOffsetUnits = -i;
    });
}

function frameCamera() {
    const r = body?.radius ?? 100;
    camera.near = r / 100;
    camera.far = r * 100;
    camera.position.set(-r * 1.6, r * 0.9, r * 2.2);
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.update();
}

let last = performance.now();
renderer.setAnimationLoop(now => {
    if (ui.spin.checked) model.rotation.y += (now - last) * 0.0004;
    last = now;
    controls.update();
    updateVisible();
    renderer.render(scene, camera);
});

// ---------------------------------------------------------------- UI

function setOptions(sel: HTMLSelectElement, items: [string, string][], value?: string) {
    sel.replaceChildren(...items.map(([v, label]) => new Option(label, v)));
    sel.disabled = items.length === 0;
    if (value !== undefined && items.some(([v]) => v === value)) sel.value = value;
}

function labelsOf(index: number): string[] {
    return ui.file.value === FLIGHT_FILE[source?.game ?? 'f15'] ? (catalog?.labels.get(index) ?? []) : [];
}

function shortLabel(labels: string[]): string {
    return labels.length > 4 ? `${labels.slice(0, 3).join(' / ')} / … (+${labels.length - 3})` : labels.join(' / ');
}

function renderList() {
    const q = ui.filter.value.trim().toLowerCase();
    const table = document.createElement('table');
    for (const s of shapes) {
        const labels = labelsOf(s.index);
        if (q && !String(s.index).startsWith(q) && !labels.some(l => l.toLowerCase().includes(q))) continue;
        const first = s.lods.find(l => l.body);
        const tr = table.insertRow();
        tr.dataset.index = String(s.index);
        tr.className = (s.index === current ? 'sel ' : '') + (first ? '' : 'bad');
        tr.insertCell().textContent = String(s.index);
        tr.cells[0].className = 'n';
        const name = tr.insertCell();
        name.textContent = shortLabel(labels);
        name.title = labels.join('\n');
        const stat = tr.insertCell();
        stat.className = 'stat';
        stat.textContent = first ? `${first.body!.stats}${s.lods.length > 1 ? ` ×${s.lods.length}` : ''}` : (s.error ?? s.lods[0]?.error ?? 'empty');
    }
    ui.shapes.replaceChildren(table);
    table.querySelector('tr.sel')?.scrollIntoView({ block: 'nearest' });
}

function selectShape(index: number, keepLod = false) {
    if (shapes.length === 0) return;
    current = Math.max(0, Math.min(shapes.length - 1, index));
    const s = shapes[current];
    const prevLod = ui.lod.value;
    setOptions(ui.lod, s.lods.map((l, i) => [String(i), `${l.label}${l.body ? '' : ' (error)'}`]), keepLod ? prevLod : undefined);
    if (!keepLod || ui.lod.value !== prevLod) ui.lod.value = String(Math.max(0, s.lods.findIndex(l => l.body)));
    showLod();
    renderList();
    location.replace(`#${source?.game}/${ui.file.value}/${current}`);
}

function showLod() {
    clearModel();
    const s = shapes[current];
    const lod = s?.lods[Number(ui.lod.value)];
    body = lod?.body ?? null;
    buildExtras();
    frameCamera();
    const labels = labelsOf(current);
    ui.status.textContent = `${GAME_NAMES[source!.game]} ${ui.file.value} #${current}${labels.length ? ` — ${shortLabel(labels)}` : ''}`;
    const colors = body ? [...new Set(body.draw({ x: 0, y: 0, z: 0 }, false).map(p => p.color))].sort((a, b) => a - b) : [];
    ui.info.textContent = [
        labels.length ? labels.join(', ') : '(no name in the game tables)',
        `LOD ${lod?.label ?? '-'} of ${s?.lods.length ?? 0}`,
        ...(body ? body.info : [lod?.error ?? s?.error ?? 'nothing to draw']),
        colors.length ? `colours: ${colors.map(c => c.toString(16).padStart(2, '0')).join(' ')}` : ''
    ]
        .filter(Boolean)
        .join('\n');
}

function loadPalette() {
    if (!source) return;
    if (source.game === 'f15') {
        palette = buildPalette(ui.palette.value === 'night', 0, 0);
    } else {
        const pal = source.files.has('PALETTES.PAL') ? source.files.get('PALETTES.PAL') : new Uint8Array(768);
        const base = Number(ui.palette.value) * 768;
        palette = new Uint8Array(256 * 4);
        for (let i = 0; i < 256; i++) {
            for (let c = 0; c < 3; c++) {
                const v = pal[base + i * 3 + c] & 0x3f;
                palette[i * 4 + c] = (v << 2) | (v >> 4);
            }
            palette[i * 4 + 3] = 255;
        }
    }
}

function loadFile(name: string, shape = 0) {
    if (!source) return;
    const bytes = source.files.get(name);
    try {
        shapes = source.game === 'f15' ? shapesFrom3D3(parse3D3(bytes)) : shapesFrom3DX(parse3DX(bytes));
    } catch (e) {
        shapes = [];
        ui.status.textContent = `${name}: ${(e as Error).message}`;
    }
    ui.file.value = name;
    selectShape(shape);
}

function useSource(id: string, file?: string, shape = 0) {
    source = sources.find(s => s.id === id) ?? null;
    if (!source) return;
    ui.source.value = id;
    const exeName = source.game === 'f15' ? 'EGAME.EXE' : 'VGAME.EXE';
    try {
        catalog = readCatalog(source.files.has(exeName) ? source.files.get(exeName) : null, source.game);
    } catch {
        catalog = null;
    }
    const files = source.files.names().filter(n => /\.3d[3x]$/i.test(n)).sort((a, b) => (a === FLIGHT_FILE[source!.game] ? -1 : b === FLIGHT_FILE[source!.game] ? 1 : a.localeCompare(b)));
    setOptions(ui.file, files.map(f => [f, f]));
    if (source.game === 'f15') {
        setOptions(ui.palette, [['day', 'day'], ['night', 'night']]);
    } else {
        const n = source.files.has('PALETTES.PAL') ? Math.floor(source.files.get('PALETTES.PAL').length / 768) : 1;
        setOptions(ui.palette, Array.from({ length: n }, (_, i) => [String(i), `PALETTES.PAL #${i}`]), String(Math.min(5, n - 1)));
    }
    loadPalette();
    const pick = file && files.includes(file) ? file : files[0];
    if (pick) loadFile(pick, shape);
}

function addSource(s: Source) {
    const i = sources.findIndex(o => o.id === s.id);
    if (i >= 0) sources.splice(i, 1);
    sources.push(s);
    setOptions(ui.source, sources.map(o => [o.id, o.label]));
}

ui.source.addEventListener('change', () => useSource(ui.source.value));
ui.file.addEventListener('change', () => loadFile(ui.file.value));
ui.lod.addEventListener('change', () => showLod());
ui.palette.addEventListener('change', () => {
    loadPalette();
    showLod();
});
for (const box of [ui.wire, ui.axes]) box.addEventListener('change', buildExtras);
ui.filter.addEventListener('input', renderList);
ui.shapes.addEventListener('click', e => {
    const tr = (e.target as HTMLElement).closest('tr');
    if (tr?.dataset.index) selectShape(Number(tr.dataset.index));
});
window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        selectShape(current + (e.key === 'ArrowDown' ? 1 : -1));
    }
});
ui.pick.addEventListener('change', async () => {
    const all = Array.from(ui.pick.files ?? []);
    const game: Game | null = all.some(f => f.name.toUpperCase() === 'STFLT.3DX') ? 'f117' : all.some(f => f.name.toUpperCase() === '15FLT.3D3') ? 'f15' : null;
    if (!game) {
        ui.status.textContent = 'No 15FLT.3D3 (F-15 SE II) or STFLT.3DX (F-117A) in that folder.';
        return;
    }
    const files = await GameFiles.fromFileList(all.filter(f => WANTED[game].test(f.name)));
    addSource({ id: `folder-${game}`, label: `${GAME_NAMES[game]} (folder)`, game, files });
    useSource(`folder-${game}`);
});

async function init() {
    ui.status.textContent = 'Loading…';
    const [f15, f117] = await Promise.all([
        GameFiles.fromDevServer('gamedata', n => WANTED.f15.test(n)),
        GameFiles.fromDevServer('gamedata117', n => WANTED.f117.test(n))
    ]);
    if (f15?.has(FLIGHT_FILE.f15)) addSource({ id: 'f15', label: GAME_NAMES.f15, game: 'f15', files: f15 });
    if (f117?.has(FLIGHT_FILE.f117)) addSource({ id: 'f117', label: GAME_NAMES.f117, game: 'f117', files: f117 });
    const [game, file, shape] = decodeURIComponent(location.hash.slice(1)).split('/');
    if (sources.length === 0) {
        ui.status.textContent = 'Pick a game folder (F-15 SE II or F-117A).';
        return;
    }
    useSource(sources.some(s => s.id === game) ? game : sources[0].id, file, Number(shape) || 0);
}

resize();
void init();
