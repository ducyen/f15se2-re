/**
 * END's debriefing runs headless after a short mission: the timer ticks
 * instantly and scripted keys are typed whenever the program waits for one.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { GameFiles } from '../src/data/gameFiles';
import { comm } from '../src/egame/comm';
import { host } from '../src/egame/host';
import { gfx } from '../src/c/gfx';
import { stHost } from '../src/start/stext';
import { loadGameFiles } from './headless';
import { THEATERS } from '../src/data/gameFiles';
import { bootMission, finishEgame, stepFramePaced } from '../src/egame/boot';
import { finalizeMission } from '../src/egame/egframe';
import { D as ED } from '../src/end/endata.generated';
import { EXIT_DEBRIEF, runEnd } from '../src/end/enmain';

let files: GameFiles | null = null;
beforeAll(async () => {
    files = await loadGameFiles();
});

const DOWN = 0x5000, ENTER = 0x1c0d;

describe('end', () => {
    it('debriefs a mission that was ended on the runway', async ctx => {
        if (!files) return ctx.skip();
        bootMission(files, { theater: THEATERS[3], difficulty: 1, detail: 2, seed: 1234 });
        for (let i = 0; i < 100; i++) stepFramePaced();
        finalizeMission(0);
        stepFramePaced();
        finishEgame();
        // type a key whenever END has been waiting for a while; give up eventually
        // the cursor down to EXIT, select it, then dismiss the award screens
        const keys = [DOWN, ENTER, ENTER, ENTER, ENTER, ENTER];
        let idle = 0, pages = 0;
        stHost.sleep = async () => {
            if (host.keyQueue.length === 0 && ++idle >= 50) {
                idle = 0;
                if (!keys.length) throw new Error('END did not finish');
                host.keyQueue.push(keys.shift()!);
                if (gfx.pages[0].some(v => v !== 0)) pages++;
            }
        };
        const code = await runEnd();
        expect(code).toBe(EXIT_DEBRIEF);
        expect(pages).toBeGreaterThan(0);
        expect(ED.totalFlightRecords).toBeGreaterThan(0);
        void comm;
    });
});
