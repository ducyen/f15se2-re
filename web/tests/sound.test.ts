/**
 * The emulated sound hardware: the 8086 interpreter, the OPL2, and (when the
 * game folder is available) the player's own drivers playing the title tune.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Cpu8086, type CpuHost, R, S } from '../src/sound/cpu8086';
import { Opl2, OPL_RATE } from '../src/sound/opl2';
import { SLOT, SoundPC } from '../src/sound/soundpc';

function runCode(bytes: number[], setup?: (c: Cpu8086) => void) {
    const ports: [number, number][] = [];
    const host: CpuHost = {
        portIn: () => 0,
        portOut: (p, v) => { ports.push([p, v]); },
        interrupt: () => true,
    };
    const cpu = new Cpu8086(host);
    cpu.mem.set([...bytes, 0xf4], 0x10000);
    cpu.s[S.CS] = 0x1000; cpu.ip = 0;
    cpu.s[S.SS] = 0x2000; cpu.r[R.SP] = 0x100;
    setup?.(cpu);
    for (let i = 0; i < 10000 && !cpu.halted; i++) cpu.step();
    return { cpu, ports };
}

describe('cpu8086', () => {
    it('loops, multiplies, divides and does port output', () => {
        // mov cx,5; xor ax,ax; l: add ax,3; loop l; mov bx,7; mul bx; mov dx,0x388; out dx,al; mov cl,4; div cl
        const { cpu, ports } = runCode([
            0xb9, 5, 0, 0x31, 0xc0, 0x05, 3, 0, 0xe2, 0xfb, 0xbb, 7, 0, 0xf7, 0xe3,
            0xba, 0x88, 0x03, 0xee, 0xb1, 4, 0xf6, 0xf1,
        ]);
        // 15 * 7 = 105 = 0x69; 105 / 4 = 26 rem 1
        expect(ports).toEqual([[0x388, 0x69]]);
        expect(cpu.r[R.AX]).toBe((1 << 8) | 26);
    });

    it('calls and returns through the stack, with string moves', () => {
        // call sub; hlt; sub: push ds; pop es; mov si,0x40; mov di,0x50; mov cx,3; cld; rep movsb; ret
        const { cpu } = runCode([
            0xe8, 1, 0, 0xf4, 0x1e, 0x07, 0xbe, 0x40, 0, 0xbf, 0x50, 0, 0xb9, 3, 0, 0xfc, 0xf3, 0xa4, 0xc3,
        ], c => { c.s[S.DS] = 0x3000; c.mem.set([1, 2, 3], 0x30040); });
        expect([...cpu.mem.subarray(0x30050, 0x30053)]).toEqual([1, 2, 3]);
        expect(cpu.r[R.CX]).toBe(0);
    });

    it('sets flags for signed comparisons', () => {
        // mov ax,-2; cmp ax,1; jl yes; mov bx,0; hlt; yes: mov bx,1
        const { cpu } = runCode([0xb8, 0xfe, 0xff, 0x3d, 1, 0, 0x7c, 4, 0xbb, 0, 0, 0xf4, 0xbb, 1, 0]);
        expect(cpu.r[R.BX]).toBe(1);
    });
});

describe('opl2', () => {
    it('plays a note at the programmed frequency and releases it', () => {
        const o = new Opl2();
        o.write(0x20, 0x21); o.write(0x23, 0x21);
        o.write(0x40, 0x3f); o.write(0x43, 0x00);
        o.write(0x60, 0xf0); o.write(0x63, 0xf0);
        o.write(0x80, 0x00); o.write(0x83, 0x05);
        o.write(0xa0, 580 & 0xff); o.write(0xb0, 0x20 | (4 << 2) | (580 >> 8));
        const buf = new Float32Array(OPL_RATE);
        o.render(buf, 0, buf.length);
        let zc = 0;
        for (let i = 1; i < buf.length; i++) if (buf[i - 1] < 0 && buf[i] >= 0) zc++;
        expect(zc).toBeGreaterThan(435);
        expect(zc).toBeLessThan(445);
        o.write(0xb0, (4 << 2) | (580 >> 8));
        const tail = new Float32Array(OPL_RATE * 3);
        o.render(tail, 0, tail.length);
        expect(Math.max(...tail.subarray(tail.length - 1000).map(Math.abs))).toBeLessThan(0.001);
    });

    it('reports timer 1 overflow for the AdLib detection', () => {
        const o = new Opl2();
        o.write(4, 0x60); o.write(4, 0x80);
        expect(o.readStatus() & 0xe0).toBe(0);
        o.write(2, 0xff); o.write(4, 0x21);
        o.now += 100e-6;
        expect(o.readStatus() & 0xe0).toBe(0xc0);
    });

    it('clears a timer flag when the timer is masked, so a second detection passes', () => {
        // ASOUND detects with 60h (mask) and no 80h reset: START runs it, then EGAME again
        const o = new Opl2();
        for (let pass = 0; pass < 2; pass++) {
            o.write(4, 0x60);
            expect(o.readStatus() & 0xe0).toBe(0);
            o.write(2, 0xff); o.write(4, 0x21);
            o.now += 100e-6;
            expect(o.readStatus() & 0xe0).toBe(0xc0);
        }
    });
});

const DATA = process.env.F15_DATA_DIR ?? readEnvDir();
function readEnvDir(): string | undefined {
    try {
        const m = readFileSync(join(__dirname, '..', '.env.local'), 'utf8').match(/^F15_DATA_DIR=(.*)$/m);
        return m?.[1].trim();
    } catch { return undefined; }
}
const haveDrivers = !!DATA && existsSync(join(DATA, 'ASOUND.EXE'));

describe.skipIf(!haveDrivers)('original sound drivers', () => {
    for (const [file, chip] of [['ASOUND.EXE', 'opl'], ['TSOUND.EXE', 'sn'], ['ISOUND.EXE', 'speaker']] as const) {
        it(`${file} plays the title tune until a key is pressed`, () => {
            const pc = new SoundPC(44100);
            pc.load(readFileSync(join(DATA!, file)));
            let doneAt = -1, t = 0;
            pc.onCallDone = () => { doneAt = t; };
            pc.call(SLOT.shutdown); pc.call(SLOT.setup, [0, 0]);
            pc.setGameTimer(file !== 'ISOUND.EXE', false);
            pc.call(SLOT.playIntro, [], 1);
            const block = new Float32Array(128);
            let peak = 0;
            for (; t < 44100 * 2; t += 128) { pc.render(block); for (const v of block) peak = Math.max(peak, Math.abs(v)); }
            expect(peak).toBeGreaterThan(0.02);
            expect(doneAt).toBe(-1);
            pc.keyAvail = true;
            for (let k = 0; k < 44100 * 3 && doneAt < 0; k += 128, t += 128) pc.render(block);
            expect(doneAt).toBeGreaterThan(0);
            expect(pc.dead).toBe(false);
            if (chip === 'opl') expect(pc.hasOpl).toBe(true);
            if (chip === 'sn') expect(pc.hasSn).toBe(true);
        });
    }
});
