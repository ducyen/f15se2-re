/**
 * END's near function pointers (the debriefing menu's hover routine, showPicture's
 * draw routines): `callNear` runs the C routine at such a code address (CODE, from
 * end.sym), or a TS function passed directly.
 */
import * as enaward from './enaward';
import * as enbrief from './enbrief';
import * as enmain from './enmain';
import * as enui from './enui';
import { CODE } from './endata.generated';

let byAddr: Map<number, () => unknown> | null = null;
const reported = new Set<number>();

export async function callNear(f: number | (() => unknown)): Promise<void> {
    if (typeof f === 'function') { await f(); return; }
    if (!byAddr) {
        const mods: Record<string, unknown>[] = [enaward, enbrief, enmain, enui];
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
        console.warn(`end: no routine at code address 0x${f.toString(16)}`);
    }
}
