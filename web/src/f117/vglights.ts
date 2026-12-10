/* Translated from vglights.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { drawPanelButton, sub_c9d6 } from './vgdraw';
import { sub_14a2_000e, sub_ea26 } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function animatePalette(): void {
    let count: number = 0;
    let unused1c: number = 0;
    let first: number = 0;
    let dst: any = 0;
    let phase: number = 0;
    let src: any = 0;
    let unused2: number = 0;
    phase = i16(D.missionTime & 0x3f);
    if ((phase & 0xf) || D.word_43ae) {
        return;
    }
    count = i16(0);
    switch (phase) {
    case 0:
        if (D.missionTime & 0x40) {
            first = i16(0x10);
            count = i16(0x40);
        }
        break;
    case 0x10:
        first = i16(0x60);
        count = i16(0x40);
        break;
    case 0x20:
        first = i16(0xa0);
        count = i16(0x30);
        break;
    case 0x30:
        first = i16(0xd0);
        count = i16(0x30);
        break;
    }
    if (count) {
        dst = D.palWork;
        src = D.palDay;
        sub_ea26(ptrAdd(dst, first * 3), (D.nightMission ? ptrAdd(D.palNight, first * 3) : ptrAdd(src, first * 3)), count);
        if ((phase === 0x10) && D.cockpitView) {
            count = i16(0x38);
        }
        sub_14a2_000e(first, count, ptrAdd(dst, first * 3));
    }
}

export function updateGlideSlope(): void {
    let distb: number = 0;
    let alte: number = 0;
    let unused1: number = 0;
    let anglej: number = 0;
    let pitchDiff: number = 0;
    if (!(D.statusFlags & 1)) {
        pitchDiff = i16(D.ourPitch - D.word_98c6);
        distb = i16(D.worldObjects[D.approachObject].z - D.ourZ);
        if (distb < 0) {
            distb = i16(-distb);
        }
        if (D.worldObjects[D.approachObject].flags2 & 2) {
            distb = i16(distb - 0x18);
        } else {
            distb = i16(distb - 0x38);
        }
        alte = i16(D.ourAlt);
        if (D.worldObjects[D.approachObject].flags2 & 2) {
            alte = i16(alte - 0x80);
        }
        anglej = i16(sub_c9d6(-(alte >> 5), distb) - pitchDiff);
        D.glideSlope = 2;
        if (alte === 0) {
            return;
        }
        if (anglej < 0) {
            anglej = i16(-anglej);
            if (anglej > 0x5b0) {
                D.glideSlope = 1;
            }
            return;
        }
        if (anglej > 0x5b0) {
            D.glideSlope = 3;
        }
        return;
    }
    D.glideSlope = 0;
}

export function updateCountermeasureLights(): void {
    if (D.chaffTimer) {
        --D.chaffTimer;
        setPanelLight(14, 1);
    } else {
        setPanelLight(14, 0);
    }
    if (D.flareTimer) {
        --D.flareTimer;
        setPanelLight(15, 1);
    } else {
        setPanelLight(15, 0);
    }
    if (D.warningTimer) {
        --D.warningTimer;
        setPanelLight(24, 1);
    } else {
        setPanelLight(24, 0);
    }
}

export function setPanelLight(idx: number = 0, on: number = 0): void {
    idx = i16(idx);
    on = i16(on);
    if (D.cockpitView && (D.panelButtons[idx].active !== on)) {
        drawPanelButton(D.mfdPage1, idx, on);
    }
}
