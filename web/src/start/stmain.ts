/**
 * START.EXE main() (stmain.c, the non-autostart path), ported by hand: the
 * splash screens, pilot roster, theater/difficulty menus, briefing, then the
 * mission generator and what START leaves in COMM for EGAME.
 */
import { rand, setNearSegment, srand } from '../c/cstd';
import { gfx, pageSeg } from '../c/gfx';
import { comm } from '../egame/comm';
import { ExitSignal } from '../egame/egext';
import { host } from '../egame/host';
import { clearRect } from './gfximpl';
import { D, mem } from './stdata.generated';
import { exportWorldToComm, missionGenerate } from './stgen';
import { askRepeatMission, checkDiskA, clearKeybuf, missionDecode, missionSelect, printMission, waitMdaCgaStatus } from './stmissn';
import { pilotSelect } from './stpilot';
import { allocBuffer } from './stalloc';
import { seedRandom } from './strand';
import { audio_playIntro, audio_setup, audio_shutdown, restoreTimerIrqHandler, setTimerIrqHandler, getch, gfx_getBufSize, gfx_setDac, misc_checkKeyBuf, misc_getKey, openShowPic, startTimerTick, stHost, waitTick, showPic640, egaSetDac } from './stext';

const NUM_THEATERS = 4;
const MAX_DIFFICULTY = 3;
const DIFFICULTY_DEMO = 4;
const MPS_TIMEOUT = 120;
const ADV_TIMEOUT = 180;

let initialImage: Uint8Array | null = null;

/** A fresh START data segment, as when DOS loads START.EXE. */
export function reloadDataSegment() {
    const u8 = new Uint8Array(mem.buf);
    if (!initialImage) initialImage = u8.slice();
    else u8.set(initialImage);
}

/**
 * Run START once. `needSplash` is f15.com's first-run flag (the MicroProse
 * logo and title screens). Resolves to the exit code: 12 to run EGAME, 0 to quit.
 */
export async function runStart(needSplash: boolean): Promise<number> {
    reloadDataSegment();
    setNearSegment(mem.buf);
    stHost.onTick = startTimerTick;
    const g = comm.gameData, c = comm.commData;
    try {
        // initGraphics (without the mode set through the f15.com low-memory flag)
        seedRandom();
        gfx.setPageN(0);
        gfx.blitOffset = 0;
        for (let i = 0; i < gfx.pages.length; i++) gfx.clearPage(i);
        D.page1Ptr = pageSeg(1);
        c.gfxModeNum = 3;
        gfx_setDac(0);
        audio_shutdown();
        audio_setup(0, 0);

        if (needSplash) {
            g.campaignProgress = 1;
            g.difficulty = 0xffff;
            g.theater = 0xffff;
            await openShowPic('labs.pic', 0);
            setTimerIrqHandler();
            for (D.timerCounter = 0; D.timerCounter < MPS_TIMEOUT; ) {
                if ((await misc_checkKeyBuf()) === 0) {
                    await misc_getKey();
                    break;
                }
            }
            if (D.timerCounter >= MPS_TIMEOUT) {
                await openShowPic('adv.pic', 0);
                skip: for (let stage = 0; stage < 2; stage++) {
                    for (D.timerCounter = 0; D.timerCounter < ADV_TIMEOUT; ) {
                        if ((await misc_checkKeyBuf()) === 0) {
                            await misc_getKey();
                            break skip;
                        }
                    }
                }
            }
            // EGA/VGA: the 640x350 title (EGRAPHIC, mode 10h); otherwise the 320x200 one
            const ega = showPic640('TITLE640.PIC');
            if (!ega) {
                await openShowPic('title16.pic', 0);
                gfx_setDac(4);
            }
            await waitMdaCgaStatus(4);
            // the PC speaker driver times the tune itself, the others run from the timer interrupt
            const isPcSpeaker = host.audio?.pcSpeaker === true;
            if (isPcSpeaker) restoreTimerIrqHandler();
            await audio_playIntro();
            if (!isPcSpeaker) restoreTimerIrqHandler();
            if (ega) {
                egaSetDac(2);
                await getch();
                stHost.hires = null; // gfx_setMode13
            } else {
                gfx_setDac(0);
                await getch();
            }
        }

        const difficulty = g.difficulty;
        const theater = g.theater << 16 >> 16;
        if (c.gfxModeChar === 0 && g.campaignProgress === 0 && theater < NUM_THEATERS && ++g.theater === NUM_THEATERS) {
            g.theater = 0;
            if (g.difficulty < MAX_DIFFICULTY) g.difficulty++;
        }

        await clearKeybuf();
        D.joyAxes[0] = D.joyAxes[1] = 0x80;
        D.joyReady[0] = 1;
        D.menuSprites = allocBuffer(gfx_getBufSize());
        await pilotSelect(needSplash ? 1 : 0);
        await missionSelect();
        g.missionReady = 1;
        g.isCampaignMission = 1;
        g.campaignProgress = 0;
        c.startDone = 1;
        if (!(g.difficulty === difficulty && g.theater === (theater & 0xffff) && D.missionPick === -1 && (await askRepeatMission()) !== 0)) {
            g.rand = rand();
        }
        srand(g.rand);
        await missionDecode();
        missionGenerate();
        if (g.difficulty !== DIFFICULTY_DEMO) await printMission();
        await checkDiskA();
        finishStart();
        clearRect(D.bufPtr, 0, 0, 319, 199);
    } catch (e) {
        if (!(e instanceof ExitSignal)) throw e;
        return e.code;
    }
    return 12;
}

/** The end of START's main(): the f15.spr sprite page and the world exported to COMM. */
export function finishStart() {
    const c = comm.commData, g = comm.gameData;
    host.loadPicToPage(host.files!.get('F15.SPR'), 2);
    exportWorldToComm('temp.wld');
    c.setupDone = 3;
    c.continueFlag = 0;
    c.restartFlag = 0;
    c.gfxModeChar = g.missionReady > 1 ? 1 : 0; // trainingFlag
    c.gfxInitResult = pageSeg(2);
    void stHost;
}
