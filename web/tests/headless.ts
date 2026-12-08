/** Load the player's game files from F15_DATA_DIR (web/.env.local) for headless runs. */
import fs from 'node:fs';
import path from 'node:path';
import { GameFiles } from '../src/data/gameFiles';

/** `name` is the variable: F15_DATA_DIR, or F117_DATA_DIR for the F-117A files the model viewer reads. */
export function dataDir(name = 'F15_DATA_DIR'): string | null {
    if (process.env[name]) return process.env[name];
    try {
        const env = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
        const m = new RegExp(`^${name}=(.*)$`, 'm').exec(env);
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
