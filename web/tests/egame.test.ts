/**
 * Headless runs of the translated START mission generator and EGAME loop on
 * the player's own game files (F15_DATA_DIR in web/.env.local). Skipped when
 * the files are not available.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { GameFiles } from '../src/data/gameFiles';
import { THEATERS } from '../src/data/gameFiles';
import { bootMission } from '../src/egame/boot';
import { D } from '../src/egame/egdata.generated';
import { gameMainLoopStep } from '../src/egame/egsys';
import { egAdvanceFrameTick } from '../src/egame/egtick';
import { host } from '../src/egame/host';
import { D as SD } from '../src/start/stdata.generated';
import { loadGameFiles } from './headless';

let files: GameFiles | null = null;
beforeAll(async () => {
    files = await loadGameFiles();
});

function step(n: number) {
    for (let i = 0; i < n; i++) {
        egAdvanceFrameTick();
        egAdvanceFrameTick();
        if (!gameMainLoopStep()) return false;
    }
    return true;
}

const theater = THEATERS.find(t => t.index === 3)!;

describe('egame', () => {
    it('generates a mission with two targets and a home base', ctx => {
        if (!files) return ctx.skip();
        bootMission(files, { theater, difficulty: 1, detail: 2, seed: 1234 });
        const t0 = SD.targets[0], t1 = SD.targets[1];
        expect(t0.targetIdx).not.toBe(t1.targetIdx);
        expect(SD.worldObjects[t0.baseIdx].x_coord).toBeGreaterThan(0);
        // egame starts on the runway of the mission's base
        expect(D.g_ViewX >> 5).toBe(SD.worldObjects[t0.baseIdx].x_coord);
    });

    it('sits on the runway, then takes off on full throttle', ctx => {
        if (!files) return ctx.skip();
        bootMission(files, { theater, difficulty: 1, detail: 2, seed: 1234 });
        expect(step(60)).toBe(true);
        expect(D.g_velocity).toBe(0);
        // '=' once per frame (the game reads one key and flushes the rest): 0, 5, 10, 20 .. 100%
        for (let i = 0; i < 12; i++) {
            host.keyQueue.push(0x0d3d);
            step(1);
        }
        expect(D.g_setThrust).toBe(100);
        step(300);
        expect(D.g_velocity).toBeGreaterThan(0);
        // a 3D scene of the main view was recorded for the renderer
        expect(host.scenes.some(s => s.main && s.terrain !== null)).toBe(true);
    });
});
