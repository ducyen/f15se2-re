/**
 * Browser keyboard → PC keyboard: make/break scancodes for the INT 9 handler
 * (kbdInt9Handler, the flight stick on the arrow keys) and BIOS buffer words
 * (scancode << 8 | ascii) for _bios_keybrd, with the BIOS Shift/Ctrl/Alt rules.
 */
import { host } from './host';

/** code → [scancode, ascii, shifted ascii] */
const KEYS: Record<string, [number, number, number]> = {
    Escape: [0x01, 0x1b, 0x1b],
    Digit1: [0x02, 0x31, 0x21], Digit2: [0x03, 0x32, 0x40], Digit3: [0x04, 0x33, 0x23], Digit4: [0x05, 0x34, 0x24],
    Digit5: [0x06, 0x35, 0x25], Digit6: [0x07, 0x36, 0x5e], Digit7: [0x08, 0x37, 0x26], Digit8: [0x09, 0x38, 0x2a],
    Digit9: [0x0a, 0x39, 0x28], Digit0: [0x0b, 0x30, 0x29], Minus: [0x0c, 0x2d, 0x5f], Equal: [0x0d, 0x3d, 0x2b],
    Backspace: [0x0e, 0x08, 0x08], Tab: [0x0f, 0x09, 0x00],
    KeyQ: [0x10, 0x71, 0x51], KeyW: [0x11, 0x77, 0x57], KeyE: [0x12, 0x65, 0x45], KeyR: [0x13, 0x72, 0x52],
    KeyT: [0x14, 0x74, 0x54], KeyY: [0x15, 0x79, 0x59], KeyU: [0x16, 0x75, 0x55], KeyI: [0x17, 0x69, 0x49],
    KeyO: [0x18, 0x6f, 0x4f], KeyP: [0x19, 0x70, 0x50], BracketLeft: [0x1a, 0x5b, 0x7b], BracketRight: [0x1b, 0x5d, 0x7d],
    Enter: [0x1c, 0x0d, 0x0d], NumpadEnter: [0x1c, 0x0d, 0x0d],
    KeyA: [0x1e, 0x61, 0x41], KeyS: [0x1f, 0x73, 0x53], KeyD: [0x20, 0x64, 0x44], KeyF: [0x21, 0x66, 0x46],
    KeyG: [0x22, 0x67, 0x47], KeyH: [0x23, 0x68, 0x48], KeyJ: [0x24, 0x6a, 0x4a], KeyK: [0x25, 0x6b, 0x4b],
    KeyL: [0x26, 0x6c, 0x4c], Semicolon: [0x27, 0x3b, 0x3a], Quote: [0x28, 0x27, 0x22], Backquote: [0x29, 0x60, 0x7e],
    Backslash: [0x2b, 0x5c, 0x7c],
    KeyZ: [0x2c, 0x7a, 0x5a], KeyX: [0x2d, 0x78, 0x58], KeyC: [0x2e, 0x63, 0x43], KeyV: [0x2f, 0x76, 0x56],
    KeyB: [0x30, 0x62, 0x42], KeyN: [0x31, 0x6e, 0x4e], KeyM: [0x32, 0x6d, 0x4d], Comma: [0x33, 0x2c, 0x3c],
    Period: [0x34, 0x2e, 0x3e], Slash: [0x35, 0x2f, 0x3f], NumpadMultiply: [0x37, 0x2a, 0x2a], Space: [0x39, 0x20, 0x20],
    F1: [0x3b, 0, 0], F2: [0x3c, 0, 0], F3: [0x3d, 0, 0], F4: [0x3e, 0, 0], F5: [0x3f, 0, 0],
    F6: [0x40, 0, 0], F7: [0x41, 0, 0], F8: [0x42, 0, 0], F9: [0x43, 0, 0], F10: [0x44, 0, 0],
    Home: [0x47, 0, 0], Numpad7: [0x47, 0, 0x37], ArrowUp: [0x48, 0, 0], Numpad8: [0x48, 0, 0x38],
    PageUp: [0x49, 0, 0], Numpad9: [0x49, 0, 0x39], NumpadSubtract: [0x4a, 0x2d, 0x2d],
    ArrowLeft: [0x4b, 0, 0], Numpad4: [0x4b, 0, 0x34], Numpad5: [0x4c, 0, 0x35], ArrowRight: [0x4d, 0, 0], Numpad6: [0x4d, 0, 0x36],
    NumpadAdd: [0x4e, 0x2b, 0x2b], End: [0x4f, 0, 0], Numpad1: [0x4f, 0, 0x31], ArrowDown: [0x50, 0, 0], Numpad2: [0x50, 0, 0x32],
    PageDown: [0x51, 0, 0], Numpad3: [0x51, 0, 0x33], Insert: [0x52, 0, 0], Numpad0: [0x52, 0, 0x30],
    Delete: [0x53, 0, 0], NumpadDecimal: [0x53, 0, 0x2e]
};

/** BIOS word for a key press, or -1 when the BIOS would not buffer one. */
export function biosKeyWord(e: { code: string; shiftKey: boolean; ctrlKey: boolean; altKey: boolean }): number {
    const k = KEYS[e.code];
    if (!k) return -1;
    const [sc, lo, hi] = k;
    if (sc >= 0x3b && sc <= 0x44) {
        // function keys: Shift 0x54.., Ctrl 0x5e.., Alt 0x68..
        const n = sc - 0x3b;
        if (e.altKey) return (0x68 + n) << 8;
        if (e.ctrlKey) return (0x5e + n) << 8;
        if (e.shiftKey) return (0x54 + n) << 8;
        return sc << 8;
    }
    if (e.altKey) {
        if (sc >= 0x02 && sc <= 0x0d) return (sc + 0x76) << 8; // Alt-1..Alt-=: 0x78..0x83
        return lo ? sc << 8 : -1;
    }
    if (e.ctrlKey) {
        if (lo >= 0x61 && lo <= 0x7a) return (sc << 8) | (lo - 0x60);
        return -1;
    }
    return (sc << 8) | (e.shiftKey ? hi : lo);
}

export function scancodeOf(code: string): number {
    return KEYS[code]?.[0] ?? 0;
}

/** Keys the browser must not act on while the game has focus. */
export function shouldPrevent(e: KeyboardEvent): boolean {
    if (e.code === 'F11' || e.code === 'F12') return false;
    if (e.ctrlKey && (e.code === 'KeyR' || e.code === 'KeyC' || e.code === 'KeyV')) return false;
    return KEYS[e.code] !== undefined || e.altKey;
}

/** Feed browser events into the BIOS buffer and the INT 9 handler. */
export class Keyboard {
    constructor(private readonly onScan: (scan: number) => void) {}

    readonly down = (e: KeyboardEvent) => {
        if (shouldPrevent(e)) e.preventDefault();
        const sc = scancodeOf(e.code);
        if (sc) this.onScan(sc);
        const w = biosKeyWord(e);
        if (w >= 0 && host.keyQueue.length < 16) host.keyQueue.push(w);
    };

    readonly up = (e: KeyboardEvent) => {
        if (shouldPrevent(e)) e.preventDefault();
        const sc = scancodeOf(e.code);
        if (sc) this.onScan(sc | 0x80);
    };

    attach(target: Window) {
        target.addEventListener('keydown', this.down);
        target.addEventListener('keyup', this.up);
    }
    detach(target: Window) {
        target.removeEventListener('keydown', this.down);
        target.removeEventListener('keyup', this.up);
    }
}
