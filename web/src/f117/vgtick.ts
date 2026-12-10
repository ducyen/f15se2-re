/* Translated from vgtick.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { clampRange, playSound, sub_caee, sub_cb07, sub_cb72 } from './vgdraw';
import { setIndicator } from './vgmfd';
void D; void ADDR; void mem; void comm; void at;

export function updateDecoys(): void {
    let i: number = 0;
    for (i = i16(0); i < 4; i = i16(i + 1)) {
        if (D.decoys[i].timer !== 0) {
            --D.decoys[i].timer;
            if (D.decoys[i].type === 3) {
                setIndicator(7, (D.decoys[i].timer ? 0x29 : 0));
            }
            break;
        }
    }
}

export function updateGunRounds(): void {
    let slotm: number = 0;
    let len: number = 0;
    let i: number = 0;
    let unused2: number = 0;
    let unused1: number = 0;
    if (D.gunRoundSlots === 0) {
        return;
    }
    for (i = i16(0); i < (D.gunRoundSlots + 4); i = i16(i + 1)) {
        if (D.gunRoundTable[i].x !== 0) {
            D.gunRoundTable[i].x = D.gunRoundTable[i].x + D.gunRoundTable[i].dx;
            D.gunRoundTable[i].z = D.gunRoundTable[i].z + D.gunRoundTable[i].dz;
            D.gunRoundTable[i].y = D.gunRoundTable[i].y + D.gunRoundTable[i].dy;
        }
    }
    if (!(D.frameCounter & 1)) {
        return;
    }
    if (comm.gameData.field42) {
        return;
    }
    slotm = i16((D.frameCounter >> 1) % D.gunRoundSlots);
    if ((sub_cb72(0) && (D.gunRounds > 0)) && (D.word_c06e === 0)) {
        D.gunRounds = clampRange(D.gunRounds + (idiv(-40, D.word_3660)), 0, 1000);
        playSound(6, 2);
        len = i16(idiv(0x70, D.word_3660));
        D.gunRoundTable[slotm].dy = sub_caee(D.ourPitch, len) << 5;
        len = i16(sub_cb07(D.ourPitch, len));
        D.gunRoundTable[slotm].dx = sub_caee(D.ourHead, len);
        D.gunRoundTable[slotm].dz = -sub_cb07(D.ourHead, len);
        D.gunRoundTable[slotm].x = D.gunRoundTable[slotm].dx + D.ourX;
        D.gunRoundTable[slotm].z = D.gunRoundTable[slotm].dz + D.ourZ;
        D.gunRoundTable[slotm].y = (D.gunRoundTable[slotm].dy + D.ourAlt) - 2;
        D.gunFiring = 1;
        return;
    }
    D.gunRoundTable[slotm].x = 0;
    D.gunFiring = 0;
}

export function updateParticles(): void {
    let slotg: number = 0;
    let i: number = 0;
    if (D.particleSource === (-1)) {
        return;
    }
    for (i = i16(0); i < 16; i = i16(i + 1)) {
        D.particles[i].c = D.particles[i].c + 4;
        D.particles[i].b = D.particles[i].b + (D.particles[i].c >> 9);
    }
    if (D.frameCounter & 7) {
        return;
    }
    slotg = i16((D.frameCounter & 0x78) >> 3);
    D.particles[slotg].a = D.worldObjects[D.particleSource].x;
    D.particles[slotg].b = D.worldObjects[D.particleSource].z;
    D.particles[slotg].c = 0x40;
    D.lastParticle = slotg;
    D.particles[slotg].d = i = i16(0);
    for (; i < 16; i = i16(i + 1)) {
        if ((i !== slotg) && (D.particles[i].a !== 0)) {
            ++D.particles[i].d;
        }
    }
}

export function updateFallingObject(): void {
    if (D.word_c602 > 0) {
        if (D.word_b756 > (-16)) {
            D.word_b756 = D.word_b756 - 12;
        }
        D.word_c602 = D.word_c602 + D.word_b756;
    }
}
