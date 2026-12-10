/**
 * MGRAPHIC (MCGA 320x200x256) overlay emulation, following gfx_impl.c.
 *
 * Pages are 64000-byte indexed buffers. Page 0 is the visible screen, page 1
 * the back buffer the game composites each frame into (gfx_dacAnimate copies
 * it to page 0), page 2 holds the F15.SPR sprite sheet plus the cockpit backup.
 *
 * Every page carries a parallel "layer" mask so the 3D views rendered by
 * three.js can show through: 0 = main 3D view, 1 = page pixel, 2 = inset 3D
 * view (target camera) where it has coverage, else the page pixel.
 */
import {
    FONT0_BITMAPS, FONT0_WIDTHS, FONT1_BITMAPS, FONT1_WIDTHS, FONT3_BITMAPS, FONT3_WIDTHS,
    FONT4_BITMAPS, FONT4_WIDTHS, FONT5_BITMAPS, FONT5_WIDTHS
} from '../data/tables.generated';

export const W = 320;
export const H = 200;
export const PAGE_SIZE = W * H;
export const LAYER_3D = 0;
export const LAYER_PAGE = 1;
export const LAYER_INSET = 2;

/** Fake segment values so code passing "segments" around (SpriteParams.bufPtr) can be resolved to pages. */
export const pageSeg = (n: number) => 0xa000 + n * 0x1000;
const segPage = (seg: number) => ((seg & 0xffff) - 0xa000) >> 12;

/** complexRender's columns (x) and row ranges (low, high) for the full and half HUD, F-15's MGRAPHIC */
export const COMPLEX_GEOM_F15 = [71, 248, 120, 200, 26, 26, 68, 68, 86, 86, 98, 98] as const;

const FONT_HEIGHTS = [5, 8, 7, 6, 7, 6, 4, 0];
const FONT_ROWSIZE = [5, 8, 0, 6, 7, 6, 0, 0];
const FONT_BITMAPS: (Uint8Array | null)[] = [FONT0_BITMAPS, FONT1_BITMAPS, null, FONT3_BITMAPS, FONT4_BITMAPS, FONT5_BITMAPS, null, null];
const FONT_WIDTHS: (Uint8Array | null)[] = [FONT0_WIDTHS, FONT1_WIDTHS, null, FONT3_WIDTHS, FONT4_WIDTHS, FONT5_WIDTHS, null, null];

/** Text argument: JS string or NUL-terminated bytes. */
export type CStr = string | ArrayLike<number>;
function bytesOf(s: CStr): number[] {
    const out: number[] = [];
    if (typeof s === 'string') {
        for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0xff);
    } else {
        for (let i = 0; i < s.length && s[i] !== 0; i++) out.push(s[i] & 0xff);
    }
    return out;
}

/** Param block of the glyph/viewport routines: [0]=page [2]=color [4]=x [5]=y [6]=font [7][8]=vclip [9][10]=hclip */
export type ParamBlock = { [i: number]: number };

export class Gfx {
    readonly pages: Uint8Array[] = [];
    readonly layers: Uint8Array[] = [];
    curPage = 1;
    displayPage = 1;
    fillColor = 0;
    /** fillPolygon's pixel when set: (old pixel, page x, page y) -> new pixel, or -1 to leave it */
    fillPixel: ((old: number, x: number, y: number) => number) | null = null;
    blitOffset = 0;
    /** Screen-shake countdown set by gfx_setDacAnimCount (hits, crashes), in timer ticks. */
    dacAnimCount = 0;
    /** CRTC start-address jitter of the screen shake: the picture moves left by 4 px per unit. */
    shake = 0;
    dacPhase = 0x4d2;
    /** Active fire-colour from gfx_dacCycle (palette index whose RGB is copied to 0x8d+0x10k). */
    fireColor = 0x0c;
    /** Inset 3D camera requested for each page (drawn by the host after the 2D pass). */
    readonly insets: (unknown | null)[] = [];

    constructor(pageCount = 4) {
        for (let i = 0; i < pageCount; i++) {
            this.pages.push(new Uint8Array(PAGE_SIZE));
            this.layers.push(new Uint8Array(PAGE_SIZE).fill(LAYER_PAGE));
            this.insets.push(null);
        }
    }

    /** More pages (DOS buffers the programs allocate are pages here). */
    ensurePages(n: number) {
        while (this.pages.length < n) {
            this.pages.push(new Uint8Array(PAGE_SIZE));
            this.layers.push(new Uint8Array(PAGE_SIZE).fill(LAYER_PAGE));
            this.insets.push(null);
        }
    }

    private get page(): Uint8Array {
        return this.pages[this.curPage];
    }
    private get layer(): Uint8Array {
        return this.layers[this.curPage];
    }
    private put(p: Uint8Array, l: Uint8Array, off: number, c: number) {
        p[off] = c;
        l[off] = LAYER_PAGE;
    }

    // ---- page selection
    setPageN(n: number) {
        this.curPage = n & 0xf;
    }
    getDisplayPage(): number {
        this.curPage = this.displayPage;
        return this.displayPage;
    }
    getCurPageSeg(): number {
        return pageSeg(this.curPage);
    }
    setCurPageSeg(seg: number) {
        this.curPage = segPage(seg);
    }
    setColor(c: number) {
        this.fillColor = c & 0xff;
    }
    setBlitOffset(o: number) {
        this.blitOffset = o & 0xffff;
    }
    calcRowAddr(col: number, row: number): number {
        return (row * 320 + col) & 0xffff;
    }

    /** gfx_dacAnimate: present the back buffer. */
    dacAnimate() {
        this.pages[0].set(this.pages[1]);
        this.layers[0].set(this.layers[1]);
        this.insets[0] = this.insets[1];
        this.displayPage = 1;
    }

    clearPage(n: number, color = 0) {
        this.pages[n].fill(color);
        this.layers[n].fill(LAYER_PAGE);
    }
    /** Mark a rectangle of a page as showing a 3D layer (render3DView / inset). */
    setLayer(n: number, x0: number, y0: number, x1: number, y1: number, layer: number) {
        const l = this.layers[n];
        for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) l.fill(layer, y * W + Math.max(0, x0), y * W + Math.min(W - 1, x1) + 1);
    }

    // ---- primitives
    /** Slot 0x1f: line in the current page, endpoints relative to the blitOffset origin, clipped to the page. */
    drawLine(x1: number, y1: number, x2: number, y2: number) {
        const vx = this.blitOffset % 320, vy = Math.floor(this.blitOffset / 320);
        x1 = (x1 << 16 >> 16) + vx;
        y1 = (y1 << 16 >> 16) + vy;
        x2 = (x2 << 16 >> 16) + vx;
        y2 = (y2 << 16 >> 16) + vy;
        const code = (x: number, y: number) => (x < 0 ? 1 : x > 319 ? 2 : 0) | (y < 0 ? 4 : y > 199 ? 8 : 0);
        let c1 = code(x1, y1), c2 = code(x2, y2);
        for (;;) {
            if ((c1 | c2) === 0) break;
            if (c1 & c2) return;
            const oc = c1 || c2;
            let cx = 0, cy = 0;
            if (oc & 8) { cx = x1 + Math.trunc(((x2 - x1) * (199 - y1)) / (y2 - y1)); cy = 199; }
            else if (oc & 4) { cx = x1 + Math.trunc(((x2 - x1) * (0 - y1)) / (y2 - y1)); cy = 0; }
            else if (oc & 2) { cy = y1 + Math.trunc(((y2 - y1) * (319 - x1)) / (x2 - x1)); cx = 319; }
            else { cy = y1 + Math.trunc(((y2 - y1) * (0 - x1)) / (x2 - x1)); cx = 0; }
            if (oc === c1) { x1 = cx; y1 = cy; c1 = code(x1, y1); }
            else { x2 = cx; y2 = cy; c2 = code(x2, y2); }
        }
        const p = this.page, l = this.layer, color = this.fillColor;
        const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
        const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
        let err = dx - dy;
        for (;;) {
            this.put(p, l, y1 * 320 + x1, color);
            if (x1 === x2 && y1 === y2) break;
            const e2 = err * 2;
            if (e2 > -dy) { err -= dy; x1 += sx; }
            if (e2 < dx) { err += dx; y1 += sy; }
        }
    }

    putPixel(page: number, x: number, y: number, c: number) {
        if (x < 0 || x > 319 || y < 0 || y > 199) return;
        this.put(this.pages[page], this.layers[page], y * 320 + x, c);
    }
    readPixel(page: number, x: number, y: number): number {
        if (x < 0 || x > 319 || y < 0 || y > 199) return 0;
        return this.pages[page][y * 320 + x];
    }

    /** fillSpanRect: pageDesc[0] = page, pageDesc[2] = colour, inclusive rectangle. */
    fillSpanRect(desc: ParamBlock, left: number, top: number, right: number, bottom: number) {
        const n = desc[0] & 0xf, c = desc[2] & 0xff;
        const p = this.pages[n], l = this.layers[n];
        if (right < left || bottom < top) return;
        for (let y = Math.max(0, top); y <= Math.min(199, bottom); y++) {
            const a = y * 320 + Math.max(0, left), b = y * 320 + Math.min(319, right) + 1;
            p.fill(c, a, b);
            l.fill(LAYER_PAGE, a, b);
        }
    }

    /** Slot 0x2a */
    copyRect(srcPage: number, sx: number, sy: number, dstPage: number, dx: number, dy: number, w: number, h: number) {
        const s = this.pages[srcPage], d = this.pages[dstPage];
        const sl = this.layers[srcPage], dl = this.layers[dstPage];
        for (let r = 0; r < h; r++) {
            const so = (sy + r) * 320 + sx, dof = (dy + r) * 320 + dx;
            if (so < 0 || dof < 0 || so + w > PAGE_SIZE || dof + w > PAGE_SIZE) continue;
            d.set(s.subarray(so, so + w), dof);
            dl.set(sl.subarray(so, so + w), dof);
        }
        if (srcPage !== dstPage && this.insets[srcPage]) this.insets[dstPage] = this.insets[srcPage];
    }

    /** Slot 0x29 */
    switchColor(desc: ParamBlock, x1: number, y1: number, x2: number, y2: number, oldColor: number, newColor: number) {
        const p = this.pages[desc[0] & 0xf];
        for (let y = y1; y <= y2; y++) {
            for (let x = x1; x <= x2; x++) {
                const o = y * 320 + x;
                if (p[o] === (oldColor & 0xff)) p[o] = newColor & 0xff;
            }
        }
    }

    /**
     * Slot 0x11 (and 0x49, the "opaque" entry, which jumps to the same core): sprite
     * copy that always skips colour 0. b = [srcSeg, srcX, srcY, dstPage, dstX, dstY, w, h].
     */
    blitSprite(b: ParamBlock) {
        const src = this.pages[segPage(b[0])], dstN = b[3] & 0xf;
        if (!src || dstN >= this.pages.length) return;
        const dst = this.pages[dstN], dl = this.layers[dstN];
        const w = b[6], h = b[7];
        for (let r = 0; r < h; r++) {
            const so = (b[2] + r) * 320 + b[1], dof = (b[5] + r) * 320 + b[4];
            for (let c = 0; c < w; c++) {
                const px = src[so + c];
                if (px && dof + c >= 0 && dof + c < PAGE_SIZE) {
                    dst[dof + c] = px;
                    dl[dof + c] = LAYER_PAGE;
                }
            }
        }
    }

    // ---- text
    charWidth(ch: number, font: number): number {
        if (font >= 8) return 8;
        if (ch >= 0x80) return 0;
        const wt = FONT_WIDTHS[font];
        if (!wt || ch < 0x20) return 8;
        return wt[ch - 0x20];
    }
    stringWidth(s: CStr, font: number): number {
        return bytesOf(s).reduce((w, c) => w + this.charWidth(c, font), 0);
    }

    private drawStringCore(params: ParamBlock, s: CStr, clipL: number, clipR: number, clipT: number, clipB: number) {
        let x = params[4] << 16 >> 16;
        const y = params[5] << 16 >> 16;
        let color = params[2] & 0xff;
        const font = params[6] & 7;
        const height = FONT_HEIGHTS[font];
        const bitmaps = FONT_BITMAPS[font];
        const widths = FONT_WIDTHS[font];
        const n = params[0] & 0xf;
        const p = this.pages[n], l = this.layers[n];
        for (const ch of bytesOf(s)) {
            if (ch & 0x80) {
                color = ch & 0x7f;
                continue;
            }
            if (x > clipR) break;
            if (bitmaps && ch >= 0x20) {
                const g = (ch - 0x20) * FONT_ROWSIZE[font];
                for (let row = 0; row < height; row++) {
                    const py = y + row;
                    if (py < clipT || py > clipB) continue;
                    let bits = bitmaps[g + row];
                    for (let col = 0; col < 8; col++) {
                        const px = x + col;
                        if (bits & 0x80 && px >= clipL && px <= clipR) this.put(p, l, py * 320 + px, color);
                        bits = (bits << 1) & 0xff;
                    }
                }
            }
            x += widths ? (ch >= 0x20 ? widths[ch - 0x20] : 8) : 8;
        }
        params[4] = x;
        params[2] = color;
    }

    /** Slot 0x05: unclipped string. */
    drawString(params: ParamBlock, s: CStr) {
        this.drawStringCore(params, s, 0, 319, 0, 199);
    }

    /** Register-called glyph slots 0x01-0x06: mode bit0 = horizontal window (params 9/10), bit1 = vertical (7/8). */
    drawStringClipped(params: ParamBlock, s: CStr, mode: number) {
        let clipL = 0, clipR = 319, clipT = 0, clipB = 199;
        if (mode & 1) {
            clipL = Math.min(params[9], params[10]);
            clipR = Math.max(params[9], params[10]);
        }
        if (mode & 2) {
            clipT = Math.min(params[7], params[8]);
            clipB = Math.max(params[7], params[8]);
        }
        this.drawStringCore(params, s, Math.max(0, clipL), Math.min(319, clipR), Math.max(0, clipT), Math.min(199, clipB));
    }

    /** gfx_drawGlyphStr: the slot number picks the clip mode the original variant used. */
    drawGlyphStr(params: ParamBlock, s: CStr, slot: number) {
        const mode = slot === 0x01 ? 2 : slot === 0x02 ? 1 : slot === 0x03 ? 1 : slot === 0x04 ? 0 : slot === 0x06 ? 3 : 0;
        this.drawStringClipped(params, s, mode);
    }

    // ---- HUD ladder column (slot 0x0b)
    complexRender(bxArg: number, dxArg: number, cxArg: number, siArg: number, GEOM: readonly number[] = COMPLEX_GEOM_F15, color = 0x0f) {
        const p = this.page, l = this.layer;
        const dir = siArg === 0 ? -1 : 1;
        const cl = cxArg & 0xff, dl = (dxArg << 24) >> 24;
        let bx = (bxArg - 1) & 0xffff;
        if (dl >= 1) bx = (bx + 20) & 0xffff;
        if (cl !== 0) {
            siArg += 4;
            bx = (bx + 1) & 0xffff;
        }
        const wi = siArg >> 1;
        if (wi < 0 || wi + 8 > 11) return;
        const base = GEOM[wi], loY = GEOM[wi + 4], hiY = GEOM[wi + 8];
        let t = 1;
        if (bx > hiY) {
            const skip = Math.floor((bx - hiY + 1) / 2);
            bx = (bx - skip * 2) & 0xffff;
            t += skip;
        }
        for (; ; t++) {
            const phase = (t - 1) % 10;
            const thick = phase === 0 ? 10 : phase;
            if (bx < loY) break;
            if (bx <= hiY) {
                let off = bx * 320 + base;
                this.put(p, l, off, color);
                if (thick === 5 || thick === 10) {
                    off += dir;
                    this.put(p, l, off, color);
                    if (thick === 10 && cl === 0) this.put(p, l, off + dir, color);
                }
            }
            bx = (bx - 2) & 0xffff;
        }
    }

    // ---- filled polygons (span engine used by drawVectorShape and the tac map)
    /** Fill a polygon on the current page in blitOffset-relative coordinates, clipped to [0,maxX]x[0,maxY]. */
    fillPolygon(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, maxX: number, maxY: number) {
        if (n < 3) {
            if (n === 2) this.drawLineClipped(xs[0], ys[0], xs[1], ys[1], maxX, maxY);
            else if (n === 1) this.drawLineClipped(xs[0], ys[0], xs[0], ys[0], maxX, maxY);
            return;
        }
        let minY = Infinity, maxYp = -Infinity;
        for (let i = 0; i < n; i++) {
            minY = Math.min(minY, ys[i]);
            maxYp = Math.max(maxYp, ys[i]);
        }
        const y0 = Math.max(0, Math.ceil(minY)), y1 = Math.min(maxY, Math.floor(maxYp));
        const vx = this.blitOffset % 320, vy = Math.floor(this.blitOffset / 320);
        const p = this.page, l = this.layer, c = this.fillColor;
        const xsAt: number[] = [];
        for (let y = y0; y <= y1; y++) {
            xsAt.length = 0;
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                const ya = ys[i], yb = ys[j];
                if (ya === yb) continue;
                if ((y >= ya && y < yb) || (y >= yb && y < ya)) xsAt.push(xs[i] + ((y - ya) * (xs[j] - xs[i])) / (yb - ya));
            }
            if (xsAt.length < 2) {
                // horizontal edge rows: draw the extreme span so thin shapes stay visible
                let lo = Infinity, hi = -Infinity;
                for (let i = 0; i < n; i++) if (ys[i] === y) { lo = Math.min(lo, xs[i]); hi = Math.max(hi, xs[i]); }
                if (lo <= hi) xsAt.push(lo, hi);
                else continue;
            }
            xsAt.sort((a, b) => a - b);
            for (let k = 0; k + 1 < xsAt.length; k += 2) {
                const a = Math.max(0, Math.round(xsAt[k])), b = Math.min(maxX, Math.round(xsAt[k + 1]));
                const py = y + vy;
                if (py < 0 || py > 199) continue;
                const fp = this.fillPixel;
                for (let x = a; x <= b; x++) {
                    const px = x + vx;
                    if (px < 0 || px > 319) continue;
                    if (!fp) this.put(p, l, py * 320 + px, c);
                    else {
                        const v = fp(p[py * 320 + px], px, py);
                        if (v >= 0) this.put(p, l, py * 320 + px, v);
                    }
                }
            }
        }
    }

    /**
     * Span-fill a face given as an unordered set of edges (segments a→b), as the
     * original's face fill does: every row is filled between pairs of edge
     * crossings, so the edge order and direction do not matter.
     */
    fillEdges(xa: ArrayLike<number>, ya: ArrayLike<number>, xb: ArrayLike<number>, yb: ArrayLike<number>, n: number, maxX: number, maxY: number) {
        let minY = Infinity, maxYp = -Infinity;
        for (let i = 0; i < n; i++) {
            minY = Math.min(minY, ya[i], yb[i]);
            maxYp = Math.max(maxYp, ya[i], yb[i]);
        }
        const y0 = Math.max(0, Math.ceil(minY)), y1 = Math.min(maxY, Math.floor(maxYp));
        const vx = this.blitOffset % 320, vy = Math.floor(this.blitOffset / 320);
        const p = this.page, l = this.layer, c = this.fillColor;
        const xsAt: number[] = [];
        for (let y = y0; y <= y1; y++) {
            xsAt.length = 0;
            for (let i = 0; i < n; i++) {
                const y_a = ya[i], y_b = yb[i];
                if (y_a === y_b) continue;
                if ((y >= y_a && y < y_b) || (y >= y_b && y < y_a)) xsAt.push(xa[i] + ((y - y_a) * (xb[i] - xa[i])) / (y_b - y_a));
            }
            if (xsAt.length < 2) {
                let lo = Infinity, hi = -Infinity;
                for (let i = 0; i < n; i++) {
                    if (ya[i] === y) { lo = Math.min(lo, xa[i]); hi = Math.max(hi, xa[i]); }
                    if (yb[i] === y) { lo = Math.min(lo, xb[i]); hi = Math.max(hi, xb[i]); }
                }
                if (lo <= hi) xsAt.push(lo, hi);
                else continue;
            }
            xsAt.sort((a, b) => a - b);
            const py = y + vy;
            if (py < 0 || py > 199) continue;
            for (let k = 0; k + 1 < xsAt.length; k += 2) {
                const a = Math.max(0, Math.round(xsAt[k])), b = Math.min(maxX, Math.round(xsAt[k + 1]));
                for (let x = a; x <= b; x++) {
                    const px = x + vx;
                    if (px >= 0 && px <= 319) this.put(p, l, py * 320 + px, c);
                }
            }
        }
    }

    /** drawClipLineGlobal: Cohen-Sutherland against [0,maxX]x[0,maxY] then drawLine. */
    drawLineClipped(x1: number, y1: number, x2: number, y2: number, maxX: number, maxY: number) {
        const code = (x: number, y: number) => (x < 0 ? 1 : x > maxX ? 2 : 0) | (y < 0 ? 4 : y > maxY ? 8 : 0);
        let c1 = code(x1, y1), c2 = code(x2, y2);
        for (;;) {
            if ((c1 | c2) === 0) break;
            if (c1 & c2) return;
            const oc = c1 || c2;
            let cx = 0, cy = 0;
            if (oc & 8) { cx = x1 + Math.trunc(((x2 - x1) * (maxY - y1)) / (y2 - y1)); cy = maxY; }
            else if (oc & 4) { cx = x1 + Math.trunc(((x2 - x1) * (0 - y1)) / (y2 - y1)); cy = 0; }
            else if (oc & 2) { cy = y1 + Math.trunc(((y2 - y1) * (maxX - x1)) / (x2 - x1)); cx = maxX; }
            else { cy = y1 + Math.trunc(((y2 - y1) * (0 - x1)) / (x2 - x1)); cx = 0; }
            if (oc === c1) { x1 = cx; y1 = cy; c1 = code(x1, y1); }
            else { x2 = cx; y2 = cy; c2 = code(x2, y2); }
        }
        this.drawLine(x1, y1, x2, y2);
    }

    // ---- palette effects
    /** gfx_dacCycle: advance the fire/target colour pulse (red -> dark red -> red -> yellow). */
    dacCycle() {
        const IDX = [0x0c, 0x04, 0x0c, 0x0e];
        this.dacPhase = (this.dacPhase * 5 + 1) & 0xffff;
        this.fireColor = IDX[this.dacPhase & 3];
        if (this.dacAnimCount !== 0) {
            this.dacAnimCount = (this.dacAnimCount - 1) & 0xffff;
            this.shake = this.dacAnimCount === 0 ? 0 : (this.dacPhase >> 8) & 3;
        }
    }
}

export const gfx = new Gfx();
