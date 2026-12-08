/**
 * The sound driver behind EGAME's audio_* slots.
 *
 * - Voice cues (audio_playSample) are the original digitised samples in the
 *   player's F15DGTL.BIN: unsigned 8-bit PCM, four clips that each fade in from
 *   and out to 0. playVoiceCue passes a byte offset into a word table (0, 2, 4),
 *   so cue n is clip n / 2. The clip ends are EGAME's voiceCueThresholds.
 *   The drivers play them at about 7.2 kHz (PIT reload A5h). By default the
 *   clips are played here as PCM even with a driver: ASOUND plays them through
 *   an OPL2 carrier tuned to 0x3FF/block 7/x8, 48 Hz off the chip rate, so the
 *   voice comes out amplitude-modulated by a ~97 Hz buzz (voiceFromDriver = true
 *   keeps that).
 * - With device 'adlib', 'tandy' or 'speaker' the calls go to the player's own
 *   driver (ASOUND/TSOUND/ISOUND.EXE) running in an emulated PC (driverSound.ts);
 *   that is the original music and effects. Everything below is the 'synth'
 *   fallback.
 * - Sound effects (audio_playSound ids) are synthesised with Web Audio. The
 *   ids, from their call sites in egame:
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
import type { GameFiles } from '../data/gameFiles';
import type { AudioSink } from '../egame/host';
import { DRIVER_FILES, DriverSound, type SoundDevice } from './driverSound';

/** 1193182 / 0xA5: the drivers' sample clock. */
const VOICE_RATE = 7231;
/** Engine loop level under a driver's effects (see updateEngine). */
const DRIVER_LOOP_GAIN = 0.15;
/**
 * Output level of each driver. The OPL2 emulation is quiet: one AdLib voice peaks
 * at about 0.2 and the intro tune at 0.14, so its effects (the gun, the missile
 * approach beep) were hard to hear at the old level. A limiter after the master
 * gain catches the loudest explosions.
 */
const DRIVER_GAIN: Partial<Record<SoundDevice, number>> = { adlib: 3, tandy: 1.5, speaker: 1 };
const MASTER_GAIN = 0.6;
const VOICE_ENDS = [0x31f3, 0x4796, 0x5c92];

export class GameAudio implements AudioSink {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private driverGain: GainNode | null = null;
    private volumeLevel = 1;
    private engineLoops: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
    private voices: AudioBuffer[] = [];
    private voice: AudioBufferSourceNode | null = null;
    private droneOn = false;
    private knots = 0;
    private thrust = 0;
    private noiseBuf: AudioBuffer | null = null;
    private driver: DriverSound | null = null;
    private driverDevice: SoundDevice | null = null;
    device: SoundDevice = 'synth';
    /**
     * Mix the recorded engine loops in with a driver too: ASOUND and TSOUND set
     * their engine channel 40 dB or more below the effects, so it is barely audible.
     */
    engineLoop = true;
    /** Play voice cues through the driver (the original sound) instead of as PCM. */
    voiceFromDriver = false;
    private analyser: AnalyserNode | null = null;

    /** Log the driver's state (debugging). */
    driverStat() { this.driver?.stat(); }

    /** Current output peak (debugging: f15audio().peak() in the console). */
    peak(): number {
        if (!this.analyser) return 0;
        const d = new Float32Array(this.analyser.fftSize);
        this.analyser.getFloatTimeDomainData(d);
        return d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    }
    enabled = true;

    get pcSpeaker() { return this.driver !== null && this.device === 'speaker'; }

    /** Start audio with the chosen device; must be called from a user gesture. */
    async start(files: GameFiles, device: SoundDevice) {
        const voice = files.has('F15DGTL.BIN') ? files.get('F15DGTL.BIN') : undefined;
        const driverFile = DRIVER_FILES[device];
        this.device = driverFile && files.has(driverFile) ? device : device === 'off' ? 'off' : 'synth';
        this.enabled = this.device !== 'off';
        await this.resume(voice);
        if (this.driverDevice !== this.device) {
            this.driver?.dispose();
            this.driver = null;
            this.driverDevice = null;
            if (driverFile && this.device === device) {
                try {
                    this.driverGain?.disconnect();
                    this.driverGain = new GainNode(this.ctx!, { gain: DRIVER_GAIN[device] ?? 1 });
                    this.driverGain.connect(this.master!);
                    this.driver = await DriverSound.create(this.ctx!, this.driverGain, files.get(driverFile), voice);
                    this.driverDevice = device;
                } catch (e) {
                    console.warn('sound driver unavailable, using synthesised sound', e);
                    this.device = 'synth';
                }
            }
        }
    }

    /** Overall volume (1 = normal); takes effect at once. */
    setVolume(v: number) {
        this.volumeLevel = v;
        if (this.master && this.ctx) this.master.gain.setTargetAtTime(MASTER_GAIN * v, this.ctx.currentTime, 0.02);
    }

    /** Start audio; must be called from a user gesture. */
    async resume(voiceFile?: Uint8Array) {
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.master = new GainNode(this.ctx, { gain: MASTER_GAIN * this.volumeLevel });
            const limiter = new DynamicsCompressorNode(this.ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
            this.master.connect(limiter).connect(this.ctx.destination);
            this.analyser = new AnalyserNode(this.ctx, { fftSize: 2048 });
            this.master.connect(this.analyser);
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
    setup(egame: boolean) { this.driver?.setup(egame); }
    shutdown() { this.driver?.shutdown(); }
    timer(on: boolean, egame: boolean) { this.driver?.timer(on, egame); }
    intro() { return this.driver ? this.driver.intro() : Promise.resolve(); }
    keyWaiting(avail: boolean) { this.driver?.key(avail); }

    drone(on: boolean) {
        if (this.driver) { this.driver.drone(on); if (!this.engineLoop) return; }
        if (on === this.droneOn) return;
        this.droneOn = on;
        this.updateEngine();
    }

    engine(knots: number, thrust: number) {
        if (this.driver) { this.driver.engine(knots, thrust); if (!this.engineLoop) return; }
        this.knots = knots;
        this.thrust = thrust;
        this.updateEngine();
    }

    /** Silence everything that keeps playing (the engine drone) when a mission ends. */
    stop() {
        this.driver?.drone(false);
        this.droneOn = false;
        this.updateEngine();
        this.voice?.stop();
        this.voice = null;
    }

    sample(n: number) {
        if (this.driver && this.voiceFromDriver) { this.driver.sample(n); return; }
        const buf = this.voices[n >> 1];
        if (!this.ctx || !this.enabled || !buf) return;
        this.voice?.stop();
        const src = new AudioBufferSourceNode(this.ctx, { buffer: buf });
        src.connect(new GainNode(this.ctx, { gain: 0.9 })).connect(this.master!);
        src.start();
        this.voice = src;
    }

    effect(id: number) {
        if (this.driver) { this.driver.effect(id); return; }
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
        // With a driver the loops are only a bed under its effects: at full gain they were
        // ~4x louder than a radar missile launch and ~12x the enemy launch warning, which
        // hid them. The drivers' own engine channel is 40 dB below the effects.
        const on = this.droneOn && this.enabled ? (this.driver ? DRIVER_LOOP_GAIN : 1) : 0;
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
