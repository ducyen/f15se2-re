/**
 * Cockpit and HUD overlay, drawn into the 320x200 indexed page.
 *
 * The cockpit art is the original 256PIT.PIC (rows 96..199) and the side/rear
 * frames. Throttle and fuel bars use the exact rectangles from egflight.c
 * (UpdateThrottleState, drawFuelGauge). The head-up display itself is a
 * simplified stand-in until eghudr.c is ported.
 */
import type { FlightSim } from '../sim/flight';
import { ViewMode } from '../sim/flight';
import { Screen2D } from './screen2d';

const HUD = 0x0a; // bright green
const HUD_DIM = 0x02;

export class Cockpit {
    readonly screen = new Screen2D();
    message = '';
    private messageTimer = 0;

    constructor(private readonly pics: Partial<Record<'pit' | 'left' | 'right' | 'rear', Uint8Array>>) {}

    showMessage(text: string, frames: number) {
        this.message = text;
        this.messageTimer = frames;
    }

    tick() {
        if (this.messageTimer > 0 && --this.messageTimer === 0) this.message = '';
    }

    /** 3D viewport height for the current view (g_pageFront[8] + 1). */
    static viewportRows(mode: ViewMode): number {
        return mode === ViewMode.Cockpit || mode === ViewMode.Left || mode === ViewMode.Right || mode === ViewMode.Rear ? 97 : 200;
    }

    draw(sim: FlightSim, paused: boolean) {
        const s = this.screen;
        s.clear();
        const mode = sim.viewMode;
        const pic = mode === ViewMode.Cockpit ? this.pics.pit
            : mode === ViewMode.Left ? this.pics.left
            : mode === ViewMode.Right ? this.pics.right
            : mode === ViewMode.Rear ? this.pics.rear : undefined;
        if (pic) s.blit(pic, 97, 199);

        if (mode === ViewMode.Cockpit) {
            // UpdateThrottleState
            s.fillRect(212, 127, 222, 175, 0);
            s.fillRect(212, 175 - Math.trunc(sim.setThrust / 3), 222, 175, 0x0c);
            if (sim.setThrust > 100) s.fillRect(212, 175 - Math.trunc(sim.setThrust / 3), 222, 142, 0x0e);
            // drawFuelGauge
            s.fillRect(5, 109, 10, 152, 0);
            s.fillRect(5, 152 - Math.trunc(sim.fuelRemaining / 250), 10, 152, sim.fuelRemaining > 2000 ? 2 : 14);
            this.drawHud(sim);
            this.drawStatus(sim);
        } else if (mode === ViewMode.Forward) {
            this.drawHud(sim);
            this.drawStatus(sim);
        }
        if (this.message) {
            const w = s.textWidth(this.message, 0);
            s.text(this.message, 160 - (w >> 1), mode === ViewMode.Cockpit ? 88 : 190, 0x0f, 0);
        }
        if (paused) s.text('PAUSED', 160 - (s.textWidth('PAUSED', 1) >> 1), 40, 0x0f, 1);
        if (sim.crashed) s.text('CRASHED - Alt-Q', 160 - (s.textWidth('CRASHED - Alt-Q', 1) >> 1), 30, 0x0c, 1);
    }

    private drawHud(sim: FlightSim) {
        const s = this.screen;
        const cy = sim.viewMode === ViewMode.Cockpit ? 56 : 100;
        // speed and altitude boxes
        const kts = String(sim.knots);
        s.text(kts, 96 - s.textWidth(kts, 0), cy - 2, HUD, 0);
        s.text(String(Math.max(0, sim.altitude)), 226, cy - 2, HUD, 0);
        s.line(98, cy - 4, 98, cy + 4, HUD_DIM);
        s.line(222, cy - 4, 222, cy + 4, HUD_DIM);
        // boresight
        s.line(156, cy, 158, cy, HUD);
        s.line(161, cy, 163, cy, HUD);
        s.pset(159, cy - 1, HUD);
        s.pset(160, cy - 1, HUD);
        // heading tape
        const hdg = (((sim.ourHead & 0xffff) * 360) / 65536 + 360) % 360;
        for (let d = -20; d <= 20; d += 5) {
            const a = Math.round(hdg / 5) * 5 + d;
            const x = Math.round(160 + (a - hdg) * 2.4);
            if (x < 110 || x > 210) continue;
            const deg = ((a % 360) + 360) % 360;
            s.line(x, 6, x, deg % 10 === 0 ? 9 : 7, HUD);
            if (deg % 10 === 0) {
                const label = String(deg / 10).padStart(2, '0');
                s.text(label, x - (s.textWidth(label, 0) >> 1), 11, HUD, 0);
            }
        }
        s.pset(160, 5, 0x0f);
        // pitch ladder: one rung per 10 degrees, rolled with the aircraft
        const roll = (sim.ourRoll / 32768) * Math.PI;
        const pitchDeg = (sim.ourPitch / 32768) * 180;
        const cr = Math.cos(roll), sr = Math.sin(roll);
        for (let p = -90; p <= 90; p += 10) {
            const off = (p - pitchDeg) * 4.3; // ~ 256 px per radian at 320x200
            if (Math.abs(off) > 45) continue;
            const half = p === 0 ? 36 : 14;
            const gap = p === 0 ? 0 : 6;
            for (const side of [-1, 1]) {
                const x0 = side * gap, x1 = side * half;
                const px = (x: number) => 160 + x * cr + off * sr;
                const py = (x: number) => cy - off * cr * 0.75 + x * sr * 0.75;
                s.line(px(x0), py(x0), px(x1), py(x1), p < 0 ? HUD_DIM : HUD);
            }
        }
        s.text(sim.geeString, 100, cy + 28, HUD, 0);
    }

    private drawStatus(sim: FlightSim) {
        const s = this.screen;
        const flags = `${sim.gearDown ? 'GEAR' : '    '} ${sim.brakes ? 'BRAKES' : ''}`;
        const y = sim.viewMode === ViewMode.Cockpit ? 89 : 192;
        s.text(flags.trim(), 4, y, 0x0e, 0);
        const thr = sim.setThrust > 100 ? 'AFTERBURNER' : `THR ${sim.setThrust}`;
        s.text(thr, 316 - s.textWidth(thr, 0), y, 0x0e, 0);
    }
}
