/**
 * START's near function pointers: the menus' draw routines are code addresses
 * in the data; `callNear` runs the C routine at such an address (CODE, from
 * start.sym), or a TS function passed directly.
 */
import * as stalloc from './stalloc';
import * as stbrief from './stbrief';
import * as stco from './stco';
import * as stgen from './stgen';
import * as stinit from './stinit';
import * as stinput from './stinput';
import * as stload from './stload';
import * as stmain from './stmain';
import * as stmisc from './stmisc';
import * as stpilot from './stpilot';
import * as strgen from './strgen';
import * as stroster from './stroster';
import * as stscreen from './stscreen';
import * as stterr from './stterr';
import * as stui from './stui';
import { CODE } from './stdata.generated';

let byAddr: Map<number, () => unknown> | null = null;
const reported = new Set<number>();

export async function callNear(f: number | (() => unknown)): Promise<void> {
    if (typeof f === 'function') { await f(); return; }
    if (!byAddr) {
        const mods: Record<string, unknown>[] = [stalloc, stbrief, stco, stgen, stinit, stinput, stload, stmain, stmisc, stpilot, strgen, stroster, stscreen, stterr, stui];
        byAddr = new Map();
        for (const [name, a] of Object.entries(CODE)) {
            const fn = mods.map(m => m[name]).find(x => typeof x === 'function') as (() => unknown) | undefined;
            if (fn) byAddr.set(a, fn);
        }
    }
    const fn = byAddr.get(f & 0xffff);
    if (fn) await fn();
    else if (!reported.has(f)) {
        reported.add(f);
        console.warn(`start: no routine at code address 0x${f.toString(16)}`);
    }
}
