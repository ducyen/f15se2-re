/**
 * Scripted headless flight: npx tsx tests/scenario.ts "<steps>" [theater] [seed]
 * steps: "key:0d3d*11 wait:210 down:15 wait:150 key:0e08 wait:60" (key words in hex,
 * one per frame; up/down/left/right hold an arrow for n frames; wait n frames).
 */
import { THEATERS } from '../src/data/gameFiles';
import { bootMission } from '../src/egame/boot';
import { D } from '../src/egame/egdata.generated';
import { kbdInt9Handler } from '../src/egame/eginput';
import { gameMainLoopStep } from '../src/egame/egsys';
import { egAdvanceFrameTick } from '../src/egame/egtick';
import { host } from '../src/egame/host';
import { loadGameFiles } from './headless';

const steps = (process.argv[2] ?? '').split(/\s+/).filter(Boolean);
const theater = THEATERS.find(t => t.index === Number(process.argv[3] ?? 3))!;
const seed = Number(process.argv[4] ?? 1234);
const files = (await loadGameFiles())!;
bootMission(files, { theater, difficulty: Number(process.env.DIFF ?? 1), detail: 2, seed });
let frame = 0;
// SND=1 logs the sound calls
if (process.env.SND) host.audio = { effect: id => console.log(`   #${frame} sound ${id}`), sample: n => console.log(`   #${frame} sample ${n}`), drone: () => {}, engine: () => {} };
const ARROW: Record<string, number> = { up: 0x48, down: 0x50, left: 0x4b, right: 0x4d };
let ticks = 0;
function tick(): boolean {
    // waitFrameSync(w): a frame takes w timer ticks (at least one)
    const k = Math.max(1, D.g_frameSyncWait);
    for (let i = 0; i < k; i++) egAdvanceFrameTick();
    ticks += k;
    const more = gameMainLoopStep();
    if (frame % 15 === 0 || !more) {
        if (!process.env.QUIET || frame % 300 === 0 || !more) console.log(`#${frame} t ${(ticks / 70).toFixed(1)}s S ${D.g_frameRateScaling} w ${D.g_frameSyncWait} a ${D.g_timeAccelMode} acc ${D.g_frameTimingAccum} alt ${D.g_viewZ} ground ${D.g_groundAltitude} vel ${D.g_velocity} pitch ${D.g_ourPitch} roll ${D.g_ourRoll} flags ${D.g_playerPlaneFlags.toString(16)} thr ${D.g_setThrust} dmg ${D.g_gunHits} end ${D.g_missionEndedFlag[0]} exit ${D.exitCode}`);
    }
    if (process.env.PROJ) for (let i = 0; i < 12; i++) { const p = D.g_projectiles[i]; if (p.ttl) console.log(`   proj${i} ttl ${p.ttl} spec ${p.specIdx} weap ${p.weaponIdx} lock ${p.targetLock} pos ${p.worldX},${p.worldY},${p.alt}`); }
    frame++;
    return more;
}
out: for (const s of steps) {
    const [k, arg] = s.split(':');
    if (k === 'key') {
        const [w, n] = arg.split('*');
        for (let i = 0; i < Number(n ?? 1); i++) {
            host.keyQueue.push(parseInt(w, 16));
            if (!tick()) break out;
        }
    } else if (k === 'wait') {
        for (let i = 0; i < Number(arg); i++) if (!tick()) break out;
    } else if (ARROW[k]) {
        kbdInt9Handler(ARROW[k]);
        for (let i = 0; i < Number(arg); i++) if (!tick()) break out;
        kbdInt9Handler(ARROW[k] | 0x80);
    }
}
