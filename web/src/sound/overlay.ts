/**
 * Loads a MicroProse driver overlay (an MZ executable with the overlay header
 * at the start of its image) into the 8086's memory, as DOS INT 21h/4B03 does,
 * and reads its jump table.
 */
import type { Cpu8086 } from './cpu8086';

export interface LoadedOverlay {
    /** Load segment of the image. */
    base: number;
    /** Segment of the driver code (overlay header word 18h after relocation). */
    codeSeg: number;
    /** Slot number of the first jump entry (0x64 for sound). */
    firstSlot: number;
    /** Jump table: entry offsets in codeSeg. */
    entries: number[];
    /** Description string from the header. */
    name: string;
    /** Size of the loaded image in bytes. */
    size: number;
}

export function loadOverlay(cpu: Cpu8086, exe: Uint8Array, base: number): LoadedOverlay {
    const w = (o: number) => exe[o] | (exe[o + 1] << 8);
    if (w(0) !== 0x5a4d) throw new Error('not an MZ executable');
    const lastPage = w(2), pages = w(4);
    const fileSize = lastPage ? (pages - 1) * 512 + lastPage : pages * 512;
    const hdr = w(8) * 16;
    const image = exe.subarray(hdr, Math.min(fileSize, exe.length));
    cpu.mem.set(image, base * 16);
    const nReloc = w(6), relocOff = w(0x18);
    for (let i = 0; i < nReloc; i++) {
        const off = w(relocOff + i * 4), seg = w(relocOff + i * 4 + 2);
        const v = cpu.rw(base + seg, off);
        cpu.ww(base + seg, off, (v + base) & 0xffff);
    }
    const codeSeg = cpu.rw(base, 0x18);
    const firstSlot = cpu.rw(base, 0x1c);
    const count = cpu.rw(base, 0x22);
    const entries: number[] = [];
    for (let i = 0; i < count; i++) entries.push(cpu.rw(base, 0x24 + i * 2));
    let name = '';
    for (let i = 0; i < 0x18; i++) {
        const c = cpu.rb(base, i);
        if (c >= 0x20 && c < 0x7f) name += String.fromCharCode(c);
    }
    return { base, codeSeg, firstSlot, entries, name: name.trim(), size: image.length };
}
