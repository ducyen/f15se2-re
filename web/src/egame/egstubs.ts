/* Translated from egstubs.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at } from './egdata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../c/cstd';
void D; void ADDR; void mem; void comm; void at;

export let timerCounter: number = 0;
export let timerCounter2: number = 0;
export let timerCounter3: number = 0;
export let timerCounter4: number = 0;
export let timerHandlerInstalled: number = 0;
export let lineX1: number = 0;
export let lineX2: number = 0;
export let lineY1: number = 0;
export let lineY2: number = 0;
export let picDecodedRowBuf = Object.assign(new Uint8Array(320), [0]);

export function loadF15DgtlBin(): number {
    return i16(0);
}

export function initJoystickCalibration(): number {
    return i16(0);
}

export function seedJoystickBaseline(): void {
}

export function readCalibratedJoystick(): number {
    D.joyAxes[0] = 0x80;
    D.joyAxes[1] = 0x80;
    return i16(0);
}

export function readJoystickHardware(): void {
}

export function computeJoystickAxis(): void {
}

export function restoreJoystickData(ptr: any = 0): number {
    return i16(0);
}

export function drawCenteredLabelBox(panel: number = 0, text: any = 0): number {
    panel = i16(panel);
    return i16(0);
}

export function audio_playSound(a: number = 0): number {
    a = i16(a);
    return i16(0);
}

export function audio_engineDroneOn(): number {
    return i16(0);
}

export function audio_engineDroneOff(): number {
    return i16(0);
}

export function audio_playSample(a: number = 0): number {
    a = i16(a);
    return i16(0);
}

export function audio_setEnginePitch(knots: number = 0, thrust: number = 0): number {
    knots = i16(knots);
    thrust = i16(thrust);
    return i16(0);
}
