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
import { dataDir } from './headless';

const dir = dataDir('F117_DATA_DIR');
if (!dir) throw new Error('set F117_DATA_DIR');
const files = await GameFiles.fromFileList(fs.readdirSync(dir).filter(n => fs.statSync(path.join(dir, n)).isFile()).map(n => new File([fs.readFileSync(path.join(dir, n))], n)));
loadStart(files);
const code = startAutoMission();
console.log(`START exit ${code.toString(16)}: theater ${comm.gameData.theater} targets`, SD.targets[0].targetIdx, SD.targets[1].targetIdx, 'types', SD.targets[0].missionType, SD.targets[1].missionType, 'start', SD.playerStartLoc);
{ const { conv, COMM_SEG } = await import('../src/f117/farmem'); const b = COMM_SEG * 16 + 0x7a; console.log('COMM world words', Array.from({ length: 6 }, (_, i) => conv[b + 2 * i] | (conv[b + 2 * i + 1] << 8))); }
loadVgame(files);
vgStart();
console.log('VGAME started: aircraftCount', D.aircraftCount);
const frames = Number(process.argv[2] ?? 30);
for (let f = 0; f < frames; f++) {
    for (let i = 0; i < Math.max(1, D.frameSyncWait); i++) timerTick();
    const more = vgStep();
    if (f % 10 === 0 || !more) console.log(`#${f} x ${D.ourX} z ${D.ourZ} alt ${D.ourAlt} head ${D.ourHead & 0xffff} spd ${D.ourSpeed}`);
    if (!more) break;
}
