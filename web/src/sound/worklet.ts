/**
 * AudioWorklet processor: runs the sound driver's "PC" (soundpc.ts) on the
 * audio thread, so the driver's timer interrupt is paced by the samples.
 */
import { F117_ENTRY, PROFILE_F117, PROFILE_F15, SLOT, SoundPC } from './soundpc';

declare const sampleRate: number;
declare class AudioWorkletProcessor {
    readonly port: MessagePort;
}
declare function registerProcessor(name: string, ctor: unknown): void;

export type WorkletMsg =
    | { t: 'load'; exe: Uint8Array; samples?: Uint8Array; game?: 'f15' | 'f117' }
    /** F-117A: drv_313(op, ...args); for op 0x28 (the speech data) the segment becomes the samples' */
    | { t: 'f117'; op: number; args: number[] }
    | { t: 'setup'; egame: boolean }
    | { t: 'shutdown' }
    | { t: 'call'; slot: number; args: number[]; id?: number }
    | { t: 'timer'; on: boolean; egame: boolean }
    | { t: 'key'; avail: boolean }
    | { t: 'stat' };

class DriverProcessor extends AudioWorkletProcessor {
    private pc: SoundPC | null = null;
    private samplesSize = 0;
    private samplesSeg = 0;
    private game: 'f15' | 'f117' = 'f15';

    constructor() {
        super();
        this.port.onmessage = (e: MessageEvent<WorkletMsg>) => this.onMessage(e.data);
    }

    private onMessage(m: WorkletMsg) {
        if (m.t === 'load') {
            const pc = new SoundPC(sampleRate);
            pc.onLog = msg => this.port.postMessage({ t: 'log', msg });
            pc.onCallDone = (id, ax) => this.port.postMessage({ t: 'done', id, ax });
            this.game = m.game ?? 'f15';
            const r = pc.load(m.exe, m.samples, this.game === 'f117' ? PROFILE_F117 : PROFILE_F15);
            this.samplesSeg = r.samplesSeg;
            this.samplesSize = m.samples?.length ?? 0;
            this.pc = pc;
            return;
        }
        const pc = this.pc;
        if (!pc) {
            if (m.t === 'call' && m.id !== undefined) this.port.postMessage({ t: 'done', id: m.id, ax: 0 });
            return;
        }
        switch (m.t) {
            case 'setup':
                if (this.game === 'f117') pc.call(F117_ENTRY.setup, [0]);
                else pc.call(SLOT.setup, m.egame ? [this.samplesSeg, this.samplesSize] : [0, 0]);
                break;
            case 'shutdown': pc.call(this.game === 'f117' ? F117_ENTRY.shutdown : SLOT.shutdown); break;
            case 'f117': {
                const args = m.args.slice();
                if (m.op === 0x28 && args[0]) args[0] = this.samplesSize ? this.samplesSeg : 0;
                pc.call(F117_ENTRY.command, [m.op, ...args]);
                break;
            }
            case 'call': pc.call(m.slot, m.args, m.id); break;
            case 'timer': pc.setGameTimer(m.on, m.egame); break;
            case 'key': pc.keyAvail = m.avail; break;
            case 'stat': this.port.postMessage({ t: 'stat', stat: pc.stat() }); break;
        }
    }

    process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
        const out = outputs[0];
        if (!out || !out[0]) return true;
        if (this.pc) {
            this.pc.render(out[0]);
            for (let c = 1; c < out.length; c++) out[c].set(out[0]);
        }
        return true;
    }
}

registerProcessor('f15-sound-driver', DriverProcessor);
