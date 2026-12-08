/**
 * Access to the player's original game files. They are copyrighted and never
 * shipped: in development they come from the Vite dev server (F15_DATA_DIR),
 * otherwise the player picks their own game folder.
 */
/** The files the game itself reads. */
const isGameFile = (n: string) => /\.(3d3|3dt|3dg|wld|pic|spr|bin|tav|cps)$/i.test(n) || /^hallfame$/i.test(n) || /^[ati]sound\.exe$/i.test(n);

export class GameFiles {
    private constructor(private readonly files: Map<string, Uint8Array>) {}

    /** `base` is the dev server route; `wanted` picks the files to load. */
    static async fromDevServer(base = 'gamedata', wanted: (name: string) => boolean = isGameFile): Promise<GameFiles | null> {
        try {
            const res = await fetch(`${base}/`);
            if (!res.ok) return null;
            const names = ((await res.json()) as string[]).filter(wanted);
            const entries = await Promise.all(
                names.map(async n => {
                    const r = await fetch(`${base}/${encodeURIComponent(n)}`);
                    return [n.toUpperCase(), new Uint8Array(await r.arrayBuffer())] as const;
                })
            );
            return new GameFiles(new Map(entries));
        } catch {
            return null;
        }
    }

    static async fromFileList(list: FileList | File[]): Promise<GameFiles> {
        const entries = await Promise.all(
            Array.from(list).map(async f => [f.name.toUpperCase(), new Uint8Array(await f.arrayBuffer())] as const)
        );
        return new GameFiles(new Map(entries));
    }

    names(): string[] {
        return [...this.files.keys()];
    }

    has(name: string): boolean {
        return this.files.has(name.toUpperCase());
    }

    /** Replace or add a file (files the game writes: the roster, the debrief data). */
    set(name: string, data: Uint8Array) {
        this.files.set(name.toUpperCase(), data);
    }

    get(name: string): Uint8Array {
        const f = this.files.get(name.toUpperCase());
        if (!f) throw new Error(`Missing game file ${name}`);
        return f;
    }
}

export interface Theater {
    index: number; // gameData->theater
    name: string;
    region: string; // 3D file prefix
    world: string; // .WLD file
}

export const THEATERS: Theater[] = [
    { index: 0, name: 'Libya', region: 'LB', world: 'LIBYA.WLD' },
    { index: 1, name: 'Persian Gulf', region: 'PG', world: 'GULF.WLD' },
    { index: 2, name: 'Vietnam', region: 'VN', world: 'VN.WLD' },
    { index: 3, name: 'Middle East', region: 'ME', world: 'ME.WLD' }
];

export const REQUIRED_FILES = ['15FLT.3D3', '256PIT.PIC'];

export function theaterAvailable(files: GameFiles, t: Theater): boolean {
    return ['.3D3', '.3DT', '.3DG'].every(ext => files.has(t.region + ext)) && files.has(t.world);
}
