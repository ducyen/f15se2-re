/**
 * Running VGAME in the browser: load its data segment from the player's
 * VGAME.EXE, run main() up to the flight loop, then one loop iteration per
 * frame (vgStep), as the original's flight loop (assembly at 1bbc, misnamed
 * setTimerIrqHandler in f117-re) does until flightOver.
 */
import { gfx } from '../c/gfx';
import type { GameFiles } from '../data/gameFiles';
import { exeEntry, exeImage } from '../data/lzexe';
import { host } from '../egame/host';
import { comm } from './comm';
import { activateProgram } from './farmem';
import { D, mem, loadDataSegment } from './vgdata.generated';
import { drawGlideSlopeLights } from './vgdraw';
import { drawCockpit, gfxInit } from './vgmain';
import { updatePanel } from './vgmissl';
import { drawStoresCounts } from './vgpanel';
import { drawAttitudeBall } from './vgsphere';
import { renderMainView, updateFlight, updateWorld } from './vgview';
import { saveWorldState } from './vgworld';
import { setEngineImage } from './vg3dx';
import { cancelKeyWait, drv_313, gfx_initOverlay, restoreTimerIrqHandler, serviceKeyWait, setFadeSteps, setTimerIrqHandler, sub_10a8_0000, vgKeyReset } from './vgext';

/** DGROUP's paragraph: MSC's start-up loads it (mov di, DGROUP) in its first instructions. */
export function findDgroup(img: Uint8Array, entry: { cs: number; ip: number }): number {
    const p0 = entry.cs * 16 + entry.ip;
    for (let p = p0; p < p0 + 0x40; p++) if (img[p] >= 0xb8 && img[p] <= 0xbf) return img[p + 1] | (img[p + 2] << 8);
    throw new Error('DGROUP not found at the entry point');
}

/** Load VGAME.EXE's data segment (and reset far memory). COMM is kept: START fills it. */
export function loadVgame(files: GameFiles): void {
    host.files = files;
    const b = files.get('VGAME.EXE');
    const img = exeImage(b);
    const dg = findDgroup(img, exeEntry(b));
    activateProgram(mem, dg);
    loadDataSegment(img, dg);
    setEngineImage(img);
}

/** main() up to the flight loop (and runGameSession's set-up). */
export function vgStart(): void {
    vgKeyReset();
    cancelKeyWait();
    if (comm.commData.inputFlags & 1) {
        // copyJoystickData(commData->joyData)
    } else {
        D.joyAxes[0] = D.joyAxes[1] = 0x80;
    }
    gfxInit();
    gfx_initOverlay();
    setFadeSteps(0x4d);
    D.gfxBufPtr = comm.commData.gfxInitResult;
    drawCockpit();
    drawStoresCounts();
    // runGameSession: the timer interrupt that also ticks the sound driver
    setTimerIrqHandler();
}

/** One iteration of the flight loop; false once the flight is over. */
export function vgStep(): boolean {
    // a pause or the quit question waiting for its key (see waitKey)
    if (serviceKeyWait()) return D.flightOver === 0;
    renderMainView();
    updatePanel();
    if (!D.keyFlags) {
        sub_10a8_0000();
        drawGlideSlopeLights(D.adiPage);
        drawAttitudeBall();
    }
    // slot 0x2d with AX = viewHeight * 160: show the view rows of the back page
    const n = Math.min(200, D.viewHeight) * 320;
    gfx.pages[0].set(gfx.pages[1].subarray(0, n));
    gfx.layers[0].set(gfx.layers[1].subarray(0, n));
    D.byte_262a = 1;
    updateFlight();
    updateWorld();
    return D.flightOver === 0;
}

/** runGameSession's end: back to START/END. */
export function vgFinish(): void {
    // runGameSession after the loop: engine and sounds off, the speech data released
    drv_313(0x17, 0);
    drv_313(0);
    saveWorldState();
    if (D.speechBuf !== 0) drv_313(0x28, 0, 0, 0);
    restoreTimerIrqHandler();
}
