/**
 * Boot a mission and step the original game loop without rendering:
 *   npx tsx tests/run-headless.ts [frames] [theater] [seed]
 * Prints the flight state every 30 frames.
 */
import { THEATERS } from '../src/data/gameFiles';
import { bootMission } from '../src/egame/boot';
import { D } from '../src/egame/egdata.generated';
import { gameMainLoopStep } from '../src/egame/egsys';
import { renderFrame, stepFlightModel } from '../src/egame/egflight';
import { renderHudFrame } from '../src/egame/egtacmap';
import { updateFrame } from '../src/egame/egframe';
import { drawInstrumentGaugesFar } from '../src/egame/eghud';
import { gfx } from '../src/c/gfx';
import { host } from '../src/egame/host';
function tracedStep(): boolean {
    host.scenes = [];
    const t = (n: string, fn: () => void) => { console.log(' ', n); fn(); };
    t('renderFrame', renderFrame);
    t('renderHudFrame', () => renderHudFrame(0));
    if (D.g_viewMode === 0) t('gauges', drawInstrumentGaugesFar);
    gfx.dacAnimate();
    D.g_frameSyncPending = 1;
    t('stepFlightModel', stepFlightModel);
    t('updateFrame', updateFrame);
    return D.g_missionEndedFlag[0] === 0;
}
import { egAdvanceFrameTick } from '../src/egame/egtick';
import { loadGameFiles } from './headless';

const frames = Number(process.argv[2] ?? 90);
const theater = THEATERS.find(t => t.index === Number(process.argv[3] ?? 3))!;
const seed = Number(process.argv[4] ?? 1234);
const files = await loadGameFiles();
if (!files) throw new Error('set F15_DATA_DIR');
bootMission(files, { theater, difficulty: 1, detail: 2, seed });
console.log('booted');
for (let f = 0; f < frames; f++) {
    for (let i = 0; i < Math.max(1, D.g_frameSyncWait); i++) egAdvanceFrameTick();
    if (process.env.TRACE) console.log('frame', f);
    const more = process.env.TRACE ? tracedStep() : gameMainLoopStep();
    if (f % 30 === 0 || !more) {
        console.log(`#${f} view ${D.g_ViewX},${D.g_ViewY},${D.g_viewZ} head ${D.g_ourHead & 0xffff} spd ${D.g_velocity} thr ${D.g_setThrust} mode ${D.g_viewMode} fr ${D.g_frameRateScaling}`);
    }
    if (!more) break;
}
