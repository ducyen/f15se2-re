/** The map editor's .WLD reader/writer must round-trip the original files byte for byte. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { GameFiles } from '../src/data/gameFiles';
import { THEATERS } from '../src/data/gameFiles';
import { parseWLD } from '../src/data/formats';
import { insertObject, parseWld, removeObject, serializeWld, validateWld } from '../src/data/wld';
import { loadGameFiles } from './headless';

let files: GameFiles | null = null;
beforeAll(async () => {
    files = await loadGameFiles();
});

describe('.WLD editor format', () => {
    for (const t of THEATERS) {
        it(`round-trips ${t.world}`, ctx => {
            if (!files) return ctx.skip();
            const bytes = files.get(t.world);
            const w = parseWld(bytes);
            expect(Array.from(serializeWld(w))).toEqual(Array.from(bytes));
            expect(validateWld(w).filter(i => i.level === 'error')).toEqual([]);
            // agrees with the game's own reader
            const g = parseWLD(bytes);
            expect(w.objects.map(o => [o.x, o.y, o.objectIdx])).toEqual(g.objects.map(o => [o.x, o.y, o.objectIdx]));
            expect(w.names.slice(0, g.names.length)).toEqual(g.names);
        });
    }

    it('keeps sections and flight references consistent on insert/remove', ctx => {
        if (!files) return ctx.skip();
        const w = parseWld(files.get('LIBYA.WLD'));
        const g0 = w.groundUnitCount, s0 = w.worldObjectCount, n0 = w.objects.length;
        w.flights[0].waypointIdx = s0 + 1;
        const o = { ...w.objects[5] };
        const at = insertObject(w, 'ground', o);
        expect(at).toBe(g0);
        expect([w.groundUnitCount, w.worldObjectCount, w.objects.length]).toEqual([g0 + 1, s0 + 1, n0 + 1]);
        expect(w.flights[0].waypointIdx).toBe(s0 + 2);
        removeObject(w, at);
        expect([w.groundUnitCount, w.worldObjectCount, w.objects.length]).toEqual([g0, s0, n0]);
        expect(w.flights[0].waypointIdx).toBe(s0 + 1);
    });
});
