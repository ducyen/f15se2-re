/**
 * eginput.c: the INT 9 keyboard handler that turns the arrow/keypad keys into a
 * virtual joystick (g_joyRawX = pitch, g_joyRawY = roll). The browser host feeds
 * raw scancodes (make = code, break = code | 0x80) into kbdInt9Handler.
 */
import { D } from './egdata.generated';
import { getTimeOfDay } from './egext';

/** Indexed by (scancode & 0x7f) - 0x29: 1 left, 2 right, 4 up, 8 down. */
const kbdDirKeyTable = [
    1, 0, 4,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0,
    5, 1, 9, 2, 4, 0x80, 8, 8, 6, 2, 0x0a];

let kbdActiveScan = 0;
let kbdLastTick = 0;
let kbdLastDirKey = 0;
let installed = false;

/** One scancode from the keyboard controller. */
export function kbdInt9Handler(scan: number) {
    if (!installed) return;
    const key = scan & 0x7f;
    if (key > 0x51 || key < 0x29) return;
    const mask = kbdDirKeyTable[key - 0x29];
    if (mask === 0) return;
    if (scan & 0x80) {
        // release: only the held direction recentres the stick
        if (kbdActiveScan !== mask) return;
        kbdActiveScan = 0;
        D.g_joyRawX = 0x80;
        D.g_joyRawY = 0x80;
        return;
    }
    if (kbdActiveScan !== 0) return;
    kbdActiveScan = mask;
    const now = getTimeOfDay() & 0xffff;
    // same key tapped again quickly -> full deflection
    let bh = kbdLastDirKey === mask && ((now - kbdLastTick) & 0xffff) < 5 ? 0x7f : 0x5a;
    kbdLastDirKey = mask;
    const bl = (0x80 - bh) & 0xff;
    bh = (bh + 0x80) & 0xff;
    if (mask & 1) D.g_joyRawY = bl;
    if (mask & 2) D.g_joyRawY = bh;
    if (mask & 4) D.g_joyRawX = bl;
    if (mask & 8) D.g_joyRawX = bh;
    kbdLastTick = now;
}

export function setInt9Handler(): number {
    kbdActiveScan = 0;
    kbdLastTick = 0;
    kbdLastDirKey = 0;
    D.g_joyRawX = 0x80;
    D.g_joyRawY = 0x80;
    installed = true;
    return 0;
}
export function restoreInt9Handler(): number {
    installed = false;
    return 0;
}
