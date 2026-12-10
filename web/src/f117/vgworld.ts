/* Translated from vgworld.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, TileObject } from './vgdata.generated';
import { comm, COMM_WORLD_OFFSET } from './comm';
import { COMM_SEG } from './farmem';
import { MK_FP, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { addTileEntry, findNearestTileObject } from './vgload';
import { FP_OFF, FP_SEG, movedata, strcpy, strlen } from './vgext';
void D; void ADDR; void mem; void comm; void at;

export function buildObjectShortName(idx: number = 0): void {
    idx = i16(idx);
    D.messageBuf[0] = 0;
    if (strlen(D.objectNames[D.worldObjects[idx].kind])) {
        strcpy(D.messageBuf, D.objectNames[D.worldObjects[idx].kind]);
    } else {
        strcpy(D.messageBuf, D.objectNames[D.worldObjects[idx].name & 0x7f]);
    }
    if ((strlen(D.messageBuf)) > 18) {
        D.messageBuf[18] = 46;
        D.messageBuf[19] = 0;
    }
}

export function loadWorldState(): void {
    let ie: number = 0;
    let n: number = 0;
    startTransfer();
    D.loadingWorld = 1;
    transferWorldState();
    D.objectNames[0] = ptrAdd(D.objectNameText, 0);
    n = i16(1);
    for (ie = i16(0); ie < 750; ie = i16(ie + 1)) {
        if ((D.objectNameText[ie] === 0) && (n < 0x80)) {
            D.objectNames[n] = ptrAdd(ptrAdd(D.objectNameText, ie), 1);
            n = i16(n + 1);
        }
    }
    D.startX = ((u16(D.worldObjects[D.baseObject].x)) << 5) + 2;
    D.startZ = (0x8000 - (u16(D.worldObjects[D.baseObject].z))) << 5;
}

export function nameTargetObjects(): void {
    let i: number = 0;
    let n: number = 0;
    n = i16(D.shapeCount);
    for (i = i16(0); i < 2; i = i16(i + 1)) {
        if (D.missionTargets[i].photo & 0xff) {
            D.foundObject = findNearestTileObject((u16(D.worldObjects[D.missionTargets[i].obj].x)) << 5, (0x8000 - (u16(D.worldObjects[D.missionTargets[i].obj].z))) << 5);
            if (D.foundObject) {
                D.shapeTargetCategory[n] = D.shapeTargetCategory[at(TileObject, D.foundObject).id & 0x7f];
                strcpy(D.objectNames[n], D.objectNames[at(TileObject, D.foundObject).id & 0x7f]);
                D.objectNames[n + 1] = ptrAdd(ptrAdd(D.objectNames[n], strlen(D.objectNames[n])), 1);
                addTileEntry(D.foundObject, n + 0x100);
            }
            D.worldObjects[D.missionTargets[i].obj].name = n + 0x100;
            n = i16(n + 1);
        }
    }
    D.word_3d76 = 0;
}

export function saveWorldState(): void {
    startTransfer();
    D.loadingWorld = 0;
    transferWorldState();
    transferBlock(D.flightEvents, 0x600);
}

export function transferWorldState(): void {
    transferBlock(ADDR.destroyedShape1, 1);
    transferBlock(ADDR.destroyedShape2, 1);
    transferBlock(ADDR.worldObjectCount, 2);
    transferBlock(ADDR.word_98fc, 2);
    transferBlock(ADDR.word_e540, 2);
    transferBlock(D.worldObjects, D.worldObjectCount << 4);
    transferBlock(ADDR.aircraftCount, 2);
    transferBlock(D.aircraft, D.aircraftCount * 0x24);
    transferBlock(D.shapeTargetCategory, 0x80);
    transferBlock(D.worldBlockC0BA, 0x80);
    transferBlock(D.objectNameText, 750);
    transferBlock(D.radarCover, 0x100);
    transferBlock(ADDR.word_de88, 2);
    transferBlock(ADDR.word_3d6e, 2);
    transferBlock(D.worldBlock2E6C, 0x10);
    transferBlock(D.missionTargets, 0x24);
}

export function transferBlock(p: any = 0, n: number = 0): void {
    n = i16(n);
    let fp: any = 0;
    fp = p;
    if (D.loadingWorld) {
        movedata(FP_SEG(D.transferCursor), FP_OFF(D.transferCursor), FP_SEG(fp), FP_OFF(fp), n);
    } else {
        movedata(FP_SEG(fp), FP_OFF(fp), FP_SEG(D.transferCursor), FP_OFF(D.transferCursor), n);
    }
    D.transferCursor = ptrAdd(D.transferCursor, n);
}

export function startTransfer(): number {
    D.transferCursor = MK_FP(COMM_SEG, COMM_WORLD_OFFSET); // (char far *)commData + 0x7a
    return i16(0);
}
