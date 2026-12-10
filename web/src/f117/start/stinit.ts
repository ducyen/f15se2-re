/* Translated from stinit.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TextCtx } from './stdata.generated';
import { MK_FP } from '../../c/cstd';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { allocBuffer } from './stalloc';
import { exitProgram } from './stmisc';
import { fadeIn, fadeOut, loadPicture } from './stscreen';
import { initCursor, paletteWait, readFile } from './stui';
import { FP_OFF, FP_SEG, copyMem, dos_close, dos_open, drv_69b8, drv_69fe, drv_6a8a, drv_6ae4, drv_6b11, drv_6b2f, drv_6b34, drv_6b39, drv_6b3e, drv_6b7a, drv_6b7f, drv_6bb1, restoreTimer, setPalette, sub_816f, sub_8ca8, waitFrame } from './stext';
void D; void ADDR; void mem; void comm; void at;

export function initGraphics(): void {
    let i: number = 0;
    let unused2: number = 0;
    let ctxf: any = 0;
    let unused1: number = 0;
    D.terrainCands = MK_FP(D.worldBufSeg = allocBuffer(0x5dc0), 0);
    if ((peek_i16(D.biosArea4f4, 0)) === 0) {
        drv_6b11();
        drv_6ae4(comm.commData.field24);
        poke_i16(D.biosArea4f4, 0, 1);
    }
    drv_69fe(0);
    for (ctxf = D.fillRect, i = u16(0); i < 5; i = u16(i + 1), ctxf = ptrAdd(ctxf, +22)) {
        if ((D.pageSegs[i] = drv_69b8(i)) === 0) {
            exitProgram(1);
        }
        if (i !== 0) {
            drv_6b2f(D.pageSegs[i], i);
        }
        at(TextCtx, ctxf).f0 = i;
        at(TextCtx, ctxf).minY = at(TextCtx, ctxf).minX = 0;
        at(TextCtx, ctxf).maxY = 0xc7;
        at(TextCtx, ctxf).maxX = 0x13f;
    }
    if ((D.palettes = MK_FP(allocBuffer(0x1b00), 0)) === 0) {
        exitProgram(1);
    }
    readPicture(D.strPalettesPal, D.palettes);
}

export function loadIcons(): void {
    loadPicture(0xb, 2);
    if (drv_6b34() === 0) {
        exitProgram(1);
    }
    D.imgAirbase = drv_6b39(2, 0x138, 0xa1, 3, 5);
    D.imgCompass = drv_6b39(2, 0xe8, 0, 0x58, 0x65);
    D.pageSegs[5] = drv_6b39(2, 0x134, 0xb0, 0xc, 8);
    D.imgCursor = drv_6b39(2, 0x135, 0xb8, 0xb, 0x10);
    D.imgRadar = drv_6b39(2, 0x13b, 0xa1, 5, 5);
    D.imgBase = drv_6b39(2, 0x13d, 0x9c, 3, 5);
    D.imgSite = drv_6b39(2, 0x132, 0xa1, 3, 5);
    D.imgShip = drv_6b39(2, 0x135, 0xa1, 3, 5);
    D.imgTarget = drv_6b39(2, 0x13a, 0x9e, 3, 3);
    D.imgForces = drv_6b39(2, 0x132, 0xa6, 0xe, 0xa);
    if (drv_6b3e() === 0) {
        exitProgram(1);
    }
    initCursor(D.imgCursor);
}

export async function quitPrompt(): Promise<void> {
    let savedf = new Uint8Array(768);
    let key: number = 0;
    drv_6bb1(0);
    copyMem(D.palette, savedf, 0x300);
    (await fadeOut(1));
    loadPicture(0x1f, 0);
    readFile(D.strAdvPal, D.palette);
    (await fadeIn(1));
    while (drv_6b7a() !== 0) {
        await waitFrame(); // the original busy-waits for a key
    }
    if ((key = i16(drv_6b7f() & 0x5f)) === 89) {
        exitProgram(0);
    } else {
        (await fadeOut(1));
        drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
        copyMem(savedf, D.palette, 0x300);
        (await fadeIn(1));
    }
}

export function readPicture(name_: any = 0, buf: any = 0): number {
    let fd: number = 0;
    let r: number = 0;
    r = i16(sub_816f(fd = i16(dos_open(name_, 0)), -1, buf));
    dos_close(fd);
    return i16(r);
}

export async function fadePalette(pal: any = 0, from: number = 0, to: number = 0, speed: number = 0): Promise<void> {
    from = i16(from);
    to = i16(to);
    speed = i16(speed);
    let out = new Uint8Array(768);
    let level: number = 0;
    let i: number = 0;
    let step: number = 0;
    let v: number = 0;
    let count: number = 0;
    while (D.palQueueLen !== 0) {
        (await waitFrame());
    }
    if (D.timerHooked) {
        while (drv_6bb1(2) !== 0) {
        }
        restoreTimer();
    }
    count = i16(0);
    if (speed !== 0) {
        level = i32(from);
    } else {
        level = i32(to);
    }
    for (; ; ) {
        for (i = i16(0); i < 0x300; i = i16(i + 1)) {
            v = i32(i8(peek_u8(pal, i)));
            out[i] = u8(((v * level) * level) >> 16);
        }
        if (D.byte_b304 !== 0) {
            setPalette(out);
        } else {
            paletteWait(out);
        }
        if (level === to) {
            break;
        }
        if (count === 0) {
            count = i16((i8(D.byte_b304)) * speed);
            step = i16(idiv(to - from, (count !== 0 ? count : 0xff)));
        }
        if ((count = i16(count - 1)) > 0) {
            level = i32(level + step);
        } else {
            level = i32(to);
        }
    }
    sub_8ca8();
}

export function clampValue(v: number = 0, lo: number = 0, hi: number = 0): number {
    v = i16(v);
    lo = i16(lo);
    hi = i16(hi);
    if (v > hi) {
        return i16(hi);
    }
    if (v >= lo) {
        return i16(v);
    }
    if (v > (-0x4000)) {
        return i16(lo);
    }
    return i16(hi);
}
