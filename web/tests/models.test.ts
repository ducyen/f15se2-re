/**
 * The model viewer's readers against the player's own files: F-15 SE II
 * (F15_DATA_DIR) and F-117A (F117_DATA_DIR, optional). Skipped when missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse3D3 } from '../src/data/formats';
import { isLzexe, unpackLzexe } from '../src/data/lzexe';
import { parse3DX } from '../src/data/shape3dx';
import { readCatalog } from '../src/tools/models/catalog';
import { shapesFrom3D3, shapesFrom3DX } from '../src/tools/models/viewModel';
import { dataDir } from './headless';

function reader(name: string) {
    const dir = dataDir(name);
    if (!dir || !fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    return {
        files,
        read: (f: string) => new Uint8Array(fs.readFileSync(path.join(dir, files.find(n => n.toUpperCase() === f.toUpperCase()) ?? f)))
    };
}

describe('F-117A models', () => {
    const g = reader('F117_DATA_DIR');

    it('unpacks the LZEXE-packed VGAME.EXE', ctx => {
        if (!g) return ctx.skip();
        const exe = g.read('VGAME.EXE');
        expect(isLzexe(exe)).toBe(true);
        expect(unpackLzexe(exe).length).toBeGreaterThan(exe.length);
    });

    it('names the flight shapes from the aircraft and weapon tables', ctx => {
        if (!g) return ctx.skip();
        const c = readCatalog(g.read('VGAME.EXE'), 'f117');
        expect(c.aircraft).toHaveLength(29);
        expect(c.aircraft[25]).toMatchObject({ name: 'MIG-21', viewModelId: 28 });
        expect(c.weapons[1]).toMatchObject({ name: 'SA-2', modelId: 15 });
        expect(c.labels.get(25)).toContain('UH-60 Blackhawk');
    });

    it('reads every shape of every .3DX file but the flat bodies', ctx => {
        if (!g) return ctx.skip();
        for (const f of g.files.filter(n => /\.3dx$/i.test(n))) {
            const lods = shapesFrom3DX(parse3DX(g.read(f))).flatMap(s => s.lods);
            const bad = lods.filter(l => !l.body && !/flat body/.test(l.error ?? ''));
            expect(bad, f).toEqual([]);
        }
    });

    it('draws the MiG-21 with plane culling', ctx => {
        if (!g) return ctx.skip();
        const body = shapesFrom3DX(parse3DX(g.read('STFLT.3DX')))[28].lods[0].body!;
        expect(body.vertices).toHaveLength(52);
        const all = body.draw({ x: 0, y: 0, z: 0 }, false).length;
        const fromAbove = body.draw({ x: 0, y: 1e5, z: 0 }, true).length;
        expect(fromAbove).toBeGreaterThan(0);
        expect(fromAbove).toBeLessThan(all);
    });
});

describe('F-15 SE II models', () => {
    const g = reader('F15_DATA_DIR');

    it('names the flight shapes from EGAME.EXE', ctx => {
        if (!g) return ctx.skip();
        const c = readCatalog(g.read('EGAME.EXE'), 'f15');
        expect(c.aircraft).toHaveLength(19);
        expect(c.weapons.find(w => w.name === 'AGM-65')?.modelId).toBe(13);
        expect(c.labels.get(19)).toContain('Mi-24 Hind');
        expect(c.labels.get(6)).toContain('F-15E (player)');
    });

    it('decodes every shape of 15FLT.3D3', ctx => {
        if (!g) return ctx.skip();
        const shapes = shapesFrom3D3(parse3D3(g.read('15FLT.3D3')));
        expect(shapes.filter(s => s.error || s.lods.some(l => !l.body))).toEqual([]);
        expect(shapes[6].lods[0].body!.draw({ x: 0, y: 1e4, z: 0 }, true).length).toBeGreaterThan(0);
    });
});
