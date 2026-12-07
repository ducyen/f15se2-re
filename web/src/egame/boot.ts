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
import { missionGenerate } from '../start/stgen';
import { finishStart, reloadDataSegment } from '../start/stmain';
import { comm, COMM_SIZE } from './comm';
import { D, mem as egMem } from './egdata.generated';
import { audio_setup, audio_shutdown, restoreTimerIrqHandler, setTimerIrqHandler, setupInstrumentLayoutFar } from './egext';
import { setInt9Handler } from './eginput';
import { drawCockpit } from './egmain';
import { moveDataFar } from './egframe';
import { restoreInt9Handler } from './eginput';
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
    reloadDataSegment();
    setNearSegment(stMem.buf);
    SD.missionPick = -1;
    srand(g.rand);
    missionGenerate();
    finishStart();
    startEgame(files);
}

let egInitial: Uint8Array | null = null;

/** EGAME main() up to its game loop, on a freshly loaded data segment. COMM must hold the results of START. */
export function startEgame(files: GameFiles) {
    const t = comm.gameData.theater, c = comm.commData;
    host.files = files;
    host.keyQueue.length = 0;
    host.waitingForKey = false;
    host.scenes = [];
    const u8 = new Uint8Array(egMem.buf);
    if (!egInitial) egInitial = u8.slice();
    else u8.set(egInitial);
    setNearSegment(egMem.buf);
    // video memory START or END left behind; page 2 holds the f15.spr sprite sheet
    for (let i = 0; i < gfx.pages.length; i++) if (i !== 2) gfx.clearPage(i);
    gfx.blitOffset = 0;
    D.hercFlag = 0;
    D.gfxModeUnset = 0;
    D.joyAxes[0] = D.joyAxes[1] = 0x80;
    host.fadeSteps = t < 2 ? 12 : 16;
    D.gfxBufPtr = c.gfxInitResult;
    setupInstrumentLayoutFar();
    drawCockpit();
    // runGameSession up to runGameLoop
    audio_shutdown();
    audio_setup(0, 0);
    setTimerIrqHandler();
    setInt9Handler();
}

/** The end of runGameSession: the flight recording and world state go back to COMM for END. */
export function finishEgame() {
    setNearSegment(egMem.buf);
    moveDataFar();
    restoreInt9Handler();
    host.audio?.drone(false);
    restoreTimerIrqHandler();
    audio_shutdown();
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
