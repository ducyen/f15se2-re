/**
 * START's menus run headless: the timer ticks instantly and scripted keys are
 * typed whenever the program waits for one.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { GameFiles } from '../src/data/gameFiles';
import { comm, COMM_SIZE } from '../src/egame/comm';
import { host } from '../src/egame/host';
import { gfx } from '../src/c/gfx';
import { D as SD } from '../src/start/stdata.generated';
import { stHost } from '../src/start/stext';
import { runStart } from '../src/start/stmain';
import { loadGameFiles } from './headless';

let files: GameFiles | null = null;
beforeAll(async () => {
    files = await loadGameFiles();
});

/** Type the keys one at a time, each after `gap` idle ticks. */
function typeKeys(keys: number[], gap = 30) {
    let idle = 0;
    stHost.sleep = async () => {
        if (host.keyQueue.length === 0 && keys.length && ++idle >= gap) {
            idle = 0;
            host.keyQueue.push(keys.shift()!);
        }
        if (stHost.ticks > 200000) throw new Error('START did not finish');
    };
}

const ENTER = 0x1c0d, DOWN = 0x5000;

describe('start', () => {
    it('goes from the splash screens through the menus to a generated mission', async ctx => {
        if (!files) return ctx.skip();
        host.files = files;
        new Uint8Array(comm.mem.buf, 0, COMM_SIZE).fill(0);
        comm.commData.setupDetail = 2;
        // logo, title, pilot, difficulty (2nd), theater (1st), briefing
        typeKeys([ENTER, ENTER, ENTER, DOWN, ENTER, ENTER, ENTER, ENTER, ENTER]);
        await runStart(true);
        expect(comm.gameData.difficulty).toBe(1);
        expect(comm.gameData.theater).toBe(0);
        expect(comm.commData.setupDone).toBe(3);
        expect(SD.targets[0].targetIdx).not.toBe(SD.targets[1].targetIdx);
        // the sprite sheet is on page 2
        expect(gfx.pages[2].some(v => v !== 0)).toBe(true);
    });
});
