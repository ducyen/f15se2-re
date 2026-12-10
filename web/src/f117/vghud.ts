/**
 * VGAME's HUD (far segment 10a8, assembly in the original): the speed and
 * altitude tapes, the compass strip, the gauge frame and the pitch ladder.
 *
 * It is F-15 SE II's egseg2.asm (src/egame/eghud.ts) reworked: the same code
 * with VGAME's addresses (found by aligning the two listings instruction by
 * instruction), plus what F-117A adds: a HUD mode (0x294a: 0 full, 1 no speed
 * and altitude tapes, 2 no tapes and no compass), the HUD colours (0x2ca0,
 * 0x2ca1: day or night), five tape rows instead of four, two layouts
 * (halfScale 0x294b, toggled by the C key) and its own coordinates.
 */
import { gfx } from '../c/gfx';
import { i8, i16, u16 } from '../c/cstd';
import { mem } from './vgdata.generated';

const u8 = mem.u8;
const dv = mem.dv;
const b = (a: number) => u8[a];
const setB = (a: number, v: number) => { u8[a] = v & 0xff; };
const w = (a: number) => dv.getInt16(a, true);
const uw = (a: number) => dv.getUint16(a, true);
const setW = (a: number, v: number) => dv.setUint16(a, v & 0xffff, true);
const lo = (v: number) => v & 0xff;
/** A parameter block of the driver as int16 words. */
const block = (a: number) => new Int16Array(mem.buf, a, 16);

// parameter blocks (text: page, x?, colour, …; sprites: buf, srcX, srcY, page, dstX, dstY, w, h)
const T0 = 0x284c, T1 = 0x2862, T2 = 0x2878, T3 = 0x288e;
const S0 = 0x28a4, S1 = 0x28c2, S2 = 0x28e0, S3 = 0x28fe;
// variables
const HEAD = 0x291c, ORIGIN_X = 0x291d, BACK_SHIFT = 0x291f, TICK_PITCH = 0x2920, SCALE_SHIFT = 0x2922;
const SPEED_TICK = 0x2923, ALT_TICK = 0x2925, PIX_PER_DEG = 0x2927, WRAP_LIMIT = 0x2929, HEAD_MOD = 0x292b, HEAD_WRAP = 0x292d;
const VX0 = 0x292f, VX1 = 0x2931, VX2 = 0x2933, VX3 = 0x2935, RUNG_STEP = 0x2937, PITCH_CY = 0x2939;
const DRAW_X = 0x293a, DRAW_Y = 0x293c, LABEL_Y = 0x293e, LABEL_X = 0x2940, PITCH_OFS = 0x2942, PITCH_MAXX = 0x2944, PITCH_MAXY = 0x2946;
const GEE_X = 0x2948, MODE = 0x294a, HALF = 0x294b, ALT_REM = 0x294c, SCROLL = 0x294e, COMPASS_X = 0x2950, RENDER_X = 0x2952;
const MARKER = 0x2954, COUNTER = 0x2955, SPRITE1_ON = 0x2956, SPEED_LABEL = 0x296c, RENDER_MODE = 0x2971, ALT_LABEL = 0x2972;
const STRIP = 0x2976, CTB = 0x2a26, COLUMN = 0x2c2a, TAPE_CHAR = 0x2c2b, CURSOR = 0x2c2c, SEGS = 0x2c2e, LABELS = 0x2c30, DRAW_STR = 0x2c8c;
const ROLL_B = 0x2c90, ROLL_A = 0x2c98, COLOR = 0x2ca0, LADDER_COLOR = 0x2ca1;
const CLIP_MAXX = 0x2293, CLIP_MAXY = 0x2295, LX1 = 0x2299, LX2 = 0x229b, LY1 = 0x229d, LY2 = 0x229f;
const KNOTS = 0xb168, OUR_ALT = 0x2df6, OUR_HEAD = 0x2dee, OUR_PITCH = 0x2df0, OUR_ROLL = 0x2df2;
const GEE_STR = 0x98d0, LADDER_ON = 0xe542, GFX_BUF = 0xe558, DAY_MISSION = 0x43b0, TRIG = 0x264c, SIN = 0x2084;

/** 109d:0090: the sine table with interpolation. */
function sine(angle: number): number {
    const a = angle & 0xffff, i = a >> 8, f = a & 0xff;
    const v0 = dv.getInt16(SIN + i * 2, true), v1 = dv.getInt16(SIN + 2 + i * 2, true);
    const p = (v1 - v0) * f;
    return i16(v0 + (p >> 8) + ((p >> 7) & 1));
}
/** Driver line (slot 0x20): ax, bx = x1, y1; cx, dx = x2, y2. */
const line = (x1: number, y1: number, x2: number, y2: number) => gfx.drawLine(x1, y1, x2, y2);
const color = (c: number) => gfx.setColor(c & 0xff);
/** Register-called string slots: F-117 slot n is F-15's n - 1, which gfx numbers. */
const text = (blk: number, s: number, f15slot: number) => gfx.drawGlyphStr(block(blk), u8.subarray(s), f15slot);

function outcode(x: number, y: number, maxX: number, maxY: number) {
    let c = 0;
    if (x < 0) c |= 1;
    else if (x > maxX) c |= 2;
    if (y < 0) c |= 4;
    else if (y > maxY) c |= 8;
    return c;
}
/** 1001:0326: the line at 0x2299.. clipped to [0, 0x2293] x [0, 0x2295]. */
function clipLine() {
    let x1 = w(LX1), y1 = w(LY1), x2 = w(LX2), y2 = w(LY2);
    const maxX = w(CLIP_MAXX), maxY = w(CLIP_MAXY);
    let c1 = outcode(x1, y1, maxX, maxY), c2 = outcode(x2, y2, maxX, maxY);
    while (c1 | c2) {
        if (c1 & c2) return;
        const oc = c1 || c2;
        let cx: number, cy: number;
        if (oc & 8) { cx = i16(x1 + Math.trunc(((x2 - x1) * (maxY - y1)) / (y2 - y1))); cy = maxY; }
        else if (oc & 4) { cx = i16(x1 + Math.trunc(((x2 - x1) * -y1) / (y2 - y1))); cy = 0; }
        else if (oc & 2) { cy = i16(y1 + Math.trunc(((y2 - y1) * (maxX - x1)) / (x2 - x1))); cx = maxX; }
        else { cy = i16(y1 + Math.trunc(((y2 - y1) * -x1) / (x2 - x1))); cx = 0; }
        if (oc === c1) { x1 = cx; y1 = cy; c1 = outcode(x1, y1, maxX, maxY); }
        else { x2 = cx; y2 = cy; c2 = outcode(x2, y2, maxX, maxY); }
    }
    gfx.drawLine(x1, y1, x2, y2);
}

/** 10a8:0004 (1144e): the HUD's sprites, colours (day or night) and layout. */
export function hudSetup(): void {
    const g = uw(GFX_BUF);
    for (const s of [S0, S1, S2, S3]) setW(s, g);
    const [c, c2] = w(DAY_MISSION) ? [0x0a, 0x2f] : [0x0f, 0x07]; // green by day, white at night
    setW(T0 + 4, c);
    setW(T1 + 4, c);
    setW(T3 + 4, c);
    setB(S0 + 0x19, c);
    setB(S1 + 0x19, c);
    setB(COLOR, c);
    setW(T2 + 4, c2);
    setB(LADDER_COLOR, c2);
    hudLayout();
}

/** 10a8:0008 (114a2): the layout for the HUD size (halfScale). */
export function hudLayout(): void {
    const W_ = setW, B_ = setB;
    if (b(HALF) === 1) {
        W_(0x291d, 0x4e); B_(0x291f, 0x8); W_(0x2920, 0xa); B_(0x2922, 0x0); W_(0x2923, 0x66); W_(0x2925, 0xcc); B_(0x291c, 0x88);
        W_(0x2927, 0x12); W_(0x2929, 0xaf); W_(0x292b, 0x4); W_(0x292d, 0x2); W_(0x292f, 0xffe9); W_(0x2931, 0xfff8); W_(0x2933, 0x9);
        W_(0x2935, 0x17); W_(0x2937, 0x1a); B_(0x2939, 0x34); W_(0x293a, 0x1f); W_(0x293c, 0x20); W_(0x293e, 0x3c); W_(0x2940, 0x9f);
        W_(0x2942, 0x2380); W_(0x2944, 0x42); W_(0x2946, 0x3c); W_(0x2948, 0x6c); W_(0x285a, 0x22); W_(0x285c, 0x4a); W_(0x2858, 0x2);
        W_(0x286e, 0x2); W_(0x2884, 0x2); W_(0x289a, 0x2); W_(0x286c, 0x14); W_(0x2874, 0x82); W_(0x2876, 0xbc); W_(0x28c4, 0x36);
        W_(0x28c6, 0x4c); W_(0x28ca, 0x99); W_(0x28cc, 0x37); W_(0x28ce, 0xd); W_(0x28d0, 0x9); W_(0x28ac, 0x82); W_(0x28ae, 0x19);
        W_(0x28b0, 0x3b); W_(0x28b2, 0x2); W_(0x2886, 0x1c); W_(0x288a, 0x7e); W_(0x288c, 0xc3); W_(0x2898, 0x16);
    } else {
        W_(0x291d, 0x5a); B_(0x291f, 0x11); W_(0x2920, 0x14); B_(0x2922, 0x1); W_(0x2923, 0x31); W_(0x2925, 0xff); B_(0x291c, 0x6d);
        W_(0x2927, 0x2d); W_(0x2929, 0xf8); W_(0x292b, 0xa); W_(0x292d, 0x5); W_(0x292f, 0xffce); W_(0x2931, 0xfff4); W_(0x2933, 0xd);
        W_(0x2935, 0x32); W_(0x2937, 0x34); B_(0x2939, 0x68); W_(0x293a, 0x4f); W_(0x293c, 0x24); W_(0x293e, 0x34); W_(0x2940, 0x9f);
        // slot 0x1e: the driver's preset view offset (row 20, column 80)
        W_(0x2942, 20 * 320 + 80);
        W_(0x2944, 0xa0); W_(0x2946, 0x44); W_(0x2948, 0x3c); W_(0x285a, 0x16); W_(0x285c, 0x52); W_(0x2858, 0x0);
        W_(0x286e, 0x0); W_(0x2884, 0x0); W_(0x289a, 0x0); W_(0x286c, 0x6); W_(0x2874, 0x5a); W_(0x2876, 0xe6); W_(0x28c4, 0x45);
        W_(0x28c6, 0x49); W_(0x28ca, 0x93); W_(0x28cc, 0x2c); W_(0x28ce, 0x19); W_(0x28d0, 0xf); W_(0x28ac, 0x5a); W_(0x28ae, 0xc);
        W_(0x28b0, 0x8d); W_(0x28b2, 0x3); W_(0x2886, 0x14); W_(0x288a, 0x4e); W_(0x288c, 0xf1); W_(0x2898, 0x10);
    }
}

/**
 * Slot 0x0c: the tape's tick column (F-15's slot 0x0b in gfx). F-117A's MGRAPHIC has its own
 * row ranges and draws in its current colour (driver byte 0x1866) where F-15's draws 0x0f.
 * Which call leaves that colour before the speed tape is not traced yet (the panel's last
 * setColor here is the waypoint marker's cyan); the original's captures show the HUD colour.
 */
const GEOM_F117 = [71, 248, 120, 200, 22, 22, 34, 34, 82, 82, 74, 74] as const;
const tapeColumn = (si: number) => gfx.complexRender(uw(RENDER_X), b(RENDER_MODE), b(HALF), si, GEOM_F117, b(COLOR));

function speedTape() {
    const knots = uw(KNOTS);
    const dl = lo(Math.floor(knots / 50) - 1);
    // div dh: al = quotient, ah = remainder; then (remainder << shift) / 5
    const al0 = lo(Math.floor((((knots % 50) << b(SCALE_SHIFT)) & 0xffff) / 5) + b(ORIGIN_X));
    setB(T0 + 10, al0);
    setB(RENDER_MODE, dl);
    setB(RENDER_X, al0 - b(BACK_SHIFT));
    let di = dl * 2;
    setB(COUNTER, 5);
    for (;;) {
        setB(T0 + 10, b(T0 + 10) - b(TICK_PITCH));
        setW(T0 + 8, w(SPEED_TICK));
        if (di >= 0x28) {
            di = 0;
            setB(COUNTER, b(COUNTER) - 1);
            if (b(COUNTER) === 0) break;
            setW(RENDER_X, w(RENDER_X) - w(TICK_PITCH));
            continue;
        }
        setW(SPEED_LABEL, w(STRIP + 8 + di));
        setW(SPEED_LABEL + 2, w(STRIP + 0x58 + di));
        text(T0, SPEED_LABEL, 0x01);
        di += 2;
        setB(COUNTER, b(COUNTER) - 1);
        if (b(COUNTER) === 0) break;
    }
    tapeColumn(0);
}

function altitudeTape() {
    const alt = uw(OUR_ALT);
    let di = i16((Math.floor(alt / 1000) - 1) * 2);
    const rem = alt % 1000;
    setW(ALT_REM, rem);
    const hundredsPix = Math.floor(((rem << b(SCALE_SHIFT)) & 0xffff) / 100);
    setB(COUNTER, 5);
    let second = true;
    if (di < 0) {
        const r = uw(ALT_REM);
        const dl = lo(Math.floor(r / 100) - 1);
        const al = lo(Math.floor((((r % 100) << b(SCALE_SHIFT)) & 0xffff) / 10) + b(ORIGIN_X));
        setB(T0 + 10, al);
        setB(RENDER_MODE, dl);
        setB(RENDER_X, al - b(BACK_SHIFT));
        di = dl * 2;
        for (;;) {
            setB(T0 + 10, b(T0 + 10) - b(TICK_PITCH));
            setW(T0 + 8, w(ALT_TICK));
            if (di >= 0x28) {
                di = 0;
                setB(COUNTER, b(COUNTER) - 1);
                setW(RENDER_X, w(RENDER_X) - w(TICK_PITCH));
                continue;
            }
            u8[STRIP] = u8[STRIP + 0xa9 + di];
            text(T0, STRIP, 0x01);
            di += 2;
            setB(COUNTER, b(COUNTER) - 1);
            if (b(COUNTER) === 0) { second = false; break; }
            if (di >= 0x14) { di = 2; break; }
        }
    } else {
        const v = hundredsPix + w(ORIGIN_X);
        setW(T0 + 10, v);
        setB(RENDER_MODE, 2);
        setB(RENDER_X, v - b(BACK_SHIFT));
    }
    if (second) {
        for (;;) {
            setB(T0 + 10, b(T0 + 10) - b(TICK_PITCH));
            setW(T0 + 8, w(ALT_TICK));
            if (di === 0) {
                text(T0, STRIP + 4, 0x01);
            } else {
                setW(ALT_LABEL, w(STRIP + 0xa8 + di));
                text(T0, ALT_LABEL, 0x01);
            }
            di += 2;
            setB(COUNTER, b(COUNTER) - 1);
            if (b(COUNTER) === 0) break;
        }
    }
    tapeColumn(2);
}

function compass() {
    const head = (uw(OUR_HEAD) - 0x2000) & 0xffff;
    const dl = head >> 8;
    const s = ((head & 0x1f80) << 1) & 0xffff;
    const prod = (s >> 8) * b(PIX_PER_DEG);
    const p6 = prod >> 6;
    setB(MARKER, p6);
    const x0 = lo(b(HEAD) - ((p6 >> 8) & 0xff));
    setW(COMPASS_X, x0);
    setW(T1 + 8, x0);
    setW(SCROLL, (dl >> 2) & 0x38);
    const tape = 0x2aaa;
    text(T1, tape + w(SCROLL), 0x02);
    for (let k = 0; k < 2; k++) {
        setW(SCROLL, (w(SCROLL) + 8) & 0x3f);
        setW(COMPASS_X, w(COMPASS_X) + w(PIX_PER_DEG));
        setW(T1 + 8, w(COMPASS_X));
        text(T1, tape + w(SCROLL), 0x04);
    }
    if (uw(COMPASS_X) >= uw(WRAP_LIMIT)) return;
    setW(SCROLL, (w(SCROLL) + 8) & 0x3f);
    let bx = tape + w(SCROLL);
    setW(bx + 4, w(bx));
    setW(bx + 6, w(bx + 2));
    bx += 4;
    setW(COMPASS_X, w(COMPASS_X) + w(PIX_PER_DEG));
    setW(T1 + 8, w(COMPASS_X));
    text(T1, bx, 0x03);
    let idx = b(MARKER) % lo(w(HEAD_MOD));
    if (uw(OUR_HEAD) & 0x2000) idx += w(HEAD_WRAP);
    if (idx >= w(HEAD_MOD)) idx -= w(HEAD_MOD);
    setW(S0 + 4, w((b(HALF) === 1 ? 0x2afe : 0x2aea) + idx * 2));
    gfx.blitSprite(block(S0));
}

function frame() {
    color(0x0f);
    if (b(HALF) === 0) {
        line(0x2e, 0x5a, 0x2e, 0x0e);
        line(0x112, 0x5a, 0x112, 0x0e);
        color(8);
        line(0x2d, 0x5a, 0x2d, 0x0e);
        line(0x113, 0x5a, 0x113, 0x0e);
        line(0x113, 0x0e, 0xe8, 0x02);
        line(0xe8, 0x02, 0x5a, 0x02);
        line(0x2d, 0x0e, 0x59, 0x02);
    } else {
        line(0x62, 0x5a, 0x62, 0x1e);
        line(0xdd, 0x5a, 0xdd, 0x1e);
        color(8);
        line(0x61, 0x5a, 0x61, 0x1e);
        line(0xde, 0x5a, 0xde, 0x1e);
        line(0xde, 0x1e, 0xd1, 0x11);
        line(0xd1, 0x11, 0x6e, 0x11);
        line(0x6e, 0x11, 0x61, 0x1e);
    }
}

function pitchLadder() {
    const X = CTB + 0xec, Y = CTB + 0x15c, CNT = CTB + 0x1cc, VI = CTB + 0x1e8;
    const pitch = w(OUR_PITCH);
    let ap = (pitch < 0 ? -pitch : pitch) & 0xffff;
    ap >>= 6;
    let t = ((ap * 360) >>> 8) & 0xffff;
    let ch = Math.floor(t / 40) & 0xff;
    t = ((t % 40) * b(RUNG_STEP)) & 0xffff;
    let subY = Math.floor(t / 40);
    if (pitch < 0) subY = b(RUNG_STEP) - subY;
    subY = lo(subY + b(PITCH_CY));
    if (pitch < 0) ch = lo(-i8(ch) - 1);
    const cursor = i16(i8(ch) - 2);
    setW(CURSOR, cursor);
    let bxY = subY;
    let dl = i8(cursor);
    let di = 0, si = 0;
    ch = 0;
    const vx0 = w(VX0), vx1 = w(VX1), vx2 = w(VX2), vx3 = w(VX3), step = w(RUNG_STEP);
    for (let cl = 5; cl > 0; cl--) {
        const d = dl;
        if (d === 9) {
            setW(X + di, vx0); setW(X + 2 + di, vx3);
            setW(Y + di, bxY); setW(Y + 2 + di, bxY);
            u8[CNT + si] = 1; u8[CNT + 1 + si] = 0;
            setW(VI + si, di); di += 2;
            setW(VI + 1 + si, di); di += 2;
            ch += 1;
        } else if (d === -9 || d === 0) {
            setW(X + di, vx0); setW(X + 2 + di, vx1); setW(X + 4 + di, vx2); setW(X + 6 + di, vx3);
            for (let k = 0; k < 8; k += 2) setW(Y + k + di, bxY);
            u8[CNT + si] = 1; u8[CNT + 1 + si] = 1;
            setW(VI + si, di); di += 6;
            setW(VI + 1 + si, di); di += 2;
            ch += 2;
        } else if (d > 0) {
            // 3 segments with open ends: -5 above (> 9), +5 (1..8)
            const sh = d > 9 ? -5 : 5;
            setW(X + di, vx0); setW(X + 2 + di, vx0); setW(X + 4 + di, vx3); setW(X + 6 + di, vx3);
            setW(Y + 2 + di, bxY); setW(Y + 4 + di, bxY);
            setW(Y + di, bxY + sh); setW(Y + 6 + di, bxY + sh);
            u8[CNT + si] = 3; u8[CNT + 1 + si] = 0;
            di += 2; setW(VI + si, di);
            di += 2; setW(VI + 1 + si, di);
            di += 4;
            ch += 3;
        } else {
            // dashed, 4 segments: +5 (< -9), -5 (-8..-1)
            const sh = d < -9 ? 5 : -5;
            setW(X + di, vx0); setW(X + 2 + di, vx0); setW(X + 4 + di, vx1);
            setW(X + 6 + di, vx2); setW(X + 8 + di, vx3); setW(X + 10 + di, vx3);
            for (let k = 2; k < 10; k += 2) setW(Y + k + di, bxY);
            setW(Y + di, bxY + sh); setW(Y + 10 + di, bxY + sh);
            u8[CNT + si] = 2; u8[CNT + 1 + si] = 2;
            di += 2; setW(VI + si, di);
            di += 6; setW(VI + 1 + si, di);
            di += 4;
            ch += 4;
        }
        si += 2;
        bxY -= step;
        dl = i8(dl + 1);
    }
    setB(TAPE_CHAR, ch);
    // rotate the vertices by the roll
    const roll = w(OUR_ROLL);
    const c = sine(0x4000 - roll), s = sine(-roll);
    const hi = (v: number) => i16(Math.floor(v / 65536));
    for (di -= 2; di >= 0; di -= 2) {
        const x = w(X + di), y = w(Y + di);
        const nx = i16(hi(c * x * 2) - hi(s * y * 2));
        const ny = i16((hi(3 * c * y) >> 1) + (hi(3 * s * x) >> 1));
        setW(X + di, nx);
        setW(Y + di, ny);
    }
    if (!b(LADDER_ON)) return;
    const savedX = w(CLIP_MAXX), savedY = w(CLIP_MAXY);
    color(b(LADDER_COLOR));
    gfx.setBlitOffset(uw(PITCH_OFS));
    setW(CLIP_MAXX, w(PITCH_MAXX));
    setW(CLIP_MAXY, w(PITCH_MAXY));
    di = 0;
    si = 0;
    setB(COLUMN, 0);
    for (;;) {
        setW(LX1, w(X + di) + w(DRAW_X));
        setW(LY1, w(Y + di) + w(DRAW_Y));
        setW(LX2, w(X + 2 + di) + w(DRAW_X));
        setW(LY2, w(Y + 2 + di) + w(DRAW_Y));
        clipLine();
        di += 2;
        setB(COLUMN, b(COLUMN) + 1);
        u8[CNT + si]--;
        if (u8[CNT + si] !== 0) continue;
        di += 2;
        si++;
        if (u8[CNT + si] === 0) si++;
        if (i8(b(COLUMN)) < i8(b(TAPE_CHAR))) continue;
        break;
    }
    // the rung labels, rotated with the ladder
    si = 0;
    setW(CURSOR, w(CURSOR) + 11);
    setW(SEGS, 5);
    let r = ((uw(OUR_ROLL) >> 8) >> 2) & 0xff;
    let ti = r * 2;
    setW(ROLL_A, w(TRIG + ti) + 2);
    setW(ROLL_A + 2, w(TRIG + 0x80 + ti));
    setW(ROLL_A + 4, w(TRIG + 0x100 + ti) + 2);
    setW(ROLL_A + 6, w(TRIG + 0x180 + ti));
    r = ((((uw(OUR_ROLL) >> 8) + 0x80) & 0xff) >> 2) & 0xff;
    ti = r * 2;
    setW(ROLL_B, w(TRIG + ti) - 1);
    setW(ROLL_B + 2, w(TRIG + 0x80 + ti));
    setW(ROLL_B + 4, w(TRIG + 0x100 + ti) - 1);
    setW(ROLL_B + 6, w(TRIG + 0x180 + ti));
    const label = (ofs: number) => {
        const idx4 = (w(CURSOR) * 4) & 0xffff;
        setW(DRAW_STR, w((LABELS + idx4) & 0xffff));
        setW(DRAW_STR + 2, w((LABELS + 2 + idx4) & 0xffff));
        const vi = w(VI + si) & 0xff;
        setW(T2 + 8, w(X + vi) + w(i16(idx4) >= 0x2c ? ofs : ofs + 4) + w(LABEL_X));
        setW(T2 + 10, w(Y + vi) + w(vi >= 0x2c ? ofs + 2 : ofs + 6) + w(LABEL_Y));
        text(T2, DRAW_STR, 0x06);
        si++;
    };
    for (;;) {
        label(ROLL_B);
        label(ROLL_A);
        setW(CURSOR, w(CURSOR) + 1);
        setW(SEGS, w(SEGS) - 1);
        if (w(SEGS) === 0) break;
    }
    setW(CLIP_MAXY, savedY);
    setW(CLIP_MAXX, savedX);
    gfx.setBlitOffset(0);
}

/** 10a8:0000: the HUD on the display page. */
export function drawHud(): void {
    const page = gfx.getDisplayPage() & 0xff;
    for (const t of [T0, T1, T2, T3]) setW(t, page);
    for (const s of [S0, S1, S2, S3]) setW(s + 6, page);
    const mode = b(MODE);
    if (mode === 0) speedTape();
    if (mode <= 1) {
        color(b(COLOR));
        const half = b(HALF) !== 0;
        if (mode === 0) {
            if (half) { line(0x7a, 0x3c, 0x7c, 0x3c); line(0xc4, 0x3c, 0xc6, 0x3c); }
            else { line(0x49, 0x34, 0x4c, 0x34); line(0xf3, 0x34, 0xf6, 0x34); }
        }
        if (half) line(0x9f, 0x1d, 0x9f, 0x1e);
        else line(0x9f, 0x10, 0x9f, 0x12);
        if (mode === 0) altitudeTape();
        compass();
    }
    frame();
    if (b(SPRITE1_ON)) gfx.blitSprite(block(S1));
    setW(T3 + 8, w(GEE_X));
    text(T3, GEE_STR, 0x04);
    pitchLadder();
}
