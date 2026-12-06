import { describe, expect, it } from 'vitest';
import { FlightSim } from '../src/sim/flight';
import { sine, cosine, computeBearing, fixedMulQ14 } from '../src/sim/fixed';

const events = { message() {}, sound() {}, engine() {}, crash() {} };
const bases = [{ name: 'Home', mapX: 0x4000, mapY: 0x4000, flags: 0x401 }];

describe('fixed math', () => {
    it('sine table', () => {
        expect(sine(0)).toBe(0);
        expect(sine(0x4000)).toBeGreaterThan(32700);
        expect(cosine(0)).toBeGreaterThan(32700);
        expect(fixedMulQ14(0x4000, 100)).toBe(50);
    });
    it('bearing', () => {
        expect(computeBearing(0, 10)).toBe(0);
        expect(computeBearing(10, 0)).toBe(0x4000);
        expect(Math.abs(computeBearing(10, 10) - 0x2000)).toBeLessThan(0x100);
    });
});

describe('flight model', () => {
    it('airborne start holds altitude and speed', () => {
        const sim = new FlightSim(bases, events);
        sim.start(0, 3, true);
        for (let i = 0; i < 150; i++) sim.frame({ rawRoll: 0x80, rawPitch: 0x80 });
        expect(sim.crashed).toBe(false);
        expect(sim.knots).toBeGreaterThan(200);
        expect(sim.altitude).toBeGreaterThan(1000);
    });
    it('right stick banks right and turns right', () => {
        const sim = new FlightSim(bases, events);
        sim.start(0, 3, true);
        const h0 = sim.ourHead;
        for (let i = 0; i < 10; i++) sim.frame({ rawRoll: 0x80 + 0x5a, rawPitch: 0x80 });
        expect(sim.ourRoll).toBeGreaterThan(0);
        for (let i = 0; i < 30; i++) sim.frame({ rawRoll: 0x80, rawPitch: 0x80 });
        const dh = ((sim.ourHead - h0) << 16) >> 16;
        expect(dh).toBeGreaterThan(0);
    });
    it('down arrow pulls the nose up', () => {
        const sim = new FlightSim(bases, events);
        sim.start(0, 3, true);
        for (let i = 0; i < 10; i++) sim.frame({ rawRoll: 0x80, rawPitch: 0x80 + 0x5a });
        expect(sim.ourPitch).toBeGreaterThan(0);
    });
    it('takes off from the runway with afterburner', () => {
        const sim = new FlightSim(bases, events);
        sim.start(0, 3, false);
        sim.afterburner();
        let maxAlt = 0;
        for (let i = 0; i < 15 * 60; i++) {
            const pull = sim.knots > 160 && sim.ourPitch < 0x600 ? 0x80 + 0x5a : 0x80;
            sim.frame({ rawRoll: 0x80, rawPitch: pull });
            maxAlt = Math.max(maxAlt, sim.altitude);
        }
        expect(sim.crashed).toBe(false);
        expect(maxAlt).toBeGreaterThan(500);
    });
});
