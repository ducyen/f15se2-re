/* Translated from vgmissn.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './vgdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { sub_cb56, sub_cb62 } from './vgdraw';
import { sub_784a } from './vgmissl';
import { strcat, strcpy, strlen, sub_1088_00a3, sub_14a2_000e, sub_ea26 } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function initFlightState(): void {
    let n: number = 0;
    let dst: any = 0;
    let src: any = 0;
    sub_cb56();
    sub_784a();
    D.frameCounter = sub_cb62(0x1000) & 0x7ff8;
    D.word_9870 = (n = i16((D.byte_e2e0 + D.byte_e2f2) & 0xf)) << 8;
    D.missionTime = 0;
    dst = D.palWork;
    src = (D.nightMission ? D.palNight : D.palDay);
    n = i16(n << 1);
    while (((__t) => (n = i16(__t - 1), __t))(n)) {
        sub_ea26(dst, src, 0x100);
    }
    sub_14a2_000e(0, 0x100, dst);
    sub_1088_00a3();
}

export function initWeaponBays(): void {
    let i: number = 0;
    i = i16(D.word_c5c8 = D.word_3632 = 0);
    for (; i < 4; i = i16(i + 1)) {
        if (D.weaponBays[i].type < 16) {
            D.weaponBays[i].count = 9;
        } else {
            D.weaponBays[i].count = 1;
        }
    }
    D.gunRounds = 1000;
    D.counter3Source = 5000;
}

export function endFlight(result: number = 0): void {
    result = i16(result);
    if (result === 7) {
        D.flightOver = 1;
        return;
    }
    if ((D.word_c06e !== 0) && (result !== 0)) {
        return;
    }
    D.flightOver = 1;
    comm.commData.flightResult = result;
    if ((result === 0) && (D.word_c06e === 0)) {
        comm.commData.field26 = 3;
    }
    comm.commData.endX = D.ourX;
    comm.commData.endZ = D.ourZ;
    comm.commData.field34 = D.word_3632;
    comm.commData.field36 = D.word_c5c8;
    logEvent(8, 0);
}

export function logEvent(kind: number = 0, arg: number = 0): void {
    kind = i16(kind);
    arg = i16(arg);
    if (D.eventCount < 0xff) {
        D.flightEvents[D.eventCount].time = D.missionTime;
        D.flightEvents[D.eventCount].x = (u16(D.ourX)) >> 7;
        D.flightEvents[D.eventCount].z = (u16(D.ourZ)) >> 7;
        D.flightEvents[D.eventCount].kind = kind;
        D.flightEvents[D.eventCount].arg = arg;
        ++D.eventCount;
        D.flightEvents[D.eventCount].kind = 0;
    }
}

export function buildObjectName(idx: number = 0): void {
    idx = i16(idx);
    let p: any = 0;
    p = addrOf(D.worldObjects[idx], 'name');
    strcpy(D.messageBuf, D.objectNames[(peek_u8(p, 0)) & 0x7f]);
    if (strlen(D.objectNames[D.worldObjects[idx].kind])) {
        if (strlen(D.objectNames[(peek_u8(p, 0)) & 0x7f])) {
            strcat(D.messageBuf, D.strAt);
        }
        strcat(D.messageBuf, D.objectNames[D.worldObjects[idx].kind]);
    }
    if ((strlen(D.messageBuf)) > 25) {
        D.messageBuf[24] = 46;
        D.messageBuf[25] = 0;
    }
}
