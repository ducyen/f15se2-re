/**
 * Main-thread side of the original sound drivers: loads the player's
 * ASOUND/TSOUND/ISOUND.EXE into the AudioWorklet (src/sound/worklet.ts) and
 * forwards the game's audio_* slot calls and timer interrupt state to it.
 */
import workletUrl from '../sound/worklet.ts?worker&url';
import { SLOT } from '../sound/soundpc';
import type { WorkletMsg } from '../sound/worklet';

export type SoundDevice = 'adlib' | 'tandy' | 'speaker' | 'synth' | 'off';

export const DRIVER_FILES: Partial<Record<SoundDevice, string>> = {
    adlib: 'ASOUND.EXE',
    tandy: 'TSOUND.EXE',
    speaker: 'ISOUND.EXE',
};

export class DriverSound {
    private node: AudioWorkletNode;
    private nextId = 1;
    private pending = new Map<number, () => void>();

    private constructor(node: AudioWorkletNode) {
        this.node = node;
        node.port.onmessage = (e: MessageEvent) => {
            const m = e.data as { t: string; id?: number; msg?: string };
            if (m.t === 'done') {
                const fn = this.pending.get(m.id!);
                this.pending.delete(m.id!);
                fn?.();
            } else if (m.t === 'log') console.info('[sound]', m.msg);
            else if (m.t === 'stat') console.info('[sound] stat', JSON.stringify((m as unknown as { stat: unknown }).stat));
        };
    }

    static async create(ctx: AudioContext, dest: AudioNode, exe: Uint8Array, samples?: Uint8Array, game: 'f15' | 'f117' = 'f15'): Promise<DriverSound> {
        await ctx.audioWorklet.addModule(workletUrl);
        const node = new AudioWorkletNode(ctx, 'f15-sound-driver', { numberOfInputs: 0, outputChannelCount: [1] });
        node.connect(dest);
        const d = new DriverSound(node);
        d.post({ t: 'load', exe: exe.slice(), samples: samples?.slice(), game });
        return d;
    }

    private post(m: WorkletMsg) { this.node.port.postMessage(m); }

    setup(egame: boolean) { this.post({ t: 'setup', egame }); }
    shutdown() { this.post({ t: 'shutdown' }); }
    /** F-117A's drv_313(op, ...args). */
    f117(op: number, args: number[]) { this.post({ t: 'f117', op, args }); }
    timer(on: boolean, egame: boolean) { this.post({ t: 'timer', on, egame }); }
    call(slot: number, ...args: number[]) { this.post({ t: 'call', slot, args }); }
    key(avail: boolean) { this.post({ t: 'key', avail }); }
    /** Log the emulated PC's state (debugging). */
    stat() { this.post({ t: 'stat' }); }

    /** audio_playIntro: resolves when the driver returns (after a key, or when the tune ends). */
    intro(): Promise<void> {
        const id = this.nextId++;
        return new Promise(resolve => {
            this.pending.set(id, resolve);
            this.post({ t: 'call', slot: SLOT.playIntro, args: [], id });
        });
    }

    effect(id: number) { this.call(SLOT.playSound, id); }
    sample(n: number) { this.call(SLOT.playSample, n); }
    drone(on: boolean) { this.call(on ? SLOT.droneOn : SLOT.droneOff); }
    engine(knots: number, thrust: number) { this.call(SLOT.enginePitch, knots, thrust); }

    dispose() {
        this.node.disconnect();
        for (const fn of this.pending.values()) fn();
        this.pending.clear();
    }
}
