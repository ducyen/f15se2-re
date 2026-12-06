/**
 * A 320x200 indexed-colour page, like the MGRAPHIC pages the original draws its
 * cockpit and HUD into. Index 0xFFFF-style transparency is kept in a separate
 * mask so the 3D view shows through wherever nothing was drawn.
 */
import {
    FONT0_BITMAPS, FONT0_WIDTHS, FONT1_BITMAPS, FONT1_WIDTHS, FONT3_BITMAPS, FONT3_WIDTHS,
    FONT4_BITMAPS, FONT4_WIDTHS, FONT5_BITMAPS, FONT5_WIDTHS
} from '../data/tables.generated';

export const SCREEN_W = 320;
export const SCREEN_H = 200;

interface Font {
    bitmaps: Uint8Array;
    widths: Uint8Array;
    rows: number;
}

const FONTS: Record<number, Font> = {
    0: { bitmaps: FONT0_BITMAPS, widths: FONT0_WIDTHS, rows: 5 },
    1: { bitmaps: FONT1_BITMAPS, widths: FONT1_WIDTHS, rows: 8 },
    3: { bitmaps: FONT3_BITMAPS, widths: FONT3_WIDTHS, rows: 6 },
    4: { bitmaps: FONT4_BITMAPS, widths: FONT4_WIDTHS, rows: 7 },
    5: { bitmaps: FONT5_BITMAPS, widths: FONT5_WIDTHS, rows: 6 }
};

export class Screen2D {
    readonly pixels = new Uint8Array(SCREEN_W * SCREEN_H);
    readonly opaque = new Uint8Array(SCREEN_W * SCREEN_H);
    readonly rgba = new Uint8ClampedArray(SCREEN_W * SCREEN_H * 4);
    font = 0;

    clear() {
        this.opaque.fill(0);
    }

    blit(img: Uint8Array, y0: number, y1: number) {
        for (let y = y0; y <= y1; y++) {
            const o = y * SCREEN_W;
            this.pixels.set(img.subarray(o, o + SCREEN_W), o);
            this.opaque.fill(1, o, o + SCREEN_W);
        }
    }

    pset(x: number, y: number, c: number) {
        x |= 0;
        y |= 0;
        if (x < 0 || y < 0 || x >= SCREEN_W || y >= SCREEN_H) return;
        const o = y * SCREEN_W + x;
        this.pixels[o] = c;
        this.opaque[o] = 1;
    }

    /** fillRect with inclusive corners, like fillRectBoth. */
    fillRect(x1: number, y1: number, x2: number, y2: number, c: number) {
        const xa = Math.max(0, Math.min(x1, x2)), xb = Math.min(SCREEN_W - 1, Math.max(x1, x2));
        const ya = Math.max(0, Math.min(y1, y2)), yb = Math.min(SCREEN_H - 1, Math.max(y1, y2));
        for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) this.pset(x, y, c);
    }

    line(x1: number, y1: number, x2: number, y2: number, c: number) {
        x1 |= 0; y1 |= 0; x2 |= 0; y2 |= 0;
        const dx = Math.abs(x2 - x1), dy = -Math.abs(y2 - y1);
        const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
        let err = dx + dy;
        for (let guard = 0; guard < 2000; guard++) {
            this.pset(x1, y1, c);
            if (x1 === x2 && y1 === y2) break;
            const e2 = 2 * err;
            if (e2 >= dy) {
                err += dy;
                x1 += sx;
            }
            if (e2 <= dx) {
                err += dx;
                y1 += sy;
            }
        }
    }

    textWidth(s: string, font = this.font): number {
        if (font === 0) s = s.toUpperCase(); // the 5-row HUD font has no usable lowercase
        const f = FONTS[font];
        let w = 0;
        for (const ch of s) {
            const i = ch.charCodeAt(0) - 0x20;
            w += i >= 0 && i < 96 ? f.widths[i] : 0;
        }
        return w;
    }

    text(s: string, x: number, y: number, c: number, font = this.font): number {
        if (font === 0) s = s.toUpperCase();
        const f = FONTS[font];
        for (const ch of s) {
            const i = ch.charCodeAt(0) - 0x20;
            if (i < 0 || i >= 96) continue;
            for (let r = 0; r < f.rows; r++) {
                const bits = f.bitmaps[i * f.rows + r];
                for (let b = 0; b < 8; b++) if (bits & (0x80 >> b)) this.pset(x + b, y + r, c);
            }
            x += f.widths[i];
        }
        return x;
    }

    /** Convert to RGBA through the palette; undrawn pixels are transparent. */
    toRgba(palette: Uint8Array) {
        const p = this.pixels, o = this.opaque, out = this.rgba;
        for (let i = 0; i < p.length; i++) {
            const c = p[i] * 4;
            out[i * 4] = palette[c];
            out[i * 4 + 1] = palette[c + 1];
            out[i * 4 + 2] = palette[c + 2];
            out[i * 4 + 3] = o[i] ? 255 : 0;
        }
    }
}
