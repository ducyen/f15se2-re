/**
 * F-117A: generate a mission with START (no menus), then fly it in VGAME
 * without rendering:  npx tsx tests/f117-start-headless.ts [frames]
 * Needs F117_DATA_DIR (web/.env.local).
 */
import fs from 'node:fs';
import path from 'node:path';
import { GameFiles } from '../src/data/gameFiles';
import { loadStart, startAutoMission } from '../src/f117/start/stboot';
import { D as SD } from '../src/f117/start/stdata.generated';
import { comm } from '../src/f117/start/comm';
import { loadVgame, vgStart, vgStep } from '../src/f117/vgboot';
import { timerTick } from '../src/f117/vgtimer';
import { D } from '../src/f117/vgdata.generated';
import { host } from '../src/egame/host';
import { vgKeyScan } from '../src/f117/vgext';
import { dataDir } from './headless';

const dir = dataDir('F117_DATA_DIR');
if (!dir) throw new Error('set F117_DATA_DIR');
const files = await GameFiles.fromFileList(fs.readdirSync(dir).filter(n => fs.statSync(path.join(dir, n)).isFile()).map(n => new File([fs.readFileSync(path.join(dir, n))], n)));
loadStart(files);
const code = await startAutoMission();
console.log(`START exit ${code.toString(16)}: theater ${comm.gameData.theater} targets`, SD.targets[0].targetIdx, SD.targets[1].targetIdx, 'types', SD.targets[0].missionType, SD.targets[1].missionType, 'start', SD.playerStartLoc);
{ const { conv, COMM_SEG } = await import('../src/f117/farmem'); const b = COMM_SEG * 16 + 0x7a; console.log('COMM world words', Array.from({ length: 6 }, (_, i) => conv[b + 2 * i] | (conv[b + 2 * i + 1] << 8))); }
// F117_DAY: a day mission (START picks night most of the time)
if (process.env.F117_DAY) comm.commData.nightMission = 0;
// F117_ROADS: wide roads (render/roads.ts)
if (process.env.F117_ROADS) (await import('../src/f117/vg3dx')).roadOptions.wide = true;
// F117_RIVERS: no river lines over the river polygons (vg3dx.ts)
if (process.env.F117_RIVERS) (await import('../src/f117/vg3dx')).roadOptions.rivers = true;
loadVgame(files);
vgStart();
console.log('VGAME started: aircraftCount', D.aircraftCount);
const frames = Number(process.argv[2] ?? 30);
for (let f = 0; f < frames; f++) {
    // F117_KEYS="frame:keyword,…": BIOS key words, F117_STICK="from:to:scan": a held stick key
    for (const k of (process.env.F117_KEYS ?? '').split(',').filter(Boolean)) { const [fr, kw] = k.split(':').map(Number); if (fr === f) host.keyQueue.push(kw); }
    for (const st of (process.env.F117_STICK ?? '').split(',').filter(Boolean)) { const [a, z, sc] = st.split(':').map(Number); if (f === a) vgKeyScan(sc); if (f === z) vgKeyScan(sc | 0x80); }
    for (let i = 0; i < Math.max(1, D.frameSyncWait); i++) timerTick();
    // F117_CLEARVIEW: a black view, to see the HUD alone
    if (process.env.F117_CLEARVIEW) { const { gfx } = await import('../src/c/gfx'); gfx.pages[1].fill(0, 0, D.viewHeight * 320); }
    const more = vgStep();
    if (process.env.F117_STATS && f % 20 === 0) { const { shapeStats: s } = await import("../src/f117/vg3dx"); console.log("shapes", s.calls, s.drawn, "roads", s.roads, "river lines", s.riverLines, "cut", s.riverCut, "squares", s.riverSquares, [...s.segs].slice(0, 30).join(" ")); s.calls = s.drawn = s.roads = s.riverLines = s.riverCut = s.riverSquares = 0; s.segs.clear(); }
    if (f % 10 === 0 || !more) console.log(`#${f} ri ${D.rollInput} pi ${D.pitchInput} x ${D.ourX} z ${D.ourZ} alt ${D.ourAlt} head ${D.ourHead & 0xffff} pitch ${D.ourPitch} spd ${D.ourSpeed} sx ${D.startX} sz ${D.startZ} st ${D.statusFlags} w3660 ${D.word_3660}`);
    if (!more) break;
}

// F117_PNG=out.png: page 0 (and page 2) with the DAC
if (process.env.F117_PNG) {
    const { encodePng } = await import('../tools/png');
    const { gfx } = await import('../src/c/gfx');
    const { dac } = await import('../src/f117/vgext');
    for (const n of [0, 2]) {
        const buf = Buffer.alloc(320 * 200 * 3);
        const pg = gfx.pages[n];
        for (let i = 0; i < 64000; i++) for (let c = 0; c < 3; c++) buf[i * 3 + c] = (dac[pg[i] * 3 + c] * 255 / 63) | 0;
        // F117_SCALE=k: k times larger, F117_CROP=h: only the top h rows
        const k = Number(process.env.F117_SCALE ?? 1), h = Number(process.env.F117_CROP ?? 200);
        const out = Buffer.alloc(320 * k * h * k * 3);
        for (let y = 0; y < h * k; y++) for (let x = 0; x < 320 * k; x++) buf.copy(out, (y * 320 * k + x) * 3, (((y / k) | 0) * 320 + ((x / k) | 0)) * 3, (((y / k) | 0) * 320 + ((x / k) | 0)) * 3 + 3);
        fs.writeFileSync(process.env.F117_PNG.replace(/\.png$/, `${n}.png`), encodePng(320 * k, h * k, out));
    }
}
// F117_DAC: the DAC around the ground bands and the colours used in the view's lower rows
if (process.env.F117_DAC) {
    const { gfx } = await import('../src/c/gfx');
    const { dac } = await import('../src/f117/vgext');
    const hex = (c: number) => `${c.toString(16)}:${[0, 1, 2].map(k => dac[c * 3 + k]).join(',')}`;
    const used = new Map<number, number>();
    for (let y = 60; y < 90; y++) for (let x = 0; x < 320; x++) { const c = gfx.pages[0][y * 320 + x]; used.set(c, (used.get(c) ?? 0) + 1); }
    console.log('view rows 60-89:', [...used].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n]) => `${hex(c)} x${n}`).join('  '));
    console.log('0x70..0x7f:', Array.from({ length: 16 }, (_, i) => hex(0x70 + i)).join(' '));
    const { D: VD } = await import("../src/f117/vgdata.generated");
    const c = VD.ilsColor & 0xff, tri = (a: Uint8Array) => [a[c * 3], a[c * 3 + 1], a[c * 3 + 2]].join(",");
    console.log("hud", c.toString(16), "night", VD.nightMission, "dac", tri(dac), "day", tri(VD.palDay), "nightPal", tri(VD.palNight), "dusk", tri(VD.mem.u8.subarray(0x194a)));
}
