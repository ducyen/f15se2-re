/**
 * Mission start without any rendering: what START leaves in COMM (pilot and
 * mission selection, missionGenerate, exportWorldToComm, the f15.spr sprite
 * page) followed by EGAME's main() up to its game loop. Shared by the browser
 * session and the headless tests.
 */
import { setNearSegment, srand } from '../c/cstd';
import { gfx, pageSeg } from '../c/gfx';
import type { GameFiles, Theater } from '../data/gameFiles';
import { D as SD, mem as stMem } from '../start/stdata.generated';
import { exportWorldToComm, missionGenerate } from '../start/stgen';
import { comm, COMM_SIZE } from './comm';
import { D, mem as egMem } from './egdata.generated';
import { setupInstrumentLayoutFar } from './egext';
import { setInt9Handler } from './eginput';
import { drawCockpit } from './egmain';
import { gameMainLoopStep } from './egsys';
import { egAdvanceFrameTick } from './egtick';
import { host } from './host';

export interface MissionOptions {
    theater: Theater;
    difficulty: number;
    /** Graphics detail 0..3 (commData->setupDetail). */
    detail: number;
    /** gameData->rand: the mission seed (random when omitted). */
    seed?: number;
}

export function bootMission(files: GameFiles, o: MissionOptions) {
    const t = o.theater;
    host.files = files;
    host.keyQueue.length = 0;
    host.waitingForKey = false;
    host.scenes = [];
    new Uint8Array(comm.mem.buf, 0, COMM_SIZE).fill(0);
    for (let i = 0; i < gfx.pages.length; i++) gfx.clearPage(i);

    // ---- START: what pilot/mission selection leaves in COMM, then the generator
    const g = comm.gameData, c = comm.commData;
    g.theater = t.index;
    g.difficulty = o.difficulty;
    g.missionReady = 1;
    g.isCampaignMission = 1;
    g.campaignProgress = 0;
    g.rand = o.seed ?? (Math.random() * 0x7fff) | 0;
    c.startDone = 1;
    c.setupUseJoy = 0;
    c.setupMono = 0;
    c.gfxModeNum = 3;
    c.setupDetail = o.detail;
    setNearSegment(stMem.buf);
    SD.missionPick = -1;
    srand(g.rand);
    missionGenerate();
    // f15.spr: the sprite sheet page egame finds through commData->gfxInitResult
    host.loadPicToPage(files.get('F15.SPR'), 2);
    exportWorldToComm('temp.wld');
    c.setupDone = 3;
    c.continueFlag = 0;
    c.restartFlag = 0;
    c.gfxModeChar = 0; // trainingFlag
    c.gfxInitResult = pageSeg(2);

    // ---- EGAME main()
    setNearSegment(egMem.buf);
    D.hercFlag = 0;
    D.gfxModeUnset = 0;
    D.joyAxes[0] = D.joyAxes[1] = 0x80;
    host.fadeSteps = t.index < 2 ? 12 : 16;
    D.gfxBufPtr = c.gfxInitResult;
    setupInstrumentLayoutFar();
    drawCockpit();
    setInt9Handler();
}

/** The timer interrupt rate: advanceFrameTick runs once per VGA retrace. */
export const TICK_HZ = 70;

/**
 * One frame paced as on a fast machine: waitFrameSync(g_frameSyncWait) makes a
 * frame last that many timer ticks (at least one). For headless runs.
 */
export function stepFramePaced(): boolean {
    const k = Math.max(1, D.g_frameSyncWait);
    for (let i = 0; i < k; i++) egAdvanceFrameTick();
    return gameMainLoopStep();
}
