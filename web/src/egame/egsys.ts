/**
 * egsys.c: the game loop and the DAC palette. In the browser the loop is
 * driven one iteration at a time by the host (gameMainLoopStep).
 */
import { gfx } from '../c/gfx';
import { D } from './egdata.generated';
import { host } from './host';
import { renderFrame, stepFlightModel } from './egflight';
import { renderHudFrame } from './egtacmap';
import { updateFrame } from './egframe';
import { drawInstrumentGaugesFar } from './eghud';

/** One iteration of gameMainLoop's do/while; returns false once the mission has ended. */
export function gameMainLoopStep(): boolean {
    host.scenes = [];
    renderFrame();
    renderHudFrame(0);
    if (D.g_viewMode === 0) drawInstrumentGaugesFar();
    gfx.dacAnimate();
    D.g_frameSyncPending = 1;
    stepFlightModel();
    updateFrame();
    return D.g_missionEndedFlag[0] === 0;
}

/** runGameLoop: the host owns the loop; nothing to do here. */
export function runGameLoop(): void {}

/** setupDac: the palette is rebuilt by the host from the DAC tables. */
export function setupDac(): void {
    if (D.g_horizonGroundColor !== 2) {
        for (let i = 0; i < 0x30; i++) D.dacValues[0x30 + i] = D.g_dacGroundPaletteSrc[i];
    }
    host.paletteDirty = true;
}
