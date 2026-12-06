/**
 * Fly missions with random keys and stick input to shake out translation bugs:
 *   npx tsx tests/fuzz-headless.ts [missions] [frames]
 * Reports exceptions (with the frame and the last keys) and NaN state.
 */
import { THEATERS } from '../src/data/gameFiles';
import { bootMission, stepFramePaced } from '../src/egame/boot';
import { D } from '../src/egame/egdata.generated';
import { ExitSignal } from '../src/egame/egext';
import { kbdInt9Handler } from '../src/egame/eginput';
import { host } from '../src/egame/host';
import { loadGameFiles } from './headless';

const missions = Number(process.argv[2] ?? 4);
const frames = Number(process.argv[3] ?? 3000);
const files = (await loadGameFiles())!;
// weapons, views, radar, map zoom, countermeasures, gear, waypoints, autopilot, throttle
const KEYS = [0x0e08, 0x1c0d, 0x1f73, 0x326d, 0x2267, 0x3b00, 0x3c00, 0x3d00, 0x3e00, 0x3f00, 0x4000, 0x4100, 0x4200, 0x4300, 0x4400, 0x3920,
    0x1372, 0x2c7a, 0x2d78, 0x2166, 0x2e63, 0x2664, 0x1177, 0x1970, 0x1474, 0x0c2d, 0x0d3d, 0x2b5c, 0x1e61];
const ARROWS = [0x48, 0x50, 0x4b, 0x4d];
let seed = 99;
const rnd = (n: number) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed % n;
};
const theaters = THEATERS.filter(t => files.has(t.world));
for (let m = 0; m < missions; m++) {
    const theater = theaters[m % theaters.length];
    bootMission(files, { theater, difficulty: m % 4, detail: 2, seed: 1000 + m });
    const recent: string[] = [];
    let held = 0;
    let launches = 0, maxActive = 0;
    const prevTtl = new Array(16).fill(0);
    try {
        for (let f = 0; f < frames; f++) {
            if (f < 12) host.keyQueue.push(0x0d3d);
            else if (f > 200 && rnd(6) === 0) {
                const k = KEYS[rnd(KEYS.length)];
                host.keyQueue.push(k);
                recent.push(k.toString(16));
                if (recent.length > 8) recent.shift();
            }
            if (f > 150 && rnd(10) === 0) {
                if (held) kbdInt9Handler(held | 0x80);
                held = rnd(3) ? ARROWS[rnd(4)] : 0;
                if (held) kbdInt9Handler(held);
            }
            if (f === 100) kbdInt9Handler(0x50); // pull up for the takeoff
            if (f === 140) kbdInt9Handler(0x50 | 0x80);
            host.waitingForKey = false;
            if (!stepFramePaced()) {
                console.log(`mission ${m} (${theater.name}): ended at frame ${f}, exit ${D.exitCode}`);
                break;
            }
            let active = 0;
            for (let i = 0; i < 16; i++) {
                const ttl = D.g_projectiles[i]?.ttl ?? 0;
                if (ttl && !prevTtl[i]) launches++;
                if (ttl) active++;
                prevTtl[i] = ttl;
            }
            maxActive = Math.max(maxActive, active);
            if (Number.isNaN(D.g_ViewX) || Number.isNaN(D.g_viewZ) || Number.isNaN(D.g_velocity)) throw new Error('NaN state');
            if (f === frames - 1) console.log(`mission ${m} (${theater.name}): ${frames} frames, alt ${D.g_viewZ} spd ${D.g_velocity} launches ${launches} maxActive ${maxActive} damage ${D.g_gunHits} bombMask ${D.g_bombDamageMask} eject ${D.g_ejectState}`);
        }
    } catch (e) {
        if (e instanceof ExitSignal) console.log(`mission ${m}: exit(${e.code})`);
        else console.log(`mission ${m} (${theater.name}) FAILED after keys [${recent.join(' ')}]:\n`, (e as Error).stack?.split('\n').slice(0, 8).join('\n'));
    }
}
