/**
 * END.EXE main() (enmain.c), ported by hand: the debriefing (mission map,
 * flight path replay, mission events and score) and the post-mission awards.
 */
import { setNearSegment } from '../c/cstd';
import { gfx } from '../c/gfx';
import { comm } from '../egame/comm';
import { ExitSignal } from '../egame/egext';
import { stHost } from '../start/stext';
import { allocBuffer, showPostMissionAwards } from './enaward';
import { computeMissionResult } from './enbrief';
import { D, mem } from './endata.generated';
import { debriefMainLoop } from './endbrf';
import { endTimerTick, gfx_getAuxBufSize, gfx_getBufSize, gfx_setDac, resetAllocator } from './enext';
import { clearKeybuf } from './eninput';
import { loadWorldStrings } from './enmisc';
import { seedRandom } from './enrand';

export const EXIT_DEBRIEF = 0x23;

let initialImage: Uint8Array | null = null;

/** Run END once (after a mission). Resolves to its exit code (EXIT_DEBRIEF, or 0 to quit). */
export async function runEnd(): Promise<number> {
    const u8 = new Uint8Array(mem.buf);
    if (!initialImage) initialImage = u8.slice();
    else u8.set(initialImage);
    setNearSegment(mem.buf);
    stHost.onTick = endTimerTick;
    resetAllocator();
    try {
        await clearKeybuf();
        // initGraphics
        seedRandom();
        gfx.setPageN(0);
        gfx.blitOffset = 0;
        gfx_setDac(1);
        D.joyAxisX = D.joyAxisY = 0x80;
        loadWorldStrings();
        D.gfxBufSeg = allocBuffer(gfx_getAuxBufSize());
        D.spriteBufSeg = allocBuffer(gfx_getBufSize());
        D.missionResult = 3;
        if (comm.commData.setupDone === 2) computeMissionResult();
        await clearKeybuf();
        await debriefMainLoop();
        if (D.quitFlag !== 0) throw new ExitSignal(0);
        await clearKeybuf();
        await showPostMissionAwards();
        throw new ExitSignal(EXIT_DEBRIEF);
    } catch (e) {
        if (!(e instanceof ExitSignal)) throw e;
        return e.code;
    }
}
