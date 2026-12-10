/**
 * F-117A: load VGAME's data from the player's files and step the flight loop
 * without rendering:  npx tsx tests/f117-headless.ts [frames]
 * Needs F117_DATA_DIR (web/.env.local).
 */
import fs from 'node:fs';
import path from 'node:path';
import { GameFiles } from '../src/data/gameFiles';
import { loadVgame, vgStart, vgStep } from '../src/f117/vgboot';
import { timerTick } from '../src/f117/vgtimer';
import { D } from '../src/f117/vgdata.generated';
import { dataDir } from './headless';

const dir = dataDir('F117_DATA_DIR');
if (!dir) throw new Error('set F117_DATA_DIR');
const files = await GameFiles.fromFileList(fs.readdirSync(dir).filter(n => fs.statSync(path.join(dir, n)).isFile()).map(n => new File([fs.readFileSync(path.join(dir, n))], n)));
loadVgame(files);
console.log('loaded: aircraftCount', D.aircraftCount, 'detail', D.detailLevel);
vgStart();
console.log('started');
const frames = Number(process.argv[2] ?? 30);
for (let f = 0; f < frames; f++) {
    for (let i = 0; i < Math.max(1, D.frameSyncWait); i++) timerTick();
    const more = vgStep();
    if (f % 10 === 0 || !more) console.log(`#${f} x ${D.ourX} z ${D.ourZ} alt ${D.ourAlt} head ${D.ourHead & 0xffff} spd ${D.ourSpeed}`);
    if (!more) break;
}
