/* Translated from vgflight.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { buildRotationMatrix, multiplyMatrix3x3 } from './vgdraw';
import { abs, memcpy, sub_109d_006c } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function applyRotationDelta(matA: any = 0, matB: any = 0): void {
    let p: number = 0;
    let a: number = 0;
    ++D.rotationCounter;
    if (!((i8(D.rotationCounter)) & 7)) {
        D.orientationDirty = 1;
    }
    multiplyMatrix3x3(matA, matB, D.matrixScratch);
    memcpy(D.orientMatrix, D.matrixScratch, 18);
}

export function matrixToAngles(): void {
    let c: number = 0;
    D.ourPitch = valueToAngle(-D.orientMatrix[5]);
    if ((c = i16(sub_109d_006c(D.ourPitch))) !== 0) {
        if (abs(D.orientMatrix[2]) < 0x5a81) {
            D.ourHead = valueToAngle(abs(signedRatio16(D.orientMatrix[2], c)));
        } else {
            D.ourHead = complementAngle(abs(signedRatio16(D.orientMatrix[8], c)));
        }
        if ((D.orientMatrix[2] <= 0) && (D.orientMatrix[8] < 0)) {
            D.ourHead = D.ourHead + 0x8000;
        }
        if ((D.orientMatrix[2] > 0) && (D.orientMatrix[8] < 0)) {
            D.ourHead = 0x8000 - D.ourHead;
        }
        if ((D.orientMatrix[2] < 0) && (D.orientMatrix[8] > 0)) {
            D.ourHead = -D.ourHead;
        }
        if (abs(D.orientMatrix[3]) < 0x5a81) {
            D.ourRoll = valueToAngle(abs(signedRatio16(D.orientMatrix[3], c)));
        } else {
            D.ourRoll = complementAngle(abs(signedRatio16(D.orientMatrix[4], c)));
        }
        if ((D.orientMatrix[3] <= 0) && (D.orientMatrix[4] < 0)) {
            D.ourRoll = D.ourRoll + 0x8000;
        }
        if ((D.orientMatrix[3] > 0) && (D.orientMatrix[4] < 0)) {
            D.ourRoll = 0x8000 - D.ourRoll;
        }
        if ((D.orientMatrix[3] < 0) && (D.orientMatrix[4] > 0)) {
            D.ourRoll = -D.ourRoll;
        }
    } else {
        D.ourRoll = 0;
        D.ourHead = valueToAngle(D.orientMatrix[1]);
        if ((D.orientMatrix[3] <= 0) && (D.orientMatrix[4] < 0)) {
            D.ourHead = D.ourHead + 0x8000;
        }
        if ((D.orientMatrix[3] > 0) && (D.orientMatrix[4] < 0)) {
            D.ourHead = 0x8000 - D.ourHead;
        }
        if ((D.orientMatrix[3] < 0) && (D.orientMatrix[4] > 0)) {
            D.ourHead = -D.ourHead;
        }
    }
    if ((D.ourPitch > 0x38e3) && (D.ourPitch < 0x4001)) {
        D.orientationDirty = 1;
    }
    if ((D.ourPitch < (0xc71d)) && (D.ourPitch > (0xbfff))) {
        D.orientationDirty = 1;
    }
    if (D.byte_2dfa && (D.ourRoll === 0)) {
        D.orientationDirty = 1;
    }
}

export function rebuildOrientation(): void {
    buildRotationMatrix(D.orientMatrix, D.ourHead, D.ourPitch, D.ourRoll);
    D.orientationDirty = 0;
    D.rotationCounter = 0;
}

export function signedRatio16(numerator: number = 0, denominator: number = 0): number {
    numerator = i16(numerator);
    denominator = i16(denominator);
    let unused2: number = 0;
    let unused1: number = 0;
    let denominatorSign: number = 0;
    let numeratorSignb: number = 0;
    denominatorSign = i8(numeratorSignb = i8(1));
    if (numerator < 0) {
        numeratorSignb = i8(-1);
    }
    if (denominator < 0) {
        denominatorSign = i8(-1);
    }
    return i16(((i16((idiv((u32((numerator < 0 ? -numerator : numerator))) << 16, (denominator < 0 ? -denominator : denominator))) >>> 1)) * denominatorSign) * numeratorSignb);
}

export function valueToAngle(value: number = 0): number {
    value = i16(value);
    let tableSpand: number = 0;
    let tableIndexn: number = 0;
    let magnitude: number = 0;
    let angle: number = 0;
    if (value === (0x8000)) {
        return i16(0xc000);
    }
    magnitude = i16(abs(value));
    tableIndexn = i16((magnitude >> 9) + 1);
    for (; tableIndexn >= 0; tableIndexn = i16(tableIndexn - 1)) {
        if (D.angleLut[tableIndexn] <= magnitude) {
            tableSpand = i16(D.angleLut[tableIndexn + 1] - D.angleLut[tableIndexn]);
            angle = i16((i16(idiv((magnitude - D.angleLut[tableIndexn]) * 0x100, tableSpand))) + (tableIndexn * 0x100));
            break;
        }
    }
    if (value < 0) {
        angle = i16(-angle);
    }
    return i16(angle);
}

export function complementAngle(value: number = 0): number {
    value = i16(value);
    return i16(0x4000 - valueToAngle(value));
}

export function isqrt(value: number = 0): number {
    value = i16(value);
    let guessb: number = 0;
    let quotient: number = 0;
    value = i16(abs(value));
    if (value < 4) {
        return i16(1);
    }
    guessb = i16(value >> 2);
    do {
        quotient = i16(idiv(value, guessb));
        guessb = i16((guessb + quotient) >> 1);
    } while (abs(guessb - quotient) > 1);
    return i16(guessb);
}
