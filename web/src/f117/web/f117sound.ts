/**
 * F-117A's sound: the player's own driver overlay (ASOUND.117 for AdLib, ISOUND.117 for
 * the PC speaker) running in the emulated PC of src/sound, with SPEECH.117 as its
 * digitised speech. VGAME talks to it through drv_313 (the driver's command entry) and
 * its timer interrupt (vgext's sound sink); F117.COM's call of the setup entry is made
 * here when the driver is loaded.
 */
import type { GameFiles } from '../../data/gameFiles';
import { DriverSound } from '../../audio/driverSound';
import type { F117SoundSink } from '../vgext';

export type F117SoundDevice = 'adlib' | 'speaker' | 'off';

const DRIVER: Record<Exclude<F117SoundDevice, 'off'>, string> = { adlib: 'ASOUND.117', speaker: 'ISOUND.117' };
/** The OPL2 emulation is quiet (see audio.ts); the speaker is not. */
const GAIN: Record<Exclude<F117SoundDevice, 'off'>, number> = { adlib: 3, speaker: 1 };

export class F117Sound implements F117SoundSink {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private driver: DriverSound | null = null;
    private loaded: F117SoundDevice | null = null;
    private volume = 1;
    private analyser: AnalyserNode | null = null;

    /** Debugging (f117audio in the console): the output's current peak, the driver's state. */
    peak(): number {
        if (!this.analyser) return 0;
        const d = new Float32Array(this.analyser.fftSize);
        this.analyser.getFloatTimeDomainData(d);
        return d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    }
    stat() { this.driver?.stat(); }

    /** Start (from a user gesture) with the chosen device; 'off' or a missing driver file: silence. */
    async start(files: GameFiles, device: F117SoundDevice): Promise<void> {
        if (device === this.loaded) {
            if (this.ctx?.state === 'suspended') await this.ctx.resume();
            return;
        }
        this.driver?.dispose();
        this.driver = null;
        this.loaded = device;
        if (device === 'off' || !files.has(DRIVER[device])) return;
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.master = new GainNode(this.ctx, { gain: 0.6 * this.volume });
            const limiter = new DynamicsCompressorNode(this.ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
            this.master.connect(limiter).connect(this.ctx.destination);
            this.analyser = new AnalyserNode(this.ctx, { fftSize: 2048 });
            this.master.connect(this.analyser);
        }
        if (this.ctx.state === 'suspended') await this.ctx.resume();
        const gain = new GainNode(this.ctx, { gain: GAIN[device] });
        gain.connect(this.master!);
        try {
            const speech = files.has('SPEECH.117') ? files.get('SPEECH.117') : undefined;
            this.driver = await DriverSound.create(this.ctx, gain, files.get(DRIVER[device]), speech, 'f117');
            this.driver.setup(false);
        } catch (e) {
            console.warn('F-117A sound driver unavailable', e);
            this.driver = null;
        }
    }

    setVolume(v: number) {
        this.volume = v;
        if (this.master && this.ctx) this.master.gain.setTargetAtTime(0.6 * v, this.ctx.currentTime, 0.02);
    }

    // ---- F117SoundSink
    command(op: number, args: number[]) { this.driver?.f117(op, args); }
    timer(on: boolean) { this.driver?.timer(on, true); }
}
