/**
 * Sound. The engine drone uses retroflightsim's engine loops (playback rate and
 * gain follow thrust and airspeed, as in retroflightsim's player entity). The
 * game's one-shot effects (makeSound ids from egame) are synthesised with
 * simple Web Audio voices until the original sound drivers are ported.
 */
export class Audio {
    private ctx: AudioContext | null = null;
    private engine: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
    private master: GainNode | null = null;
    private loading = false;
    enabled = true;

    /** Must be called from a user gesture. */
    async resume() {
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.master = new GainNode(this.ctx, { gain: 0.6 });
            this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') await this.ctx.resume();
        if (!this.loading) {
            this.loading = true;
            await this.loadEngine();
        }
    }

    private async loadEngine() {
        const ctx = this.ctx!;
        for (const url of ['audio/engine-loop-02.ogg', 'audio/engine-loop-01.ogg']) {
            try {
                const data = await (await fetch(url)).arrayBuffer();
                const buffer = await ctx.decodeAudioData(data);
                const src = new AudioBufferSourceNode(ctx, { buffer, loop: true });
                const gain = new GainNode(ctx, { gain: 0 });
                src.connect(gain).connect(this.master!);
                src.start();
                this.engine.push({ src, gain });
            } catch (e) {
                console.warn('engine sound unavailable', e);
            }
        }
    }

    /** audio_setEnginePitch(knots, thrust). */
    setEngine(knots: number, thrust: number, running: boolean) {
        if (!this.ctx || this.engine.length === 0) return;
        const t = this.ctx.currentTime;
        const thr = Math.max(0, Math.min(1.44, thrust / 100));
        const spd = Math.max(0, Math.min(1, knots / 900));
        const on = running && this.enabled ? 1 : 0;
        // loop 0: low turbine rumble, loop 1: high whine that rises with thrust
        const [low, high] = this.engine;
        low?.src.playbackRate.setTargetAtTime(0.5 + 0.8 * thr, t, 0.15);
        low?.gain.gain.setTargetAtTime(on * (0.15 + 0.35 * thr), t, 0.15);
        high?.src.playbackRate.setTargetAtTime(0.25 + 1.5 * (0.7 * thr + 0.3 * spd), t, 0.15);
        high?.gain.gain.setTargetAtTime(on * 0.5 * Math.max(0, thr - 0.2), t, 0.15);
    }

    /** makeSound(id, priority) from egame. */
    effect(id: number) {
        if (!this.ctx || !this.enabled) return;
        switch (id) {
            case 0: // explosion / crash
            case 2:
                this.noise(1.2, 0.9);
                break;
            case 12: // touchdown
                this.noise(0.15, 0.4);
                break;
            case 14: // engine spool-up
                this.sweep(80, 300, 0.6, 0.15);
                break;
            case 20: // stall warning
                this.tone(1200, 0.08, 0.2);
                break;
            case 28: // catapult
                this.noise(0.6, 0.5);
                break;
            case 32: // gear
                this.sweep(200, 120, 0.35, 0.2);
                break;
            case 16: // throttle cut
                this.sweep(300, 80, 0.4, 0.1);
                break;
            default:
                this.tone(800, 0.05, 0.15);
        }
    }

    private tone(freq: number, dur: number, vol: number) {
        const ctx = this.ctx!;
        const o = new OscillatorNode(ctx, { type: 'square', frequency: freq });
        const g = new GainNode(ctx, { gain: vol });
        o.connect(g).connect(this.master!);
        o.start();
        o.stop(ctx.currentTime + dur);
    }

    private sweep(f0: number, f1: number, dur: number, vol: number) {
        const ctx = this.ctx!;
        const o = new OscillatorNode(ctx, { type: 'square', frequency: f0 });
        o.frequency.linearRampToValueAtTime(f1, ctx.currentTime + dur);
        const g = new GainNode(ctx, { gain: vol });
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + dur);
        o.connect(g).connect(this.master!);
        o.start();
        o.stop(ctx.currentTime + dur);
    }

    private noise(dur: number, vol: number) {
        const ctx = this.ctx!;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = new AudioBufferSourceNode(ctx, { buffer: buf });
        const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900 });
        const g = new GainNode(ctx, { gain: vol });
        src.connect(f).connect(g).connect(this.master!);
        src.start();
    }
}
