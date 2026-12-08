/**
 * Trace a sound driver overlay: call its slots and log port I/O and interrupts.
 * Usage: npx tsx tools/sndtrace.ts <DRIVER.EXE> [script]
 *   script: comma-separated calls, e.g. "setup,intro,tick*100,sound:4,tick*50"
 */
import { readFileSync } from 'node:fs';
import { Cpu8086, R, S } from '../src/sound/cpu8086';
import { loadOverlay } from '../src/sound/overlay';

const SLOTS: Record<string, number> = {
    setup: 0, shutdown: 1, sound: 2, intro: 3, droneOn: 4, droneOff: 5, pitch: 6, tick: 7, noise: 8, sample: 9,
};
const [file, script = 'setup,intro,tick*200'] = process.argv.slice(2);
const exe = readFileSync(file);
let log: string[] = [];
const quiet = process.env.QUIET === '1';
let pit2 = 0;
let oplTimer = false, oplReg = 0;
const hist = new Map<string, number>();
const cpu: Cpu8086 = new Cpu8086({
    portIn(port) {
        if (!quiet) log.push(`in ${port.toString(16)} @${cpu.s[S.CS].toString(16)}:${cpu.ip.toString(16)}`);
        if (port === 0x40) return (pit2 = (pit2 - 37) & 0xffff) & 0xff;
        if (port === 0x388) return oplTimer ? 0xc0 : 0;
        return 0xff;
    },
    portOut(port, v) {
        log.push(`out ${port.toString(16)}=${v.toString(16)}`);
        if (port === 0x388) oplReg = v; else if (port === 0x389 && oplReg === 4) oplTimer = (v & 1) === 1 && (v & 0x80) === 0;
    },
    interrupt(n, c) {
        const ah = c.r[R.AX] >> 8;
        log.push(`int ${n.toString(16)} ax=${c.r[R.AX].toString(16)} bx=${c.r[R.BX].toString(16)} dx=${c.r[R.DX].toString(16)} ds=${c.s[S.DS].toString(16)} @${c.s[S.CS].toString(16)}:${c.ip.toString(16)}`);
        if (n === 0x21 && ah === 0x35) { c.r[R.BX] = 0x1234; c.s[S.ES] = 0xf000; }
        return true;
    },
});
const ovl = loadOverlay(cpu, exe, 0x1000);
console.log(ovl.name, 'code', ovl.codeSeg.toString(16), 'entries', ovl.entries.map(e => e.toString(16)).join(','));

const RET_SEG = 0xf000, RET_OFF = 0x0000;
cpu.s[S.SS] = 0x9000; cpu.r[R.SP] = 0xfffe;
cpu.s[S.DS] = 0x8000; cpu.s[S.ES] = 0x8000;

function call(slot: number, args: number[]) {
    for (let i = args.length - 1; i >= 0; i--) cpu.push(args[i]);
    cpu.push(RET_SEG); cpu.push(RET_OFF);
    cpu.s[S.CS] = ovl.codeSeg; cpu.ip = ovl.entries[slot];
    const c0 = cpu.cycles;
    let n = 0;
    while (!(cpu.s[S.CS] === RET_SEG && cpu.ip === RET_OFF)) {
        cpu.step();
        if (n > 4_000_000) { const k = `${cpu.s[S.CS].toString(16)}:${cpu.ip.toString(16)}`; hist.set(k, (hist.get(k) ?? 0) + 1); }
        if (++n > 5_000_000) { console.log('  !! did not return after 5M instructions', [...hist].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => k + '×' + v).join(' ')); hist.clear(); break; }
    }
    cpu.r[R.SP] += args.length * 2;
    return { ax: cpu.r[R.AX], cycles: cpu.cycles - c0, n };
}

for (const item of script.split(',')) {
    const [nameRep, arg] = item.split(':');
    const [name, rep] = nameRep.split('*');
    const args = arg ? arg.split('/').map(Number) : [];
    const count = Number(rep ?? 1);
    for (let k = 0; k < count; k++) {
        log = [];
        const res = call(SLOTS[name], args);
        if (log.length || !quiet) {
            console.log(`${name}(${args.join(',')}) -> ax=${res.ax.toString(16)} insns=${res.n} cycles=${res.cycles}`);
            const shown = log.slice(0, Number(process.env.LIM ?? 60));
            for (const l of shown) console.log('   ', l);
            const LIM = Number(process.env.LIM ?? 60);
            if (log.length > LIM) console.log(`    ... ${log.length - LIM} more`);
        }
    }
}
