/**
 * The sound driver behind EGAME's audio_* slots.
 *
 * - Voice cues (audio_playSample) are the original digitised samples in the
 *   player's F15DGTL.BIN: unsigned 8-bit PCM, four clips that each fade in from
 *   and out to 0. playVoiceCue passes a byte offset into a word table (0, 2, 4),
 *   so cue n is clip n / 2. The clip ends are EGAME's voiceCueThresholds.
 * - Sound effects (audio_playSound ids) are synthesised with Web Audio; the
 *   original drivers (NSOUND/ASOUND/TSOUND) are not ported. The ids, from their
 *   call sites in egame:
 *     0 large explosion (ground target destroyed, crash, bomb damage)
 *     2 explosion (aircraft destroyed, missile hit, ejection)
 *     4 gun burst            6 enemy missile launch      10 missile approach beep
 *    12 touchdown           14 engine start             16 throttle cut
 *    18 radar missile launch 24 IR missile launch       20 stall warning
 *    22 chaff / flare       28 catapult                 32 landing gear
 *    34 ejection seat
 * - The engine drone uses two engine loops whose rate and gain follow thrust
 *   and airspeed (audio_setEnginePitch), switched by audio_engineDroneOn/Off.
 */
import type { AudioSink } from '../egame/host';

const VOICE_RATE = 8000;
const VOICE_ENDS = [0x31f3, 0x4796, 0x5c92];

export class GameAudio implements AudioSink {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private engineLoops: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
    private voices: AudioBuffer[] = [];
    private voice: AudioBufferSourceNode | null = null;
    private droneOn = false;
    private knots = 0;
    private thrust = 0;
    private noiseBuf: AudioBuffer | null = null;
    enabled = true;

    /** Start audio; must be called from a user gesture. */
    async resume(voiceFile?: Uint8Array) {
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.master = new GainNode(this.ctx, { gain: 0.6 });
            this.master.connect(this.ctx.destination);
            const n = this.ctx.sampleRate * 2;
            this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
            const d = this.noiseBuf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            void this.loadEngine();
        }
        if (voiceFile && this.voices.length === 0) this.loadVoices(voiceFile);
        if (this.ctx.state === 'suspended') await this.ctx.resume();
    }

    private loadVoices(file: Uint8Array) {
        const ctx = this.ctx!;
        const bounds = [0, ...VOICE_ENDS.filter(e => e < file.length), file.length];
        for (let i = 0; i + 1 < bounds.length; i++) {
            const clip = file.subarray(bounds[i], bounds[i + 1]);
            const buf = ctx.createBuffer(1, clip.length, VOICE_RATE);
            const d = buf.getChannelData(0);
            for (let k = 0; k < clip.length; k++) d[k] = (clip[k] - 0x80) / 128;
            this.voices.push(buf);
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
                this.engineLoops.push({ src, gain });
            } catch (e) {
                console.warn('engine sound unavailable', e);
            }
        }
        this.updateEngine();
    }

    // ---------------------------------------------------------------- AudioSink
    drone(on: boolean) {
        if (on === this.droneOn) return;
        this.droneOn = on;
        this.updateEngine();
    }

    engine(knots: number, thrust: number) {
        this.knots = knots;
        this.thrust = thrust;
        this.updateEngine();
    }

    /** Silence everything that keeps playing (the engine drone) when a mission ends. */
    stop() {
        this.droneOn = false;
        this.updateEngine();
        this.voice?.stop();
        this.voice = null;
    }

    sample(n: number) {
        const buf = this.voices[n >> 1];
        if (!this.ctx || !this.enabled || !buf) return;
        this.voice?.stop();
        const src = new AudioBufferSourceNode(this.ctx, { buffer: buf });
        src.connect(new GainNode(this.ctx, { gain: 0.9 })).connect(this.master!);
        src.start();
        this.voice = src;
    }

    effect(id: number) {
        if (!this.ctx || !this.enabled) return;
        switch (id) {
            case 0: // large explosion
                this.noise(1.6, 0.9, 500, 120);
                break;
            case 2: // explosion
                this.noise(0.9, 0.7, 1200, 200);
                break;
            case 4: // gun burst
                for (let i = 0; i < 6; i++) this.noise(0.035, 0.45, 3000, 1500, i * 0.05);
                break;
            case 6: // enemy launch: two-tone alarm
                for (let i = 0; i < 4; i++) this.tone(i & 1 ? 600 : 900, 0.12, 0.12, i * 0.13);
                break;
            case 10: // missile approach beep
                this.tone(1500, 0.05, 0.1);
                break;
            case 12: // touchdown
                this.noise(0.2, 0.5, 250, 100);
                break;
            case 14: // engine start
                this.sweep(60, 400, 1.2, 0.12);
                break;
            case 16: // throttle cut
                this.sweep(300, 80, 0.4, 0.08);
                break;
            case 18: // radar-guided missile launch
                this.noise(1.2, 0.6, 2500, 300);
                break;
            case 24: // IR missile launch
                this.noise(0.8, 0.55, 3500, 600);
                break;
            case 20: // stall warning
                this.tone(1200, 0.08, 0.12);
                break;
            case 22: // chaff / flare
                this.noise(0.12, 0.5, 4000, 2000);
                break;
            case 28: // catapult
                this.noise(1.0, 0.5, 300, 1500);
                break;
            case 32: // landing gear
                this.sweep(200, 120, 0.5, 0.12);
                this.noise(0.1, 0.3, 400, 400, 0.45);
                break;
            case 34: // ejection seat
                this.noise(0.6, 0.7, 2000, 400);
                break;
            default:
                this.tone(800, 0.05, 0.1);
        }
    }

    // ---------------------------------------------------------------- voices
    private updateEngine() {
        if (!this.ctx || this.engineLoops.length === 0) return;
        const t = this.ctx.currentTime;
        const thr = Math.max(0, Math.min(1.44, this.thrust / 100));
        const spd = Math.max(0, Math.min(1, this.knots / 900));
        const on = this.droneOn && this.enabled ? 1 : 0;
        // loop 0: low turbine rumble, loop 1: high whine that rises with thrust
        const [low, high] = this.engineLoops;
        low?.src.playbackRate.setTargetAtTime(0.5 + 0.8 * thr, t, 0.15);
        low?.gain.gain.setTargetAtTime(on * (0.12 + 0.3 * thr), t, 0.15);
        high?.src.playbackRate.setTargetAtTime(0.25 + 1.5 * (0.7 * thr + 0.3 * spd), t, 0.15);
        high?.gain.gain.setTargetAtTime(on * 0.4 * Math.max(0, thr - 0.2), t, 0.15);
    }

    private tone(freq: number, dur: number, vol: number, delay = 0) {
        const ctx = this.ctx!, t = ctx.currentTime + delay;
        const o = new OscillatorNode(ctx, { type: 'square', frequency: freq });
        const g = new GainNode(ctx, { gain: vol });
        o.connect(g).connect(this.master!);
        o.start(t);
        o.stop(t + dur);
    }

    private sweep(f0: number, f1: number, dur: number, vol: number) {
        const ctx = this.ctx!, t = ctx.currentTime;
        const o = new OscillatorNode(ctx, { type: 'square', frequency: f0 });
        o.frequency.linearRampToValueAtTime(f1, t + dur);
        const g = new GainNode(ctx, { gain: vol });
        g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(g).connect(this.master!);
        o.start(t);
        o.stop(t + dur);
    }

    /** Filtered noise with a decaying envelope; the filter moves from f0 to f1. */
    private noise(dur: number, vol: number, f0: number, f1: number, delay = 0) {
        const ctx = this.ctx!, t = ctx.currentTime + delay;
        const src = new AudioBufferSourceNode(ctx, { buffer: this.noiseBuf! });
        const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: f0 });
        f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        const g = new GainNode(ctx, { gain: vol });
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f).connect(g).connect(this.master!);
        src.start(t, Math.random());
        src.stop(t + dur);
    }
}
