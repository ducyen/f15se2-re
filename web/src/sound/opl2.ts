/**
 * A YM3812 (OPL2, AdLib) emulator written from the chip's documented
 * behaviour: 9 two-operator FM channels, four waveforms, ADSR envelopes with
 * key scaling, feedback, tremolo and vibrato, the two timers the AdLib
 * detection uses, and rhythm mode.
 *
 * It runs at the chip's own rate (49716 Hz) and is resampled by the caller.
 */

export const OPL_RATE = 49716;

const SLOT_OF_REG = new Int8Array(0x20).fill(-1);
{
    // register offsets 0x00-0x15 → operator slot 0..17 (skipping 6,7,0xe,0xf)
    const offs = [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21];
    offs.forEach((o, i) => (SLOT_OF_REG[o] = i));
}
/** Channel c uses slots CH_SLOT[c] (modulator) and CH_SLOT[c]+3 (carrier). */
const CH_SLOT = [0, 1, 2, 6, 7, 8, 12, 13, 14];
const MULT = [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12, 12, 15, 15];
const KSL_ROM = [0, 32, 40, 45, 48, 51, 53, 55, 56, 58, 59, 60, 61, 62, 63, 64];
const KSL_SHIFT = [8, 1, 2, 0];

const SINE = new Float64Array(1024);
for (let i = 0; i < 1024; i++) SINE[i] = Math.sin(((i + 0.5) / 1024) * 2 * Math.PI);
/** Attenuation (0.1875 dB units, 0..~700) → linear gain. */
const ATT_LIN = new Float64Array(1024);
for (let i = 0; i < 1024; i++) ATT_LIN[i] = Math.pow(10, (-i * 0.1875) / 20);

function wave(ws: number, idx: number): number {
    idx &= 1023;
    const v = SINE[idx];
    switch (ws) {
        case 1: return v > 0 ? v : 0;
        case 2: return Math.abs(v);
        case 3: return (idx & 256) ? 0 : Math.abs(v);
        default: return v;
    }
}

const enum Env { Off, Attack, Decay, Sustain, Release }

class Slot {
    am = false; vib = false; egt = false; ksr = false; mult = 1;
    ksl = 0; tl = 0;
    ar = 0; dr = 0; sl = 0; rr = 0;
    ws = 0;
    phase = 0;      // 0..1024 (fractional)
    env = Env.Off;
    level = 511;    // envelope attenuation 0..511
    keyOn = 0;      // bit0 normal key, bit1 rhythm key
    out = 0; prev = 0;
    egKsl = 0;
    rof = 0;
    egCounterFrac = 0;

    rate(r: number) {
        if (r === 0) return 0;
        const eff = Math.min(63, r * 4 + this.rof);
        return eff;
    }
}

class Channel {
    fnum = 0; block = 0; key = false;
    fb = 0; con = 0;
}

export class Opl2 {
    private regs = new Uint8Array(256);
    private slots = Array.from({ length: 18 }, () => new Slot());
    private chans = Array.from({ length: 9 }, () => new Channel());
    private wse = false;
    private noteSel = false;
    private amDepth = false; private vibDepth = false; private rhythm = false;
    private amPhase = 0; private vibPhase = 0;
    private noise = 1;
    private addr = 0;
    // timers
    private t1Val = 0; private t2Val = 0;
    private t1Start = -1; private t2Start = -1;
    private t1Masked = false; private t2Masked = false;
    private status = 0;

    /** Seconds of emulated time, set by the host before port accesses. */
    now = 0;

    writeAddr(v: number) { this.addr = v & 0xff; }
    writeData(v: number) { this.write(this.addr, v & 0xff); }

    readStatus(): number {
        this.updateTimers();
        return this.status | 0x06;
    }

    private updateTimers() {
        if (this.t1Start >= 0 && !this.t1Masked) {
            const period = (256 - this.t1Val) * 80e-6;
            if (this.now - this.t1Start >= period) this.status |= 0xc0;
        }
        if (this.t2Start >= 0 && !this.t2Masked) {
            const period = (256 - this.t2Val) * 320e-6;
            if (this.now - this.t2Start >= period) this.status |= 0xa0;
        }
    }

    write(reg: number, v: number) {
        this.regs[reg] = v;
        if (reg === 0x01) { this.wse = (v & 0x20) !== 0; return; }
        if (reg === 0x02) { this.t1Val = v; return; }
        if (reg === 0x03) { this.t2Val = v; return; }
        if (reg === 0x04) {
            if (v & 0x80) { this.status = 0; return; }
            this.t1Masked = (v & 0x40) !== 0;
            this.t2Masked = (v & 0x20) !== 0;
            // masking a timer clears its flag (as on the chip and in DOSBox): the drivers'
            // detection writes 60h and expects a clear status, and runs again when EGAME
            // calls setup after START
            if (this.t1Masked) this.status &= ~0x40;
            if (this.t2Masked) this.status &= ~0x20;
            if (!(this.status & 0x60)) this.status = 0;
            this.t1Start = (v & 1) ? (this.t1Start >= 0 ? this.t1Start : this.now) : -1;
            this.t2Start = (v & 2) ? (this.t2Start >= 0 ? this.t2Start : this.now) : -1;
            return;
        }
        if (reg === 0x08) { this.noteSel = (v & 0x40) !== 0; return; }
        if (reg === 0xbd) {
            this.amDepth = (v & 0x80) !== 0;
            this.vibDepth = (v & 0x40) !== 0;
            const wasRhythm = this.rhythm;
            this.rhythm = (v & 0x20) !== 0;
            if (this.rhythm) {
                // BD: ch6 both; SD: slot 16 (ch7 car); TOM: slot 14 (ch8 mod); CY: slot 17; HH: slot 13
                this.rkey(12, (v & 0x10) !== 0); this.rkey(15, (v & 0x10) !== 0);
                this.rkey(16, (v & 0x08) !== 0);
                this.rkey(14, (v & 0x04) !== 0);
                this.rkey(17, (v & 0x02) !== 0);
                this.rkey(13, (v & 0x01) !== 0);
            } else if (wasRhythm) {
                for (const i of [12, 13, 14, 15, 16, 17]) this.rkey(i, false);
            }
            return;
        }
        const grp = reg & 0xe0;
        if (grp >= 0x20 && grp <= 0x80 || grp === 0xe0) {
            const si = SLOT_OF_REG[reg & 0x1f];
            if (si < 0) return;
            const s = this.slots[si];
            switch (grp) {
                case 0x20: s.am = (v & 0x80) !== 0; s.vib = (v & 0x40) !== 0; s.egt = (v & 0x20) !== 0; s.ksr = (v & 0x10) !== 0; s.mult = MULT[v & 15]; break;
                case 0x40: s.ksl = v >> 6; s.tl = v & 63; break;
                case 0x60: s.ar = v >> 4; s.dr = v & 15; break;
                case 0x80: s.sl = v >> 4; s.rr = v & 15; break;
                case 0xe0: s.ws = v & 3; break;
            }
            this.updateSlotKsl(si);
            return;
        }
        if (reg >= 0xa0 && reg <= 0xa8) {
            const c = this.chans[reg - 0xa0];
            c.fnum = (c.fnum & 0x300) | v;
            this.updateChannel(reg - 0xa0);
            return;
        }
        if (reg >= 0xb0 && reg <= 0xb8) {
            const ci = reg - 0xb0;
            const c = this.chans[ci];
            c.fnum = (c.fnum & 0xff) | ((v & 3) << 8);
            c.block = (v >> 2) & 7;
            const key = (v & 0x20) !== 0;
            if (key !== c.key) {
                c.key = key;
                const m = CH_SLOT[ci];
                this.nkey(m, key); this.nkey(m + 3, key);
            }
            this.updateChannel(ci);
            return;
        }
        if (reg >= 0xc0 && reg <= 0xc8) {
            const c = this.chans[reg - 0xc0];
            c.fb = (v >> 1) & 7; c.con = v & 1;
        }
    }

    private nkey(si: number, on: boolean) { this.setKey(si, on, 1); }
    private rkey(si: number, on: boolean) { this.setKey(si, on, 2); }
    private setKey(si: number, on: boolean, bit: number) {
        const s = this.slots[si];
        const was = s.keyOn !== 0;
        s.keyOn = on ? s.keyOn | bit : s.keyOn & ~bit;
        const is = s.keyOn !== 0;
        if (is && !was) { s.env = Env.Attack; s.phase = 0; if (this.attackRate(s) >= 60) { s.level = 0; s.env = Env.Decay; } }
        else if (!is && was && s.env !== Env.Off) s.env = Env.Release;
    }

    private chanOf(si: number) {
        const base = si % 6 < 3 ? si : si - 3;
        return CH_SLOT.indexOf(base);
    }

    private updateChannel(ci: number) {
        const m = CH_SLOT[ci];
        this.updateSlotKsl(m); this.updateSlotKsl(m + 3);
    }

    private updateSlotKsl(si: number) {
        const s = this.slots[si];
        const c = this.chans[this.chanOf(si)];
        let ksl = (KSL_ROM[c.fnum >> 6] << 2) - ((8 - c.block) << 5);
        if (ksl < 0) ksl = 0;
        s.egKsl = ksl >> KSL_SHIFT[s.ksl];
        const ksv = (c.block << 1) | ((this.noteSel ? c.fnum >> 8 : c.fnum >> 9) & 1);
        s.rof = s.ksr ? ksv : ksv >> 2;
    }

    private attackRate(s: Slot) { return s.ar === 0 ? 0 : Math.min(63, s.ar * 4 + s.rof); }

    /** Envelope steps per chip sample for an effective rate 0..63. */
    private static stepsPerSample(eff: number) {
        if (eff === 0) return 0;
        return (1 + (eff & 3) / 4) * Math.pow(2, (eff >> 2) - 13);
    }

    private envelope(s: Slot) {
        switch (s.env) {
            case Env.Attack: {
                const eff = this.attackRate(s);
                if (eff === 0) return;
                if (eff >= 60) { s.level = 0; s.env = Env.Decay; return; }
                s.egCounterFrac += Opl2.stepsPerSample(eff);
                while (s.egCounterFrac >= 1) {
                    s.egCounterFrac -= 1;
                    s.level -= (s.level >> 3) + 1;
                    if (s.level <= 0) { s.level = 0; s.env = Env.Decay; s.egCounterFrac = 0; break; }
                }
                return;
            }
            case Env.Decay: {
                const slv = s.sl === 15 ? 0x1f0 : s.sl << 4;
                if (s.level >= slv) { s.env = Env.Sustain; return; }
                s.level = Math.min(slv, s.level + Opl2.stepsPerSample(s.dr ? Math.min(63, s.dr * 4 + s.rof) : 0));
                return;
            }
            case Env.Sustain:
                if (s.egt) return;
                // percussive: falls with the release rate while the key is held
                s.level = Math.min(511, s.level + Opl2.stepsPerSample(s.rr ? Math.min(63, s.rr * 4 + s.rof) : 0));
                return;
            case Env.Release:
                s.level += Opl2.stepsPerSample(s.rr ? Math.min(63, s.rr * 4 + s.rof) : 0);
                if (s.level >= 511) { s.level = 511; s.env = Env.Off; }
                return;
        }
    }

    /** Operator output in -1..1 for phase index (already including modulation). */
    private opOut(s: Slot, phaseIdx: number, tremolo: number) {
        let att = (s.level | 0) + (s.tl << 2) + s.egKsl + (s.am ? tremolo : 0);
        if (att >= 1023 || s.env === Env.Off) return 0;
        return wave(this.wse ? s.ws : 0, phaseIdx) * ATT_LIN[att];
    }

    private advancePhase(s: Slot, c: Channel, vibFactor: number) {
        // phase increment in 1/1024 cycles per chip sample
        const inc = (c.fnum << c.block) * s.mult / 1024 * (s.vib ? vibFactor : 1);
        s.phase = (s.phase + inc) % 1024;
    }

    /** Render n chip-rate samples into out (added). */
    render(out: Float32Array, offset: number, n: number) {
        for (let k = 0; k < n; k++) {
            // LFOs: tremolo 3.7 Hz (1 dB / 4.8 dB), vibrato 6.1 Hz (7 / 14 cents)
            this.amPhase = (this.amPhase + 3.7 / OPL_RATE) % 1;
            this.vibPhase = (this.vibPhase + 6.1 / OPL_RATE) % 1;
            const tri = 1 - Math.abs(this.amPhase * 2 - 1);
            const tremolo = tri * (this.amDepth ? 4.8 : 1) / 0.1875;
            const vib = Math.sin(this.vibPhase * 2 * Math.PI) * (this.vibDepth ? 14 : 7);
            const vibFactor = Math.pow(2, vib / 1200);
            let mix = 0;
            const melodic = this.rhythm ? 6 : 9;
            for (let ci = 0; ci < melodic; ci++) mix += this.channel(ci, tremolo, vibFactor);
            if (this.rhythm) mix += this.rhythmOut(tremolo, vibFactor);
            out[offset + k] += mix * 0.4;
        }
    }

    private channel(ci: number, tremolo: number, vibFactor: number) {
        const c = this.chans[ci];
        const m = this.slots[CH_SLOT[ci]], car = this.slots[CH_SLOT[ci] + 3];
        this.envelope(m); this.envelope(car);
        if (m.env === Env.Off && car.env === Env.Off) {
            this.advancePhase(m, c, vibFactor); this.advancePhase(car, c, vibFactor);
            m.prev = m.out = 0;
            return 0;
        }
        const fbMod = c.fb ? (m.out + m.prev) * 4096 / (1 << (9 - c.fb)) : 0;
        const mo = this.opOut(m, (m.phase + fbMod) | 0, tremolo);
        m.prev = m.out; m.out = mo;
        let res: number;
        if (c.con === 0) res = this.opOut(car, (car.phase + mo * 4096) | 0, tremolo);
        else res = mo + this.opOut(car, car.phase | 0, tremolo);
        this.advancePhase(m, c, vibFactor); this.advancePhase(car, c, vibFactor);
        return res;
    }

    private rhythmOut(tremolo: number, vibFactor: number) {
        // bass drum: channel 6 as normal FM
        let mix = this.channel(6, tremolo, vibFactor) * 2;
        const c7 = this.chans[7], c8 = this.chans[8];
        const hh = this.slots[13], sd = this.slots[16], tom = this.slots[14], cy = this.slots[17];
        for (const s of [hh, sd, tom, cy]) this.envelope(s);
        // noise LFSR
        this.noise = (this.noise >> 1) ^ ((this.noise & 1) ? 0x400181 : 0);
        const nbit = this.noise & 1;
        const p13 = hh.phase | 0, p17 = cy.phase | 0;
        const b2 = (p13 >> 2) & 1, b3 = (p13 >> 3) & 1, b7 = (p13 >> 7) & 1;
        const r = ((b2 ^ b7) | b3 | ((p17 >> 3) & 1) ^ ((p17 >> 5) & 1)) & 1;
        if (hh.env !== Env.Off) mix += this.opOut(hh, r ? (nbit ? 0xd0 : 0x34) << 1 : (nbit ? 0x34 : 0xd0), tremolo) * 2;
        if (sd.env !== Env.Off) mix += this.opOut(sd, ((((p13 >> 8) & 1) << 9) | ((((p13 >> 8) & 1) ^ nbit) << 8)), tremolo) * 2;
        if (tom.env !== Env.Off) mix += this.opOut(tom, tom.phase | 0, tremolo) * 2;
        if (cy.env !== Env.Off) mix += this.opOut(cy, r ? 0x300 : 0x100, tremolo) * 2;
        this.advancePhase(hh, c7, vibFactor); this.advancePhase(sd, c7, vibFactor);
        this.advancePhase(tom, c8, vibFactor); this.advancePhase(cy, c8, vibFactor);
        return mix;
    }
}
