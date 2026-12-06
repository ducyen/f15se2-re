/* Translated from eg3dcam.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
import { buildRotationMatrixFar } from './egext';
void D; void ADDR; void mem; void comm; void at;

export function setViewRotation(rotX: number = 0, rotY: number = 0, rotZ: number = 0): void {
    rotX = i16(rotX);
    rotY = i16(rotY);
    rotZ = i16(rotZ);
    buildRotationMatrixFar(D.g_viewRotMatrix, -rotX, -rotY, -rotZ);
}

export function setViewPosition(viewX: number = 0, viewY: number = 0, viewZ: number = 0): void {
    viewX = i16(viewX);
    viewY = i16(viewY);
    viewZ = i16(viewZ);
    D.g_viewPosX = viewX;
    D.g_viewPosY = viewY;
    D.g_viewPosZ = viewZ;
}
