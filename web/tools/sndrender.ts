/**
 * Render a sound driver offline to a WAV file.
 * Usage: npx tsx tools/sndrender.ts <DRIVER.EXE> <out.wav> [intro|effects|sound:<id>] [seconds]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SLOT, SoundPC } from '../src/sound/soundpc';

const [file, outFile, what = 'intro', secs = '20'] = process.argv.slice(2);
const RATE = 44100;
const pc = new SoundPC(RATE);
pc.onLog = m => console.log(m);
let dgtl: Uint8Array | undefined;
try { dgtl = readFileSync(join(dirname(file), 'F15DGTL.BIN')); } catch { /* optional */ }
const { samplesSeg } = pc.load(readFileSync(file), dgtl);
const total = Math.floor(Number(secs) * RATE);
const pcm = new Float32Array(total);
const block = new Float32Array(128);
let done = 0;
const t0 = performance.now();
const step = (until: number) => {
    while (done < until && done < total) {
        pc.render(block);
        pcm.set(block.subarray(0, Math.min(128, total - done)), done);
        done += 128;
    }
};
const at = (s: number) => Math.floor(s * RATE);

if (what === 'intro') {
    pc.call(SLOT.shutdown); pc.call(SLOT.setup, [0, 0]);
    pc.setGameTimer(true, false);
    pc.call(SLOT.playIntro, [], 1);
    pc.onCallDone = (id, ax) => console.log(`call ${id} done ax=${ax.toString(16)} at ${(done / RATE).toFixed(2)}s`);
    step(at(Number(secs) - 3));
    console.log('key pressed');
    pc.keyAvail = true;
    step(total);
} else {
    pc.call(SLOT.shutdown); pc.call(SLOT.setup, [samplesSeg, dgtl?.length ?? 0]);
    pc.setGameTimer(true, true);
    step(at(0.5));
    if (what.startsWith('sound:')) {
        pc.call(SLOT.playSound, [Number(what.slice(6))]);
        step(total);
    } else if (what.startsWith('sample:')) {
        pc.call(SLOT.playSample, [Number(what.slice(7))]);
        step(total);
    } else {
        pc.call(SLOT.droneOn);
        for (let k = 0; k < 8; k++) { pc.call(SLOT.enginePitch, [200 + k * 50, 50 + k * 10]); step(at(1 + k * 0.5)); }
        const ids = [0, 2, 4, 6, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 34];
        let t = 5;
        for (const id of ids) { pc.call(SLOT.playSound, [id]); step(at(t)); t += 1.5; }
        pc.call(SLOT.droneOff);
        for (const n of [0, 2, 4]) { pc.call(SLOT.playSample, [n]); step(at(t)); t += 2.5; }
        step(total);
    }
}
console.log(`rendered ${secs}s in ${((performance.now() - t0) / 1000).toFixed(2)}s, opl=${pc.hasOpl} sn=${pc.hasSn}`);
let peak = 0;
for (const v of pcm) peak = Math.max(peak, Math.abs(v));
console.log('peak', peak.toFixed(3));

const buf = Buffer.alloc(44 + total * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + total * 2, 4); buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(total * 2, 40);
for (let i = 0; i < total; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), 44 + i * 2);
writeFileSync(outFile, buf);
