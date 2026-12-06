/* Translated from enworld.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './endata.generated';
import { comm } from '../egame/comm';
import { ptrBytes, i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
void D; void ADDR; void mem; void comm; void at;

export function readWorldData(): void {
    loadWorldData(ADDR.worldWaypointCount, 2);
    loadWorldData(ADDR.worldObjectCount, 2);
    loadWorldData(D.worldRouteTable, 2);
    loadWorldData(ADDR.worldRouteCount, 2);
    loadWorldData(D.worldObjects, D.worldObjectCount << 4);
    loadWorldData(D.worldSamCount, 2);
    loadWorldData(D.worldSamTable, 36 * peek_i16(D.worldSamCount, 0));
    loadWorldData(D.unitTypeTable, 100);
    loadWorldData(D.worldUnitFlags, 100);
    loadWorldData(D.worldStringBuf, 750);
    loadWorldData(D.gridFlags, 0x100);
    loadWorldData(ADDR.worldGridSize, 2);
    loadWorldData(D.worldMiscHeader, 2);
    loadWorldData(D.weaponDataBlock, 16);
    loadWorldData(D.targetBlock, 36);
    loadWorldData(D.flightDataBuf, 0x600);
}

export function loadWorldData(destOffset: any = 0, size: number = 0): void {
    size = i16(size);
    if (D.worldDataReady !== 0) {
        readFromWorldBuf(destOffset, size, 1, D.worldBufHandle);
    } else {
        writeToWorldBuf(destOffset, size, 1, D.worldBufHandle);
    }
}

/** movedata from the COMM world buffer (commData + worldBufOffset) to a near pointer. */
export function readFromWorldBuf(dest: any = 0, size: number = 0, count: number = 0, _bufHandle: any = 0): void {
    const n = i16(size * count);
    const [b, o] = ptrBytes(dest);
    b.set(new Uint8Array(comm.mem.buf, D.worldBufOffset & 0xffff, n), o);
    D.worldBufOffset = D.worldBufOffset + n;
}

export function writeToWorldBuf(dest: any = 0, size: number = 0, count: number = 0, _bufHandle: any = 0): void {
    const n = i16(size * count);
    const [b, o] = ptrBytes(dest);
    new Uint8Array(comm.mem.buf, D.worldBufOffset & 0xffff, n).set(b.subarray(o, o + n));
    D.worldBufOffset = D.worldBufOffset + n;
}
