/**
 * Keyboard and gamepad input.
 *
 * The stick emulation follows the original INT 9 handler (eginput.c): pressing a
 * direction key deflects the virtual stick to 0x5A, tapping the same key again
 * within 5 BIOS ticks (~0.27 s) gives full deflection (0x7F), and releasing
 * recentres it. Arrow keys / numeric keypad as in the original, plus WASD
 * (retroflightsim's layout). A gamepad's left stick drives the axes directly.
 */
import type { StickInput } from '../sim/flight';

export type Command =
    | 'throttleUp' | 'throttleDown' | 'fullThrottle' | 'idle' | 'afterburner'
    | 'brakes' | 'gear' | 'pause' | 'quit' | 'detail' | 'resolution'
    | 'viewCockpit' | 'viewForward' | 'viewLeft' | 'viewRight' | 'viewRear'
    | 'viewFollow' | 'viewDynamic' | 'viewSide' | 'camCloser' | 'camFarther' | 'night';

const DIRS: Record<string, number> = {
    ArrowUp: 1, Numpad8: 1, KeyW: 1,
    ArrowDown: 2, Numpad2: 2, KeyS: 2,
    ArrowLeft: 4, Numpad4: 4, KeyA: 4,
    ArrowRight: 8, Numpad6: 8, KeyD: 8,
    Numpad7: 5, Numpad9: 9, Numpad1: 6, Numpad3: 10,
    Home: 5, PageUp: 9, End: 6, PageDown: 10
};

const TAP_WINDOW_MS = (5 * 1000) / 18.2;

export class Input {
    rawRoll = 0x80;
    rawPitch = 0x80;
    private held = new Map<string, number>(); // code -> deflection
    private lastTap = new Map<number, number>();
    private queue: Command[] = [];
    private gamepadActive = false;

    constructor(target: Window) {
        target.addEventListener('keydown', e => this.onKey(e, true));
        target.addEventListener('keyup', e => this.onKey(e, false));
        target.addEventListener('blur', () => {
            this.held.clear();
            this.recompute();
        });
    }

    private onKey(e: KeyboardEvent, down: boolean) {
        const dir = DIRS[e.code];
        if (dir !== undefined && !e.altKey && !e.ctrlKey && !(e.shiftKey && e.code === 'KeyA')) {
            e.preventDefault();
            if (down && !e.repeat) {
                const now = performance.now();
                const last = this.lastTap.get(dir) ?? -1e9;
                this.held.set(e.code, now - last < TAP_WINDOW_MS ? 0x7f : 0x5a);
                this.lastTap.set(dir, now);
            } else if (!down) {
                this.held.delete(e.code);
            }
            this.recompute();
            return;
        }
        if (!down || e.repeat && !['Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract'].includes(e.code)) return;
        const cmd = this.command(e);
        if (cmd) {
            e.preventDefault();
            this.queue.push(cmd);
        }
    }

    private command(e: KeyboardEvent): Command | null {
        if (e.altKey && e.code === 'KeyQ') return 'quit';
        if (e.altKey && e.code === 'KeyP') return 'pause';
        if (e.altKey && e.code === 'KeyD') return 'detail';
        if (e.altKey && e.code === 'KeyR') return 'resolution';
        if (e.altKey && e.code === 'KeyN') return 'night';
        switch (e.code) {
            case 'Minus':
            case 'NumpadSubtract':
                return e.shiftKey ? 'idle' : 'throttleDown';
            case 'Equal':
            case 'NumpadAdd':
                return e.shiftKey ? 'fullThrottle' : 'throttleUp';
            case 'Digit0':
                return 'idle';
            case 'Digit9':
                return 'fullThrottle';
            case 'KeyA':
                return e.shiftKey ? 'afterburner' : null;
            case 'Tab':
                return 'afterburner';
            case 'KeyB':
                return 'brakes';
            case 'KeyL':
            case 'KeyG':
                return 'gear';
            case 'KeyP':
                return 'pause';
            case 'Space':
                return 'viewCockpit';
            case 'F1':
                return 'viewForward';
            case 'F2':
                return 'viewLeft';
            case 'F3':
                return 'viewRight';
            case 'F4':
                return 'viewRear';
            case 'F5':
                return 'viewFollow';
            case 'F6':
                return 'viewDynamic';
            case 'F7':
                return 'viewSide';
            case 'BracketLeft':
                return 'camCloser';
            case 'BracketRight':
                return 'camFarther';
        }
        return null;
    }

    private recompute() {
        let roll = 0x80, pitch = 0x80;
        for (const [code, defl] of this.held) {
            const m = DIRS[code];
            if (m & 1) pitch = 0x80 - defl;
            if (m & 2) pitch = 0x80 + defl;
            if (m & 4) roll = 0x80 - defl;
            if (m & 8) roll = 0x80 + defl;
        }
        this.rawRoll = roll;
        this.rawPitch = pitch;
    }

    /** Poll the first gamepad; its left stick overrides the keyboard while deflected. */
    pollGamepad() {
        const pads = navigator.getGamepads?.() ?? [];
        const pad = pads.find(p => p && p.connected);
        if (!pad) return;
        const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
        const active = Math.abs(ax) > 0.08 || Math.abs(ay) > 0.08;
        if (active || this.gamepadActive) {
            this.rawRoll = Math.round(0x80 + Math.max(-1, Math.min(1, ax)) * 0x7f);
            this.rawPitch = Math.round(0x80 + Math.max(-1, Math.min(1, ay)) * 0x7f);
            this.gamepadActive = active;
            if (!active) this.recompute();
        }
    }

    stick(): StickInput {
        return { rawRoll: this.rawRoll, rawPitch: this.rawPitch };
    }

    commands(): Command[] {
        const q = this.queue;
        this.queue = [];
        return q;
    }
}
