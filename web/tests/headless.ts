/** Load the player's game files from F15_DATA_DIR (web/.env.local) for headless runs. */
import fs from 'node:fs';
import path from 'node:path';
import { GameFiles } from '../src/data/gameFiles';

export function dataDir(): string | null {
    if (process.env.F15_DATA_DIR) return process.env.F15_DATA_DIR;
    try {
        const env = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
        const m = /^F15_DATA_DIR=(.*)$/m.exec(env);
        return m ? m[1].trim() : null;
    } catch {
        return null;
    }
}

export async function loadGameFiles(): Promise<GameFiles | null> {
    const dir = dataDir();
    if (!dir || !fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir).filter(n => /\.(3d3|3dt|3dg|wld|pic|spr|bin)$/i.test(n));
    return GameFiles.fromFileList(files.map(n => new File([fs.readFileSync(path.join(dir, n))], n)));
}
