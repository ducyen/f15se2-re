/* gfximpl.c (shared with END): line and rectangle helpers over the MGRAPHIC pages. Ported by hand. */
import { D } from './endata.generated';
import { i16, peek_i16, u16 } from '../c/cstd';
import { gfx, LAYER_PAGE } from '../c/gfx';
import { gfx_drawLine, gfx_setPageN } from './enext';

export function clearDirtyRects(): void {
}

export function drawLineWrapper(): void {
    gfx_drawLine(u16(D.lineX1), u16(D.lineY1), u16(D.lineX2), u16(D.lineY2));
}

/** Fill (x1,y1)-(x2,y2) inclusive with the descriptor's fill colour (word 3), clipped at 319/199. */
export function clearRect(pageNum: any = 0, x1: number = 0, y1: number = 0, x2: number = 0, y2: number = 0): void {
    x1 = i16(x1);
    y1 = i16(y1);
    x2 = Math.min(i16(x2), 319);
    y2 = Math.min(i16(y2), 199);
    const color = peek_i16(pageNum, 3 * 2) & 0xff;
    gfx_setPageN(peek_i16(pageNum, 0));
    const p = gfx.pages[gfx.curPage], l = gfx.layers[gfx.curPage];
    for (let row = y1; row <= y2; row++) {
        const o = row * 320;
        p.fill(color, o + x1, o + x2 + 1);
        l.fill(LAYER_PAGE, o + x1, o + x2 + 1);
    }
}
