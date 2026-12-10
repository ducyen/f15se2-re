/**
 * A minimal "PC" around one of the player's sound driver overlays: the 8086,
 * the 8253 timer (channel 0 for the timer interrupt and the drivers' timing
 * loops, channel 2 for the speaker), the speaker gate at port 61h, the PIC
 * mask, an AdLib (OPL2) at 388h and a Tandy SN76496 at C0h, and just enough
 * BIOS/DOS for the drivers.
 *
 * The game's timer interrupt (egcode/stcode timerIsr) is reproduced by the
 * host: at the base rate (19886 PIT ticks, 60 Hz) it far-calls the driver's
 * timerTick slot, and when the driver asks for it (timerTick returns > 0 in
 * EGAME) the timer runs five times faster and calls noiseTick on every
 * interrupt as well.
 *
 * Calls from the game are queued and started when the CPU is idle. Port
 * writes are stamped with the CPU cycle count, and render() turns them into
 * samples, so the timing of the music is the driver's own.
 */
import { Cpu8086, type CpuHost, Flag, R, S } from './cpu8086';
import { loadOverlay, type LoadedOverlay } from './overlay';
import { Opl2, OPL_RATE } from './opl2';
import { Sn76496 } from './sn76496';

export const PIT_HZ = 1193182;
export const CPU_HZ = 8_000_000;
const GAME_TIMER_RELOAD = 0x4dae;
const FAST_MULT = 5;

const STUB = 0xf000;
const IDLE = 0x0000;
const CALL_RET = 0x0010;
const BIOS_INT8 = 0x0020;
const IRET = 0x00f0;
const ISR_TICK = 0x0100;
const ISR_NOISE = 0x0140;
const ISR_BOTH = 0x0180;
const GAME_ISR_MARK = 0x01f0;

const DRIVER_SEG = 0x1000;
const SAMPLE_SEG = 0x5000;

export const SLOT = {
    setup: 0, shutdown: 1, playSound: 2, playIntro: 3, droneOn: 4, droneOff: 5,
    enginePitch: 6, timerTick: 7, noiseTick: 8, playSample: 9,
} as const;

interface Call { slot: number; args: number[]; id?: number }

/**
 * How a game drives its sound overlay: the jump table entries of its timer and noise
 * ticks, and how many of the game's timer ticks call the driver's tick.
 * - F-15 (EGAME/START): ten entries, timerTick 7, noiseTick 8, every tick.
 * - F-117A (VGAME, ASOUND.117 etc.): five entries (0 setup, 1 the command dispatcher
 *   drv_313, 2 shutdown, 3 timer tick, 4 noise tick); VGAME's timer interrupt (0:1e67)
 *   skips the driver's tick on every 7th game tick, and like EGAME runs five times
 *   faster while the tick returns > 0 (on VGA its timer is the fixed 60 Hz 0x4dae).
 */
export interface SoundProfile { timerTick: number; noiseTick: number; skipEvery: number }
export const PROFILE_F15: SoundProfile = { timerTick: 7, noiseTick: 8, skipEvery: 0 };
export const PROFILE_F117: SoundProfile = { timerTick: 3, noiseTick: 4, skipEvery: 7 };
export const F117_ENTRY = { setup: 0, command: 1, shutdown: 2 } as const;

interface PitChannel {
    reload: number;      // 1..65536
    mode: number;
    access: number;      // 1 lsb, 2 msb, 3 lo/hi
    loadCycle: number;
    writeHi: boolean;
    readHi: boolean;
    latched: number;     // -1 when not latched
    pendingLo: number;
}

interface SpeakerEvent { cycle: number; p61: number; mode: number; reload: number; load: number }

export class SoundPC implements CpuHost {
    readonly cpu = new Cpu8086(this);
    private ovl: LoadedOverlay | null = null;
    readonly opl = new Opl2();
    readonly sn = new Sn76496();
    private pit: PitChannel[] = [0, 1, 2].map(() => ({ reload: 65536, mode: 3, access: 3, loadCycle: 0, writeHi: false, readHi: false, latched: -1, pendingLo: 0 }));
    private p61 = 0;
    private picMask = 0;
    private nextIrq = 0;
    private irqPending = false;
    private calls: Call[] = [];
    private current: Call | null = null;
    private isrDepth = 0;
    dead = false;

    // the game's timer interrupt
    private gameTimer = false;
    private egame = false;
    private runDivider = 1;
    private countdown = 1;
    private profile: SoundProfile = PROFILE_F15;
    private skipCount = 0;

    /** Set by the main thread: a key is waiting in the BIOS buffer (INT 16h and the 40:1A/1C pointers). */
    get keyAvail() { return this._keyAvail; }
    set keyAvail(v: boolean) {
        this._keyAvail = v;
        this.cpu.ww(0x40, 0x1a, 0x1e);
        this.cpu.ww(0x40, 0x1c, v ? 0x20 : 0x1e);
        this.cpu.ww(0x40, 0x1e, 0x1c0d);
    }
    private _keyAvail = false;
    onCallDone: (id: number, ax: number) => void = () => {};
    onLog: (msg: string) => void = () => {};

    // event queues for rendering
    private oplEvents: { cycle: number; reg: number; val: number }[] = [];
    private oplAddr = 0;
    private snEvents: { cycle: number; val: number }[] = [];
    private spkEvents: SpeakerEvent[] = [];
    private spkState: SpeakerEvent = { cycle: 0, p61: 0, mode: 3, reload: 65536, load: 0 };
    hasOpl = false;
    hasSn = false;
    hasSpeaker = true;

    // render state
    private renderCycle = 0;
    private oplBuf = new Float32Array(4096);
    private oplDone = 0;           // chip samples generated (absolute)
    private oplRing = new Float32Array(16384);
    private outDone = 0;           // output samples generated (absolute)
    private dcX = 0; private dcY = 0; private lp = 0;

    constructor(readonly rate: number) {
        const m = this.cpu.mem;
        // IVT → IRET, BIOS timer at 8
        for (let i = 0; i < 256; i++) { this.cpu.ww(0, i * 4, IRET); this.cpu.ww(0, i * 4 + 2, STUB); }
        this.setVector(8, STUB, BIOS_INT8);
        this.cpu.ww(0x40, 0x63, 0x3d4);
        this.keyAvail = false;
        const put = (off: number, bytes: number[]) => m.set(bytes, STUB * 16 + off);
        put(IDLE, [0xfb, 0xf4, 0xeb, 0xfc]);          // sti; hlt; jmp idle
        put(CALL_RET, [0xcd, 0xf2]);                   // int F2 (call finished)
        put(BIOS_INT8, [0xcd, 0xf3, 0xcf]);            // int F3 (BIOS tick); iret
        put(IRET, [0xcf]);
        this.cpu.s[S.SS] = 0x9000; this.cpu.r[R.SP] = 0xfff0;
        this.cpu.s[S.DS] = 0x8000; this.cpu.s[S.ES] = 0x8000;
        this.cpu.s[S.CS] = STUB; this.cpu.ip = IDLE;
        this.scheduleIrq();
    }

    /** Debugging state. */
    stat() {
        const cpu = this.cpu;
        return {
            dead: this.dead, queue: this.calls.length, current: this.current?.slot ?? null, isr: this.isrDepth,
            csip: cpu.s[S.CS].toString(16) + ':' + cpu.ip.toString(16), cycles: cpu.cycles, gameTimer: this.gameTimer,
            runDivider: this.runDivider, opl: this.hasOpl, sn: this.hasSn, mask: this.picMask, flags: cpu.flags.toString(16),
        };
    }

    /** Load the driver overlay and, optionally, F15DGTL.BIN for sample playback. */
    load(exe: Uint8Array, samples?: Uint8Array, profile: SoundProfile = PROFILE_F15) {
        this.profile = profile;
        this.ovl = loadOverlay(this.cpu, exe, DRIVER_SEG);
        if (samples) this.cpu.mem.set(samples.subarray(0, 0x40000), SAMPLE_SEG * 16);
        const name = this.ovl.name;
        this.onLog(`sound driver: ${name}`);
        // the game ISR variants (registers saved as timerIsr does)
        const far = (slot: number) => {
            const o = this.ovl!.entries[slot], s = this.ovl!.codeSeg;
            return [0x9a, o & 0xff, o >> 8, s & 0xff, s >> 8];
        };
        const save = [0x50, 0x53, 0x51, 0x52, 0x56, 0x57, 0x55, 0x1e, 0x06];
        const restore = [0x07, 0x1f, 0x5d, 0x5f, 0x5e, 0x5a, 0x59, 0x5b, 0x58, 0xcd, 0xf4, 0xcf];
        const m = this.cpu.mem, put = (off: number, b: number[]) => m.set(b, STUB * 16 + off);
        put(ISR_TICK, [...save, ...far(profile.timerTick), 0xcd, 0xf5, ...restore]);
        put(ISR_NOISE, [...save, ...far(profile.noiseTick), ...restore]);
        put(ISR_BOTH, [...save, ...far(profile.timerTick), 0xcd, 0xf5, ...far(profile.noiseTick), ...restore]);
        return { samplesSeg: SAMPLE_SEG, name };
    }

    /** Queue a call to a driver slot; returns when the CPU gets to it. */
    call(slot: number, args: number[] = [], id?: number) {
        if (!this.ovl || this.dead) { if (id !== undefined) this.onCallDone(id, 0); return; }
        this.calls.push({ slot, args, id });
    }

    /** The game installs/removes its timer interrupt (setTimerIrqHandler / restoreTimerIrqHandler). */
    setGameTimer(on: boolean, egame: boolean) {
        this.egame = egame;
        if (on === this.gameTimer) return;
        this.gameTimer = on;
        this.runDivider = 1; this.countdown = 1;
        if (on) {
            this.prevVector = [this.cpu.rw(0, 0x22), this.cpu.rw(0, 0x20)];
            this.setVector(8, STUB, GAME_ISR_MARK);
            this.loadPit0(GAME_TIMER_RELOAD, 3);
        } else {
            this.setVector(8, this.prevVector[0], this.prevVector[1]);
            this.loadPit0(65536, 3);
        }
    }
    private prevVector = [STUB, BIOS_INT8];

    private setVector(n: number, seg: number, off: number) { this.cpu.ww(0, n * 4, off); this.cpu.ww(0, n * 4 + 2, seg); }

    // ---- time ----
    private pitTicks(cycle: number) { return cycle * PIT_HZ / CPU_HZ; }
    private cyclesOfTicks(t: number) { return t * CPU_HZ / PIT_HZ; }

    private loadPit0(reload: number, mode: number) {
        const c = this.pit[0];
        c.reload = reload; c.mode = mode; c.loadCycle = this.cpu.cycles;
        this.scheduleIrq();
    }

    private scheduleIrq() {
        const c = this.pit[0];
        const elapsed = this.pitTicks(this.cpu.cycles - c.loadCycle);
        const k = Math.floor(elapsed / c.reload) + 1;
        this.nextIrq = c.loadCycle + this.cyclesOfTicks(k * c.reload);
    }

    private pitCount(ch: number) {
        const c = this.pit[ch];
        const elapsed = Math.floor(this.pitTicks(this.cpu.cycles - c.loadCycle));
        if (c.mode === 0) return Math.max(0, c.reload - elapsed) & 0xffff;
        if (c.mode === 3) return (c.reload - ((elapsed * 2) % c.reload)) & 0xffff;
        return (c.reload - (elapsed % c.reload)) & 0xffff;
    }

    // ---- CpuHost ----
    portIn(port: number): number {
        switch (port) {
            case 0x40: case 0x41: case 0x42: {
                const c = this.pit[port - 0x40];
                const v = c.latched >= 0 ? c.latched : this.pitCount(port - 0x40);
                let out: number;
                if (c.access === 1) out = v & 0xff;
                else if (c.access === 2) out = v >> 8;
                else { out = c.readHi ? v >> 8 : v & 0xff; c.readHi = !c.readHi; if (!c.readHi) c.latched = -1; return out; }
                c.latched = -1;
                return out;
            }
            case 0x61: return this.p61;
            case 0x21: return this.picMask;
            case 0x388: case 0x389:
                if (!this.hasOpl) return 0xff;
                this.opl.now = this.cpu.cycles / CPU_HZ;
                return this.opl.readStatus();
            case 0x3da: return (this.cpu.cycles / 1000) & 8 ? 9 : 0;
            case 0x201: return 0xff;
        }
        return 0xff;
    }

    portOut(port: number, v: number) {
        v &= 0xff;
        const cyc = this.cpu.cycles;
        switch (port) {
            case 0x43: {
                const ch = v >> 6;
                if (ch === 3) return;
                const c = this.pit[ch];
                const acc = (v >> 4) & 3;
                if (acc === 0) { c.latched = this.pitCount(ch); c.readHi = false; return; }
                c.access = acc; c.mode = (v >> 1) & 7; if (c.mode > 5) c.mode -= 4;
                c.writeHi = false; c.readHi = false;
                return;
            }
            case 0x40: case 0x41: case 0x42: {
                const ch = port - 0x40, c = this.pit[ch];
                let value: number | null = null;
                if (c.access === 1) value = v;
                else if (c.access === 2) value = v << 8;
                else if (!c.writeHi) { c.pendingLo = v; c.writeHi = true; }
                else { value = c.pendingLo | (v << 8); c.writeHi = false; }
                if (value !== null) {
                    c.reload = value === 0 ? 65536 : value;
                    c.loadCycle = cyc;
                    if (ch === 0) this.scheduleIrq();
                    if (ch === 2) this.speakerChanged();
                }
                return;
            }
            case 0x61: this.p61 = v; this.speakerChanged(); return;
            case 0x21: this.picMask = v; return;
            case 0x388: this.oplAddr = v; this.hasOpl = true; return;
            case 0x389: {
                this.hasOpl = true;
                this.opl.now = cyc / CPU_HZ;
                // timer registers act at once (the detection polls them)
                if (this.oplAddr >= 2 && this.oplAddr <= 4) this.opl.write(this.oplAddr, v);
                else this.oplEvents.push({ cycle: cyc, reg: this.oplAddr, val: v });
                return;
            }
            case 0xc0: case 0x1e0: case 0x2c0: this.hasSn = true; this.snEvents.push({ cycle: cyc, val: v }); return;
        }
    }

    private speakerChanged() {
        const c = this.pit[2];
        const e: SpeakerEvent = { cycle: this.cpu.cycles, p61: this.p61, mode: c.mode, reload: c.reload, load: c.loadCycle };
        this.spkEvents.push(e);
    }

    interrupt(n: number, cpu: Cpu8086): boolean {
        const ah = cpu.r[R.AX] >> 8;
        switch (n) {
            case 0x21:
                if (ah === 0x25) { this.setVector(cpu.r[R.AX] & 0xff, cpu.s[S.DS], cpu.r[R.DX]); return true; }
                if (ah === 0x35) { const i = cpu.r[R.AX] & 0xff; cpu.r[R.BX] = cpu.rw(0, i * 4); cpu.s[S.ES] = cpu.rw(0, i * 4 + 2); return true; }
                if (ah === 0x30) { cpu.r[R.AX] = 0x0005; return true; }
                if (ah === 0x4c || ah === 0x00) {
                    this.onLog('sound driver exited (hardware not found)');
                    this.dead = true;
                    this.finishCall();
                    return true;
                }
                return true;
            case 0x16:
                if (ah === 0x01 || ah === 0x11) {
                    if (this.keyAvail) { cpu.flags &= ~Flag.ZF; cpu.r[R.AX] = 0x1c0d; }
                    else cpu.flags |= Flag.ZF;
                    return true;
                }
                if (ah === 0x00 || ah === 0x10) { cpu.r[R.AX] = 0x1c0d; this.keyAvail = false; return true; }
                if (ah === 0x02) { cpu.r[R.AX] &= 0xff00; return true; }
                return true;
            case 0x1a:
                if (ah === 0) { cpu.r[R.CX] = cpu.rw(0x40, 0x6e); cpu.r[R.DX] = cpu.rw(0x40, 0x6c); cpu.r[R.AX] &= 0xff00; }
                return true;
            case 0x10: case 0x11: case 0x12: case 0x15: case 0x17:
                return true;
            case 0xf2: this.finishCall(); return true;
            case 0xf3: { // BIOS timer tick
                const lo = (cpu.rw(0x40, 0x6c) + 1) & 0xffff;
                cpu.ww(0x40, 0x6c, lo);
                if (lo === 0) cpu.ww(0x40, 0x6e, cpu.rw(0x40, 0x6e) + 1);
                return true;
            }
            case 0xf4: this.isrDepth = Math.max(0, this.isrDepth - 1); return true;
            case 0xf5: { // timerTick returned AX
                if (!this.egame) return true;
                const ax = (cpu.r[R.AX] << 16) >> 16;
                if (ax > 0 && this.runDivider !== FAST_MULT) { this.runDivider = FAST_MULT; this.countdown = FAST_MULT; this.loadPit0(Math.floor(GAME_TIMER_RELOAD / FAST_MULT), 3); }
                else if (ax < 0 && this.runDivider !== 1) { this.runDivider = 1; this.countdown = 1; this.loadPit0(GAME_TIMER_RELOAD, 3); }
                return true;
            }
        }
        return false;
    }

    private finishCall() {
        const c = this.current;
        this.current = null;
        this.cpu.s[S.CS] = STUB; this.cpu.ip = IDLE;
        this.cpu.s[S.SS] = 0x9000; this.cpu.r[R.SP] = 0xfff0;
        this.cpu.flags |= Flag.IF;
        this.isrDepth = 0;
        if (c && c.id !== undefined) this.onCallDone(c.id, this.cpu.r[R.AX]);
    }

    private atIdle() {
        const cpu = this.cpu;
        return !this.current && this.isrDepth === 0 && cpu.s[S.CS] === STUB && cpu.ip <= IDLE + 4;
    }

    private startCall(c: Call) {
        const cpu = this.cpu;
        this.current = c;
        cpu.halted = false;
        cpu.s[S.SS] = 0x9000; cpu.r[R.SP] = 0xfff0;
        cpu.s[S.DS] = 0x8000; cpu.s[S.ES] = 0x8000;
        for (let i = c.args.length - 1; i >= 0; i--) cpu.push(c.args[i] & 0xffff);
        cpu.push(STUB); cpu.push(CALL_RET);
        cpu.s[S.CS] = this.ovl!.codeSeg; cpu.ip = this.ovl!.entries[c.slot];
        cpu.flags |= Flag.IF;
    }

    private timerIrq() {
        const cpu = this.cpu;
        cpu.halted = false;
        const vec = [cpu.rw(0, 0x22), cpu.rw(0, 0x20)];
        if (vec[0] === STUB && vec[1] === GAME_ISR_MARK) {
            let tick = false;
            if (--this.countdown <= 0) { this.countdown = this.runDivider; tick = true; }
            if (tick && this.profile.skipEvery && ++this.skipCount >= this.profile.skipEvery) { this.skipCount = 0; tick = false; }
            const noise = this.runDivider !== 1;
            if (!tick && !noise) return;
            cpu.push(cpu.flags); cpu.push(cpu.s[S.CS]); cpu.push(cpu.ip);
            cpu.flags &= ~(Flag.IF | Flag.TF);
            cpu.s[S.CS] = STUB;
            cpu.ip = tick && noise ? ISR_BOTH : tick ? ISR_TICK : ISR_NOISE;
            this.isrDepth++;
            return;
        }
        cpu.push(cpu.flags); cpu.push(cpu.s[S.CS]); cpu.push(cpu.ip);
        cpu.flags &= ~(Flag.IF | Flag.TF);
        cpu.s[S.CS] = vec[0]; cpu.ip = vec[1];
    }

    /** Run the CPU up to `until` cycles. */
    private run(until: number) {
        const cpu = this.cpu;
        let guard = 0;
        while (cpu.cycles < until) {
            if (this.dead) { cpu.cycles = until; break; }
            if (this.irqPending && (cpu.flags & Flag.IF) && !(this.picMask & 1) && this.isrDepth === 0) {
                this.irqPending = false;
                this.timerIrq();
            }
            if (this.atIdle() && this.calls.length) this.startCall(this.calls.shift()!);
            if (cpu.cycles >= this.nextIrq) {
                this.irqPending = true;
                this.scheduleIrq();
                if (this.nextIrq <= cpu.cycles) this.nextIrq = cpu.cycles + 1;
                continue;
            }
            const stop = Math.min(until, this.nextIrq);
            if (cpu.halted) { cpu.cycles = stop; continue; }
            while (cpu.cycles < stop && !cpu.halted) {
                cpu.step();
                if (this.dead) break;
                if (cpu.s[S.CS] === STUB && cpu.ip === IDLE + 2 && this.calls.length && !this.current) break;
            }
            if (++guard > 1e7) break;
        }
    }

    /** Produce n output samples (mono) into out. */
    render(out: Float32Array) {
        const n = out.length;
        out.fill(0);
        const startCycle = this.renderCycle;
        const endCycle = startCycle + n * CPU_HZ / this.rate;
        try {
            this.run(endCycle);
        } catch (e) {
            this.onLog(String(e));
            this.dead = true;
        }
        if (this.hasOpl) this.renderOpl(out, startCycle, endCycle);
        if (this.hasSn) this.renderSn(out, startCycle, endCycle);
        this.renderSpeaker(out, startCycle, endCycle);
        // DC blocker and a gentle low-pass
        for (let i = 0; i < n; i++) {
            const x = out[i];
            const y = x - this.dcX + 0.995 * this.dcY;
            this.dcX = x; this.dcY = y;
            this.lp += (y - this.lp) * 0.6;
            out[i] = Math.max(-1, Math.min(1, this.lp));
        }
        this.renderCycle = endCycle;
        this.outDone += n;
    }

    private renderOpl(out: Float32Array, startCycle: number, endCycle: number) {
        const n = out.length;
        const ring = this.oplRing, MASK = ring.length - 1;
        const target = Math.floor(endCycle / CPU_HZ * OPL_RATE) + 2;
        const count = target - this.oplDone;
        if (count > 0) {
            if (this.oplBuf.length < count) this.oplBuf = new Float32Array(count + 64);
            const buf = this.oplBuf;
            buf.fill(0, 0, count);
            let pos = 0;
            for (const ev of this.oplEvents) {
                const at = Math.max(pos, Math.min(count, Math.floor(ev.cycle / CPU_HZ * OPL_RATE) - this.oplDone));
                if (at > pos) { this.opl.render(buf, pos, at - pos); pos = at; }
                this.opl.write(ev.reg, ev.val);
            }
            if (pos < count) this.opl.render(buf, pos, count - pos);
            for (let k = 0; k < count; k++) ring[(this.oplDone + k) & MASK] = buf[k];
            this.oplDone = target;
        }
        this.oplEvents.length = 0;
        for (let i = 0; i < n; i++) {
            const t = (startCycle + (i * (endCycle - startCycle)) / n) / CPU_HZ * OPL_RATE;
            const k = Math.floor(t), f = t - k;
            out[i] += ring[k & MASK] * (1 - f) + ring[(k + 1) & MASK] * f;
        }
    }

    private renderSn(out: Float32Array, startCycle: number, endCycle: number) {
        const n = out.length;
        const span = endCycle - startCycle;
        let pos = 0;
        for (const ev of this.snEvents) {
            const at = Math.max(pos, Math.min(n, Math.floor((ev.cycle - startCycle) / span * n)));
            if (at > pos) { this.sn.render(out, pos, at - pos, this.rate); pos = at; }
            this.sn.write(ev.val);
        }
        if (pos < n) this.sn.render(out, pos, n - pos, this.rate);
        this.snEvents.length = 0;
    }

    private speakerLevel(e: SpeakerEvent, cycle: number): number {
        if (!(e.p61 & 2)) return 0;
        if (!(e.p61 & 1)) return 1;
        const ticks = this.pitTicks(cycle - e.load);
        if (e.mode === 0 || e.mode === 1) return ticks >= e.reload ? 1 : 0;
        const ph = (ticks % e.reload) / e.reload;
        return ph < 0.5 ? 1 : 0;
    }

    private renderSpeaker(out: Float32Array, startCycle: number, endCycle: number) {
        const n = out.length;
        const evs = this.spkEvents;
        let st = this.spkState;
        if (!evs.length && !(st.p61 & 2)) return;
        const SUB = 8;
        const span = (endCycle - startCycle) / (n * SUB);
        let ei = 0;
        for (let i = 0; i < n; i++) {
            let acc = 0;
            for (let k = 0; k < SUB; k++) {
                const c = startCycle + (i * SUB + k) * span;
                while (ei < evs.length && evs[ei].cycle <= c) st = evs[ei++];
                // tones above Nyquist come out as their average level
                if ((st.p61 & 3) === 3 && st.mode === 3 && st.reload < PIT_HZ / (this.rate / 2)) acc += 0.5;
                else acc += this.speakerLevel(st, c);
            }
            out[i] += (acc / SUB) * 0.35;
        }
        while (ei < evs.length) st = evs[ei++];
        this.spkState = st;
        evs.length = 0;
    }
}
