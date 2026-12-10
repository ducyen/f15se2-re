/**
 * VGAME's timer interrupt (assembly at 1c89 in the original), run by the host
 * instead of the PC's timer. The original reprograms the PIT to the VGA
 * refresh (measured at start-up against the retrace), so the game's tick is
 * ~70 Hz; each tick:
 *   - releases the frame sync flag (byte_262a, waited on before drawing the sky),
 *   - counts word_2646 / word_2648 and timerTick (waitFrameSync's clock),
 *   - steps the MGRAPHIC colour cycle (slot 0x2f) and, 6 ticks in 7, the
 *     sound driver.
 */
import { gfx } from '../c/gfx';
import { D, mem } from './vgdata.generated';

export const TICK_HZ = 70;
/** byte_262a+0x21: the 1-in-7 count of the sound driver tick. */
const SUBTICK = 0x264b;

export function timerTick(): void {
    D.byte_262a = 0;
    D.word_2646 = D.word_2646 + 1;
    mem.setI16(0x2648, mem.i16(0x2648) + 1);
    D.timerTick = (D.timerTick + 1) & 0xff;
    gfx.dacCycle();
    let s = mem.u8at(SUBTICK) + 1;
    if (s >= 7) s = 0; // the other 6: the sound driver's tick (F5)
    mem.setU8(SUBTICK, s);
}

/** waitFrameSync's loop: tick until timerTick reaches target. */
export function tickUntil(target: number): void {
    for (let n = 0; D.timerTick !== (target & 0xff) && n < 256; n++) timerTick();
}

/** `while (byte_262a);`: the next tick. */
export function waitTick(): void {
    if (D.byte_262a) timerTick();
}
