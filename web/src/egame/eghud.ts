/**
 * eghudm.c + eghudr.c: the HUD instrument gauges (speed / altitude tapes,
 * compass strip, gauge frame, gun-sight, G readout, pitch ladder).
 */
import { gfx } from '../c/gfx';
import { i8, i16, u16 } from '../c/cstd';
import { D, ADDR, mem } from './egdata.generated';

const W16 = (p: number) => mem.i16(p);
const setW16 = (p: number, v: number) => mem.setI16(p, v);
const bytesAt = (p: number) => mem.u8.subarray(p);
const setLo = (arr: Int16Array, i: number, v: number) => {
    arr[i] = (arr[i] & ~0xff) | (v & 0xff);
};
const lo = (v: number) => v & 0xff;

/** nsine: 256-entry table + linear interpolation. */
function nsine(angle: number): number {
    const a = u16(angle);
    const idx = (a >> 8) & 0xff;
    const frac = a & 0xff;
    const v0 = D.g_angleLut[idx];
    const v1 = D.g_angleLut[idx + 1];
    return i16(v0 + i16(((v1 - v0) * frac + 0x80) >> 8));
}
export const hudSine = nsine;

export function hudPitchScale(ap: number): number {
    return i16((u16(ap) * 360) >>> 8);
}

function clipOutcode(x: number, y: number, maxX: number, maxY: number) {
    let c = 0;
    if (x < 0) c |= 1;
    else if (x > maxX) c |= 2;
    if (y < 0) c |= 4;
    else if (y > maxY) c |= 8;
    return c;
}

/** drawClipLineGlobal: clip (g_lineX1..) to [0,g_clipMaxX]x[0,g_clipMaxY] then draw. */
export function drawClipLineGlobal(): number {
    let x1 = D.g_lineX1, y1 = D.g_lineY1, x2 = D.g_lineX2, y2 = D.g_lineY2;
    const maxX = D.g_clipMaxX, maxY = D.g_clipMaxY;
    let c1 = clipOutcode(x1, y1, maxX, maxY);
    let c2 = clipOutcode(x2, y2, maxX, maxY);
    for (;;) {
        if ((c1 | c2) === 0) break;
        if ((c1 & c2) !== 0) return 0;
        const oc = c1 ? c1 : c2;
        let cx = 0, cy = 0;
        if (oc & 8) {
            cx = i16(x1 + Math.trunc(((x2 - x1) * (maxY - y1)) / (y2 - y1)));
            cy = maxY;
        } else if (oc & 4) {
            cx = i16(x1 + Math.trunc(((x2 - x1) * (0 - y1)) / (y2 - y1)));
            cy = 0;
        } else if (oc & 2) {
            cy = i16(y1 + Math.trunc(((y2 - y1) * (maxX - x1)) / (x2 - x1)));
            cx = maxX;
        } else {
            cy = i16(y1 + Math.trunc(((y2 - y1) * (0 - x1)) / (x2 - x1)));
            cx = 0;
        }
        if (oc === c1) {
            x1 = cx;
            y1 = cy;
            c1 = clipOutcode(x1, y1, maxX, maxY);
        } else {
            x2 = cx;
            y2 = cy;
            c2 = clipOutcode(x2, y2, maxX, maxY);
        }
    }
    gfx.drawLine(x1, y1, x2, y2);
    return 0;
}

export function hudComplex(bxArg: number, dxArg: number, cxArg: number, siArg: number) {
    gfx.complexRender(bxArg, dxArg, cxArg, siArg);
}

/** hudRotateLadder: rotate the built ladder vertex pairs by roll. */
export function hudRotateLadder(di: number) {
    const sinR = nsine(0x4000 - D.g_ourRoll);
    const cosR = nsine(-D.g_ourRoll);
    const xb = ADDR.g_compassTapeBuf + 0xec, yb = ADDR.g_compassTapeBuf + 0x15c;
    const hi = (v: number) => i16(Math.floor(v / 65536));
    for (; di >= 0; di -= 2) {
        const x = W16(xb + di), y = W16(yb + di);
        let nx = hi(sinR * x * 2);
        nx = i16(nx - hi(cosR * y * 2));
        let ny = hi(3 * sinR * y) >> 1;
        ny = i16(ny + (hi(3 * cosR * x) >> 1));
        setW16(xb + di, nx);
        setW16(yb + di, ny);
    }
}

/** fillSpanRect: solid rectangle on pageDesc[0] in colour pageDesc[2]. */
export function fillSpanRect(pageDesc: ArrayLike<number>, left: number, top: number, right: number, bottom: number): number {
    gfx.fillSpanRect(pageDesc as unknown as { [i: number]: number }, left, top, right, bottom);
    return 0;
}

const setFill = (c: number) => gfx.setColor(c);
const drawLine = (x1: number, y1: number, x2: number, y2: number) => gfx.drawLine(x1, y1, x2, y2);
const drawTapeStr = (d: Int16Array, p: number, slot: number) => gfx.drawGlyphStr(d, bytesAt(p), slot);

export function setupInstrumentLayoutFar() {
    const g = D.gfxBufPtr;
    D.g_tapeSprite0[0] = g;
    D.g_tapeSprite1[0] = g;
    D.g_tapeSprite2[0] = g;
    D.g_tapeSprite3[0] = g;
    D.g_halfScaleRender = 0;
    D.g_tapeOriginX = 94;
    D.g_tapeCursorBackShift = 17;
    D.g_tapeTickPitch = 20;
    D.g_tapeScaleShift = 1;
    D.g_speedTapeTickStep = 0x31;
    D.g_altTapeTickStep = 0xff;
    D.g_headingBase = 109;
    D.g_headingPixPerDeg = 45;
    D.g_compassWrapLimit = 248;
    D.g_headingModulus = 10;
    D.g_headingWrapOffset = 5;
    D.g_pitchVtxX0 = 0xffc4;
    D.g_pitchVtxX1 = 0xfff1;
    D.g_pitchVtxX2 = 16;
    D.g_pitchVtxX3 = 60;
    D.g_pitchRungVStep = 52;
    D.g_pitchCenterY = 104;
    D.g_pitchDrawX = 79;
    D.g_pitchDrawY = 36;
    D.g_pitchLabelY = 56;
    D.g_pitchLabelX = 159;
    D.g_pitchBlitOfs = 0x1950;
    D.g_pitchClipMaxX = 160;
    D.g_pitchClipMaxY = 76;
    D.g_geeReadoutX = 60;
    const t0 = D.g_tapeText0, t1 = D.g_tapeText1, t2 = D.g_tapeText2, t3 = D.g_tapeText3;
    t0[7] = 26;
    t0[8] = 86;
    t0[6] = 0;
    t1[6] = t2[6] = t3[6] = 0;
    t1[5] = 10;
    t1[9] = 90;
    t1[10] = 230;
    const s1 = D.g_tapeSprite1, s0 = D.g_tapeSprite0;
    s1[1] = 130;
    s1[2] = 38;
    s1[4] = 147;
    s1[5] = 48;
    s1[6] = 25;
    s1[7] = 15;
    s0[4] = 90;
    s0[5] = 16;
    s0[6] = 141;
    s0[7] = 3;
    t2[7] = 20;
    t2[9] = 78;
    t2[10] = 241;
    t3[5] = 16;
}

export function drawInstrumentGaugesFar() {
    gfx.setBlitOffset(0);
    const disp = gfx.getDisplayPage() & 0xff;
    const t0 = D.g_tapeText0, t1 = D.g_tapeText1, t2 = D.g_tapeText2, t3 = D.g_tapeText3;
    t0[0] = t1[0] = t2[0] = t3[0] = disp;
    D.g_tapeSprite0[3] = D.g_tapeSprite1[3] = D.g_tapeSprite2[3] = D.g_tapeSprite3[3] = disp;
    const strip = ADDR.g_tapeDigitStrip;
    const ctb = ADDR.g_compassTapeBuf;
    const CB = D.g_compassTapeBuf;
    let di: number, dl: number;

    // ---- speed tape
    {
        let knots = u16(D.g_knots);
        dl = i8(Math.floor(knots / 50) - 1);
        knots = u16((knots % 50) << D.g_tapeScaleShift);
        let al = lo(Math.floor(knots / 5) + D.g_tapeOriginX);
        setLo(t0, 5, al);
        D.g_tapeRenderMode = lo(dl);
        al = lo(al - D.g_tapeCursorBackShift);
        D.g_tapeRenderX = (D.g_tapeRenderX & ~0xff) | al;
        di = lo(dl) * 2;
        D.g_tapePageCounter = 4;
        for (;;) {
            setLo(t0, 5, lo(t0[5]) - lo(D.g_tapeTickPitch));
            t0[4] = D.g_speedTapeTickStep;
            if (di >= 40) {
                di = 0;
                D.g_tapePageCounter = D.g_tapePageCounter - 1;
                D.g_tapeRenderX = D.g_tapeRenderX - D.g_tapeTickPitch;
                continue;
            }
            setW16(ADDR.g_speedLabelBuf, W16(strip + di + 8));
            setW16(ADDR.g_speedLabelBuf + 2, W16(strip + di + 0x58));
            drawTapeStr(t0, ADDR.g_speedLabelBuf, 0x01);
            di += 2;
            D.g_tapePageCounter = D.g_tapePageCounter - 1;
            if (D.g_tapePageCounter === 0) break;
        }
        hudComplex(D.g_tapeRenderX, D.g_tapeRenderMode, D.g_halfScaleRender, 0);
    }

    setFill(0x0f);
    drawLine(73, 56, 76, 56);
    drawLine(243, 56, 246, 56);
    drawLine(159, 20, 159, 22);

    // ---- altitude tape
    {
        const alt = u16(D.g_altitude);
        const thousands = Math.floor(alt / 1000) - 1;
        let rem = alt % 1000;
        D.g_altRemainder = rem;
        const hundredsPix = u16(Math.floor(u16(rem << D.g_tapeScaleShift) / 100));
        di = thousands * 2;
        D.g_tapePageCounter = 4;
        let done = false;
        if (di < 0) {
            const ar = u16(D.g_altRemainder);
            dl = i8(Math.floor(ar / 100) - 1);
            rem = u16((ar % 100) << D.g_tapeScaleShift);
            let al = lo(Math.floor(rem / 10) + D.g_tapeOriginX);
            setLo(t0, 5, al);
            D.g_tapeRenderMode = lo(dl);
            al = lo(al - D.g_tapeCursorBackShift);
            D.g_tapeRenderX = (D.g_tapeRenderX & ~0xff) | al;
            di = lo(dl) * 2;
            for (;;) {
                setLo(t0, 5, lo(t0[5]) - lo(D.g_tapeTickPitch));
                t0[4] = D.g_altTapeTickStep;
                if (di >= 40) {
                    di = 0;
                    D.g_tapePageCounter = D.g_tapePageCounter - 1;
                    D.g_tapeRenderX = D.g_tapeRenderX - D.g_tapeTickPitch;
                    continue;
                }
                mem.u8[strip] = mem.u8[strip + di + 0xa9];
                drawTapeStr(t0, strip, 0x01);
                di += 2;
                D.g_tapePageCounter = D.g_tapePageCounter - 1;
                if (D.g_tapePageCounter === 0) {
                    done = true;
                    break;
                }
                if (di >= 20) {
                    di = 2;
                    break;
                }
            }
        } else {
            t0[5] = hundredsPix + D.g_tapeOriginX;
            D.g_tapeRenderMode = 2;
            D.g_tapeRenderX = (D.g_tapeRenderX & ~0xff) | lo(hundredsPix + D.g_tapeOriginX - D.g_tapeCursorBackShift);
        }
        if (!done) {
            for (;;) {
                setLo(t0, 5, lo(t0[5]) - lo(D.g_tapeTickPitch));
                t0[4] = D.g_altTapeTickStep;
                if (di === 0) {
                    drawTapeStr(t0, strip + 4, 0x01);
                } else {
                    setW16(ADDR.g_altLabelBuf, W16(strip + di + 0xa8));
                    drawTapeStr(t0, ADDR.g_altLabelBuf, 0x01);
                }
                di += 2;
                D.g_tapePageCounter = D.g_tapePageCounter - 1;
                if (D.g_tapePageCounter === 0) break;
            }
        }
        hudComplex(D.g_tapeRenderX, D.g_tapeRenderMode, D.g_halfScaleRender, 2);
    }

    // ---- compass strip
    {
        const head = u16(D.g_ourHead - 0x2000);
        const headHi = (head >> 8) & 0xff;
        const s = u16((head & 0x1f80) << 1);
        const prod = ((s >> 8) & 0xff) * lo(D.g_headingPixPerDeg);
        const p6 = prod >> 6;
        D.g_compassMarkerPhase = p6 & 0xff;
        D.g_compassDrawX = lo(lo(D.g_headingBase) - ((p6 >> 8) & 0xff));
        t1[4] = D.g_compassDrawX;
        D.g_compassScrollIdx = (headHi >> 2) & 0x38;
        drawTapeStr(t1, ctb + 132 + D.g_compassScrollIdx, 0x02);
        for (let k = 0; k < 2; k++) {
            D.g_compassScrollIdx = (D.g_compassScrollIdx + 8) & 0x3f;
            D.g_compassDrawX = D.g_compassDrawX + D.g_headingPixPerDeg;
            t1[4] = D.g_compassDrawX;
            drawTapeStr(t1, ctb + 132 + D.g_compassScrollIdx, 0x04);
        }
        if (u16(D.g_compassDrawX) < u16(D.g_compassWrapLimit)) {
            D.g_compassScrollIdx = (D.g_compassScrollIdx + 8) & 0x3f;
            let bx = ctb + 132 + D.g_compassScrollIdx;
            setW16(bx + 4, W16(bx));
            setW16(bx + 6, W16(bx + 2));
            bx += 4;
            D.g_compassDrawX = D.g_compassDrawX + D.g_headingPixPerDeg;
            t1[4] = D.g_compassDrawX;
            drawTapeStr(t1, bx, 0x03);
            let idx = D.g_compassMarkerPhase % lo(D.g_headingModulus);
            if (D.g_ourHead & 0x2000) idx += D.g_headingWrapOffset;
            if (idx >= D.g_headingModulus) idx -= D.g_headingModulus;
            D.g_tapeSprite0[2] = W16(ctb + 0xc4 + idx * 2);
            gfx.blitSprite(D.g_tapeSprite0);
        }
    }

    // ---- gauge frame
    drawLine(46, 96, 46, 15);
    drawLine(274, 96, 274, 15);
    setFill(8);
    drawLine(45, 96, 45, 15);
    drawLine(275, 96, 275, 15);
    drawLine(275, 15, 232, 3);
    drawLine(232, 3, 90, 3);
    drawLine(45, 15, 89, 3);

    if (D.g_hudDrawnFlag !== 0) gfx.blitSprite(D.g_tapeSprite1);

    t3[4] = D.g_geeReadoutX;
    drawTapeStr(t3, ADDR.g_geeStringBuf, 0x04);

    // ---- pitch ladder
    {
        const pitch = D.g_ourPitch;
        let ap = u16(pitch < 0 ? -pitch : pitch);
        ap >>= 6;
        let t = u16(hudPitchScale(ap));
        let ch = Math.floor(t / 40) & 0xff;
        t = u16((t % 40) * lo(D.g_pitchRungVStep));
        let subY = Math.floor(t / 40);
        if (pitch < 0) subY = lo(D.g_pitchRungVStep) - subY;
        subY = lo(subY + D.g_pitchCenterY);
        if (pitch < 0) ch = i8(-i8(ch) - 1);
        let cursorX = i16(i8(ch) - 2);
        let bxY = subY;
        dl = i8(cursorX & 0xff);
        let cl = 5;
        di = 0;
        let si = 0;
        ch = 0;
        const X = ctb + 0xec, Y = ctb + 0x15c;
        const vx0 = D.g_pitchVtxX0, vx1 = D.g_pitchVtxX1, vx2 = D.g_pitchVtxX2, vx3 = D.g_pitchVtxX3;
        const step = D.g_pitchRungVStep;
        for (;;) {
            const d = dl;
            if (d === 9) {
                setW16(X + di, vx0);
                setW16(X + 2 + di, vx3);
                setW16(Y + di, bxY);
                setW16(Y + 2 + di, bxY);
                CB[0x1cc + si] = 1;
                CB[0x1cd + si] = 0;
                setW16(ctb + 0x1e8 + si, di);
                di += 2;
                setW16(ctb + 0x1e9 + si, di);
                di += 2;
                ch += 1;
            } else if (d === -9 || d === 0) {
                setW16(X + di, vx0);
                setW16(X + 2 + di, vx1);
                setW16(X + 4 + di, vx2);
                setW16(X + 6 + di, vx3);
                for (let k = 0; k < 8; k += 2) setW16(Y + k + di, bxY);
                CB[0x1cc + si] = 1;
                CB[0x1cd + si] = 1;
                setW16(ctb + 0x1e8 + si, di);
                di += 6;
                setW16(ctb + 0x1e9 + si, di);
                di += 2;
                ch += 2;
            } else if (d > 9 || (d > 0 && d < 9)) {
                // 3-segment rung (open end), shifted -5 above the horizon (>9) or +5 (1..8)
                const sh = d > 9 ? -5 : 5;
                setW16(X + di, vx0);
                setW16(X + 2 + di, vx0);
                setW16(X + 4 + di, vx3);
                setW16(X + 6 + di, vx3);
                setW16(Y + 2 + di, bxY);
                setW16(Y + 4 + di, bxY);
                setW16(Y + di, bxY + sh);
                setW16(Y + 6 + di, bxY + sh);
                CB[0x1cc + si] = 3;
                CB[0x1cd + si] = 0;
                di += 2;
                setW16(ctb + 0x1e8 + si, di);
                di += 2;
                setW16(ctb + 0x1e9 + si, di);
                di += 4;
                ch += 3;
            } else {
                // 4-segment dashed rung, +5 (< -9) or -5 (-8..-1)
                const sh = d < -9 ? 5 : -5;
                setW16(X + di, vx0);
                setW16(X + 2 + di, vx0);
                setW16(X + 4 + di, vx1);
                setW16(X + 6 + di, vx2);
                setW16(X + 8 + di, vx3);
                setW16(X + 10 + di, vx3);
                for (let k = 2; k < 10; k += 2) setW16(Y + k + di, bxY);
                setW16(Y + di, bxY + sh);
                setW16(Y + 10 + di, bxY + sh);
                CB[0x1cc + si] = 2;
                CB[0x1cd + si] = 2;
                di += 2;
                setW16(ctb + 0x1e8 + si, di);
                di += 6;
                setW16(ctb + 0x1e9 + si, di);
                di += 4;
                ch += 4;
            }
            si += 2;
            bxY -= step;
            dl = i8(dl + 1);
            if (--cl === 0) break;
        }
        const tapeChar = lo(ch);
        di -= 2;
        hudRotateLadder(di);

        if (D.g_highGeeFlag[0] !== 0) {
            const savedMaxX = D.g_clipMaxX, savedMaxY = D.g_clipMaxY;
            setFill(D.gfxModeUnset !== 0 ? 0 : 7);
            gfx.setBlitOffset(D.g_pitchBlitOfs);
            D.g_clipMaxX = D.g_pitchClipMaxX;
            D.g_clipMaxY = D.g_pitchClipMaxY;
            di = 0;
            si = 0;
            let column = 0;
            for (;;) {
                D.g_lineX1 = W16(X + di) + D.g_pitchDrawX;
                D.g_lineY1 = W16(Y + di) + D.g_pitchDrawY;
                D.g_lineX2 = W16(X + 2 + di) + D.g_pitchDrawX;
                D.g_lineY2 = W16(Y + 2 + di) + D.g_pitchDrawY;
                drawClipLineGlobal();
                di += 2;
                column++;
                CB[0x1cc + si] = CB[0x1cc + si] - 1;
                if (CB[0x1cc + si] !== 0) continue;
                di += 2;
                si++;
                if (CB[0x1cc + si] === 0) si++;
                if (column < i8(tapeChar)) continue;
                break;
            }

            // rung labels
            si = 0;
            cursorX += 11;
            const ttb = ADDR.g_timerTickByte;
            let rollIdx = ((u16(D.g_ourRoll) >> 8) >> 2) & 0xff;
            di = rollIdx * 2;
            const A = [W16(ttb + 0x1a + di), W16(ttb + 0x9a + di), W16(ttb + 0x11a + di), W16(ttb + 0x19a + di)];
            rollIdx = (((u16(D.g_ourRoll) >> 8) + 0x80) >> 2) & 0xff;
            di = rollIdx * 2;
            const B = [W16(ttb + 0x1a + di), W16(ttb + 0x9a + di), W16(ttb + 0x11a + di), W16(ttb + 0x19a + di)];
            const labels = ADDR.g_pitchLabelTable;
            const drawStr = ADDR.g_tapeDrawStr;
            const label = (ofs: number[]) => {
                const idx4 = cursorX * 4;
                if (idx4 >= 0 && idx4 + 3 < 92) {
                    setW16(drawStr, W16(labels + idx4));
                    setW16(drawStr + 2, W16(labels + idx4 + 2));
                } else {
                    mem.u8[drawStr] = 0;
                }
                const vi = W16(ctb + 0x1e8 + si) & 0xff;
                let ax = W16(X + vi) + (idx4 >= 0x2c ? ofs[0] : ofs[2]);
                t2[4] = ax + D.g_pitchLabelX;
                ax = W16(Y + vi) + (vi >= 0x2c ? ofs[1] : ofs[3]);
                t2[5] = ax + D.g_pitchLabelY;
                drawTapeStr(t2, drawStr, 0x06);
                si++;
            };
            for (let seg = 5; seg > 0; seg--) {
                label(B);
                label(A);
                cursorX++;
            }
            D.g_clipMaxY = savedMaxY;
            D.g_clipMaxX = savedMaxX;
            gfx.setBlitOffset(0);
        }
        D.g_tapeCursorX = cursorX;
        D.g_tapeChar = tapeChar;
    }
}
