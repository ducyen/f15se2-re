/**
 * Gamepad support (standard mapping).
 *
 * In flight the left stick moves the same virtual joystick as the arrow keys
 * (eginput.c's INT 9 handler: g_joyRawY from left/right, g_joyRawX from
 * up/down, 0x80 centred, 0x00..0xff full deflection), and the buttons type the
 * BIOS key words of the matching keys. In the START/END menus the stick and
 * d-pad type arrow keys and A is Enter.
 */
import { D } from '../egame/egdata.generated';
import { host } from '../egame/host';

const KEY = {
    enter: 0x1c0d, backspace: 0x0e08, space: 0x3920, esc: 0x011b, altP: 0x1900,
    plus: 0x0d3d, minus: 0x0c2d, up: 0x4800, down: 0x5000, left: 0x4b00, right: 0x4d00,
    chaff: 0x2e63, flare: 0x2166, autopilot: 0x1970
};
/** Standard mapping button index -> key, typed once per press. */
const FLIGHT_BUTTONS: Record<number, number> = {
    0: KEY.enter, // A: missile
    2: KEY.chaff, // X: chaff
    3: KEY.flare, // Y: flare
    4: KEY.minus, // LB: throttle down
    5: KEY.plus, // RB: throttle up
    8: KEY.space, // Back: cockpit / forward view
    9: KEY.altP, // Start: pause
    10: KEY.autopilot // left stick press: autopilot
};
const MENU_BUTTONS: Record<number, number> = { 0: KEY.enter, 1: KEY.esc, 12: KEY.up, 13: KEY.down, 14: KEY.left, 15: KEY.right };
const DEAD = 0.2;

export class GamepadInput {
    private prev = new Map<number, boolean[]>();
    private stickActive = false;
    private menuDir = 0;
    private menuRepeat = 0;

    private pads(): Gamepad[] {
        return navigator.getGamepads ? navigator.getGamepads().filter((p): p is Gamepad => !!p && p.connected) : [];
    }

    /** Buttons pressed since the last poll. */
    private pressed(p: Gamepad): number[] {
        const was = this.prev.get(p.index) ?? [];
        const now = p.buttons.map(b => b.pressed);
        this.prev.set(p.index, now);
        return now.flatMap((d, i) => (d && !was[i] ? [i] : []));
    }

    private type(word: number) {
        if (host.keyQueue.length < 16) host.keyQueue.push(word);
    }

    /** Once per simulation frame while EGAME runs. */
    pollFlight() {
        for (const p of this.pads()) {
            for (const b of this.pressed(p)) if (FLIGHT_BUTTONS[b] !== undefined) this.type(FLIGHT_BUTTONS[b]);
            // B (gun) repeats while held, like a held Backspace
            if (p.buttons[1]?.pressed) this.type(KEY.backspace);
            const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
            if (Math.abs(x) > DEAD || Math.abs(y) > DEAD) {
                this.stickActive = true;
                D.g_joyRawY = Math.round(0x80 + x * 0x7f) & 0xff;
                D.g_joyRawX = Math.round(0x80 + y * 0x7f) & 0xff;
            } else if (this.stickActive) {
                this.stickActive = false;
                D.g_joyRawX = D.g_joyRawY = 0x80;
            }
        }
    }

    /** Every display frame while START or END runs. */
    pollMenu() {
        for (const p of this.pads()) {
            for (const b of this.pressed(p)) if (MENU_BUTTONS[b] !== undefined) this.type(MENU_BUTTONS[b]);
            const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
            const dir = y < -0.5 ? KEY.up : y > 0.5 ? KEY.down : x < -0.5 ? KEY.left : x > 0.5 ? KEY.right : 0;
            if (dir !== this.menuDir || (dir && ++this.menuRepeat > 15)) {
                if (dir) this.type(dir);
                this.menuRepeat = 0;
            }
            this.menuDir = dir;
        }
    }
}

export const gamepad = new GamepadInput();
