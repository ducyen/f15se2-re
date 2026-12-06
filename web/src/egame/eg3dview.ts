/* Translated from eg3dview.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { load3DAll } from './eg3dload';
import { rasterize3DWorld, setup3DTransform } from './eg3dmap';
import { projectObjects } from './eg3dproj';
import { drawHudWorldOverlay, updateTargetLock } from './egtarget';
import { gfx_getDisplayPage, memcpy } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function loadRegion3D(): void {
    load3DAll();
}

export function render3DView(camX: number = 0, camY: number = 0, camZ: number = 0, worldX: number = 0, worldY: number = 0, worldZ: number = 0, clipLeft: number = 0, clipTop: number = 0, clipWidth: number = 0, clipHeight: number = 0): void {
    camX = i16(camX);
    camY = i16(camY);
    camZ = i16(camZ);
    clipLeft = i16(clipLeft);
    clipTop = i16(clipTop);
    clipWidth = i16(clipWidth);
    clipHeight = i16(clipHeight);
    poke_i16(D.g_viewParams, (7) * 2, clipTop);
    poke_i16(D.g_viewParams, (8) * 2, (clipTop + clipHeight) - 1);
    poke_i16(D.g_viewParams, (9) * 2, clipLeft);
    poke_i16(D.g_viewParams, (10) * 2, (clipLeft + clipWidth) - 1);
    poke_i16(D.g_viewParams, 0, gfx_getDisplayPage() & 0xff);
    waitFrameSync(D.g_frameSyncWait);
    poke_i16(D.g_viewParams, (2) * 2, u8(peek_i8(D.colorLut, D.g_skyColorIndex & 0xff)));
    setup3DTransform(D.g_viewParams, camX, camY, camZ, 0, 0, i16(worldZ), 1);
    projectObjects(camX, camY, worldX, worldY, worldZ);
    updateTargetLock();
    rasterize3DWorld();
    drawHudWorldOverlay();
    D.g_renderPageToggle = D.g_renderPageToggle ^ 1;
}

/**
 * waitFrameSync: the original spins until the timer IRQ has advanced
 * g_timerTickByte by `frames`. The browser host paces frames itself.
 */
export function waitFrameSync(_frames: number = 0): void {}

export function loadColorPalette(idx: number = 0): void {
    idx = i16(idx);
    memcpy(D.colorLut, ptrAdd(D.g_colorPalettes, idx * 16), 16);
}
