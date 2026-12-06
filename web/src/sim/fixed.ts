/**
 * 16-bit integer arithmetic used by the original game logic (egmath.c,
 * eg3dmath.c, eg3drast.c). Values are kept as JS numbers and wrapped explicitly
 * wherever the C code relies on int16/uint16 overflow.
 */
import { ANGLE_LUT } from '../data/tables.generated';

/** Wrap to signed 16-bit. */
export const i16 = (v: number): number => (((v | 0) & 0xffff) ^ 0x8000) - 0x8000;
/** Wrap to unsigned 16-bit. */
export const u16 = (v: number): number => (v | 0) & 0xffff;
/** C integer division (truncates toward zero). */
export const idiv = (a: number, b: number): number => (b === 0 ? 0 : Math.trunc(a / b));

/** eg3dmath.c sineInterp: table lookup with linear interpolation; angle is 16-bit, 0x10000 = full turn. */
export function sine(angle: number): number {
    const a = u16(angle);
    const idx = (a >> 8) & 0xff;
    const frac = a & 0xff;
    const v0 = ANGLE_LUT[idx];
    const v1 = ANGLE_LUT[idx + 1];
    return i16(v0 + ((((v1 - v0) * frac) + 0x80) >> 8));
}

export const cosine = (angle: number): number => sine(u16(angle) + 0x4000);

/** round((a*b) >> 15) with the original's carry rounding. */
export function fixedMulQ14(a: number, b: number): number {
    const p = i16(a) * i16(b);
    return i16(Math.floor(p / 32768) + (Math.floor(p / 16384) & 1));
}

export const sinMul = (angle: number, value: number): number => fixedMulQ14(sine(angle), value);
export const cosMul = (angle: number, value: number): number => sinMul(u16(angle) + 0x4000, value);

/** rng(x,a,b): clamp, but values <= -0x4000 select the maximum. */
export function clampRange(value: number, min: number, max: number): number {
    value = i16(value);
    if (value > max) return max;
    if (value >= min) return value;
    if (value <= -0x4000) return max;
    return min;
}

export function clampValue(value: number, min: number, max: number): number {
    value = i16(value);
    return value > max ? max : value < min ? min : value;
}

export function rangeApprox(dx: number, dy: number): number {
    dx = Math.abs(i16(dx));
    dy = Math.abs(i16(dy));
    const d = dx > dy ? (dy >> 1) + dx : (dx >> 1) + dy;
    return d > 0x7fff ? 0x7fff : d;
}

export function signOf(v: number): number {
    return v === 0 ? 0 : v > 0 ? 1 : -1;
}

const BEARING_EAST = 0x4000;
const BEARING_SOUTH = 0x8000;
const BEARING_WEST = 0xc000;

/** Compass bearing (0 = north, 0x4000 = east) of the vector (dx, dy north-positive). */
export function computeBearing(dx: number, dy: number): number {
    dx = i16(dx);
    dy = i16(dy);
    if (dx === 0) return dy > 0 ? 0 : i16(BEARING_SOUTH);
    if (dy === 0) return dx > 0 ? BEARING_EAST : i16(BEARING_WEST);
    let numer: number, denom: number, swapped: boolean;
    if (Math.abs(dx) > Math.abs(dy)) {
        numer = Math.abs(dy) << 14;
        denom = Math.abs(dx);
        swapped = true;
    } else {
        numer = Math.abs(dx) << 14;
        denom = Math.abs(dy);
        swapped = false;
    }
    const ratio = i16(idiv(numer, denom));
    const angle = i16(Math.floor(((0x2800 - Math.floor((Math.abs(0x1333 - ratio) * 0xb00) / 16384)) * ratio) / 16384));
    let r: number;
    if (dx > 0) {
        if (dy > 0) r = swapped ? BEARING_EAST - angle : angle;
        else r = swapped ? angle + BEARING_EAST : BEARING_SOUTH - angle;
    } else {
        if (dy > 0) r = swapped ? angle + BEARING_WEST : -angle;
        else r = swapped ? BEARING_WEST - angle : angle + BEARING_SOUTH;
    }
    return i16(r);
}

export function isqrt(value: number): number {
    value = Math.abs(i16(value));
    if (value < 4) return 1;
    let guess = value >> 2;
    let q: number;
    do {
        q = idiv(value, guess);
        guess = (guess + q) >> 1;
    } while (Math.abs(guess - q) > 1);
    return guess;
}

/** Iasin: 16-bit word-degree arcsine by table interpolation. */
export function valueToAngle(value: number): number {
    value = i16(value);
    if (value === -0x8000) return i16(0xc000);
    const mag = Math.abs(value);
    let angle = 0;
    for (let ti = (mag >> 9) + 1; ti >= 0; ti--) {
        if (ANGLE_LUT[ti] <= mag) {
            const span = ANGLE_LUT[ti + 1] - ANGLE_LUT[ti];
            angle = i16(idiv((mag - ANGLE_LUT[ti]) * 256, span) + ti * 256);
            break;
        }
    }
    return value < 0 ? i16(-angle) : angle;
}

export const complementAngle = (v: number): number => i16(0x4000 - valueToAngle(v));

/** IntDiv: divide two signed Q15 fractions. */
export function signedRatio16(num: number, den: number): number {
    num = i16(num);
    den = i16(den);
    const s = (num < 0 ? -1 : 1) * (den < 0 ? -1 : 1);
    const an = Math.abs(num), ad = Math.abs(den);
    if (ad === 0) return 0;
    const q = u16(Math.floor((an * 65536) / ad) >>> 1);
    return u16(q * s);
}

/** High word of (a*b) << 1 (Q15 product). */
const q15hi = (a: number, b: number) => i16(Math.floor((i16(a) * i16(b) * 2) / 65536));
const q15sum = (a: number, b: number, c: number, d: number, sub: boolean) => {
    const t = i16(a) * i16(b) * 2;
    const u = i16(c) * i16(d) * 2;
    return i16(Math.floor((sub ? t - u : t + u) / 65536));
};

/** eg3drast.c buildRotationMatrix (angleX = yaw, angleY = pitch, angleZ = roll). */
export function buildRotationMatrix(m: Int16Array | number[], angleX: number, angleY: number, angleZ: number) {
    const SY = sine(angleX), CY = cosine(angleX);
    const P = sine(angleZ), Ro = cosine(angleZ);
    const R = sine(angleY), D = cosine(angleY);
    const mSI = q15hi(R, P);
    const mBP = q15hi(R, Ro);
    m[0] = q15sum(mSI, SY, CY, Ro, false);
    m[1] = q15sum(mBP, SY, CY, P, true);
    m[2] = q15hi(SY, D);
    m[3] = q15hi(P, D);
    m[4] = q15hi(Ro, D);
    m[5] = i16(-R);
    m[6] = q15sum(mSI, CY, SY, Ro, true);
    m[7] = q15sum(mBP, CY, SY, P, false);
    m[8] = q15hi(CY, D);
}

/** R = A * B, Q15 entries. */
export function multiplyMatrix3x3(A: ArrayLike<number>, B: ArrayLike<number>, R: Int16Array | number[]) {
    const out = new Array<number>(9);
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            const acc = A[row * 3] * B[col] * 2 + A[row * 3 + 1] * B[3 + col] * 2 + A[row * 3 + 2] * B[6 + col] * 2;
            out[row * 3 + col] = i16(Math.floor(acc / 65536));
        }
    }
    for (let i = 0; i < 9; i++) R[i] = out[i];
}
