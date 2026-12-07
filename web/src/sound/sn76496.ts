/**
 * The Tandy 1000 / PCjr sound chip (TI SN76496 family): three square-wave
 * tone channels and a noise channel, written through port C0h.
 */

export const SN_CLOCK = 3579545;

const VOL = new Float64Array(16);
for (let i = 0; i < 15; i++) VOL[i] = Math.pow(10, (-2 * i) / 20);
VOL[15] = 0;

export class Sn76496 {
    private period = [0, 0, 0, 0];
    private vol = [15, 15, 15, 15];
    private counter = [0, 0, 0, 0];
    private out = [1, 1, 1, 1];
    private latch = 0;
    private noiseMode = 0;
    private lfsr = 0x4000;

    write(v: number) {
        if (v & 0x80) {
            this.latch = (v >> 4) & 7;
            const ch = this.latch >> 1;
            if (this.latch & 1) this.vol[ch] = v & 15;
            else if (ch === 3) { this.noiseMode = v & 7; this.lfsr = 0x4000; }
            else this.period[ch] = (this.period[ch] & 0x3f0) | (v & 15);
        } else {
            const ch = this.latch >> 1;
            if (this.latch & 1) this.vol[ch] = v & 15;
            else if (ch === 3) { this.noiseMode = v & 7; this.lfsr = 0x4000; }
            else this.period[ch] = (this.period[ch] & 15) | ((v & 0x3f) << 4);
        }
    }

    /** Render n samples at `rate`, added into out. */
    render(out: Float32Array, offset: number, n: number, rate: number) {
        // The chip divides its clock by 16 before the tone counters.
        const ticksPerSample = SN_CLOCK / 16 / rate;
        for (let k = 0; k < n; k++) {
            let mix = 0;
            for (let ch = 0; ch < 4; ch++) {
                let p: number;
                if (ch < 3) p = this.period[ch] || 1024;
                else {
                    const r = this.noiseMode & 3;
                    p = r === 3 ? (this.period[2] || 1024) : 0x10 << r;
                }
                // fraction of the sample the output spends high (box-filtered)
                let acc = 0;
                let remaining = ticksPerSample;
                while (remaining > 0) {
                    if (this.counter[ch] <= 0) this.counter[ch] = p;
                    const s = Math.min(remaining, this.counter[ch]);
                    acc += (ch < 3 ? this.out[ch] : (this.lfsr & 1)) * s;
                    this.counter[ch] -= s;
                    remaining -= s;
                    if (this.counter[ch] <= 0) {
                        this.counter[ch] = p;
                        if (ch < 3) this.out[ch] ^= 1;
                        else {
                            this.out[3] ^= 1;
                            if (this.out[3]) {
                                const fb = (this.noiseMode & 4) ? ((this.lfsr ^ (this.lfsr >> 1)) & 1) : (this.lfsr & 1);
                                this.lfsr = (this.lfsr >> 1) | (fb << 14);
                            }
                        }
                    }
                }
                const level = acc / ticksPerSample;
                // periods of 0/1 on tone channels act as a DC level (used for samples)
                const v = ch < 3 && this.period[ch] <= 1 ? 1 : level * 2 - 1;
                mix += v * VOL[this.vol[ch]];
            }
            out[offset + k] += mix * 0.2;
        }
    }
}
