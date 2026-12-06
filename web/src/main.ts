import { GameFiles, REQUIRED_FILES, THEATERS, theaterAvailable } from './data/gameFiles';
import { Session } from './egame/session';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const menu = $('menu');
const status = $('files-status');
const setup = $('setup-section');
const theaterSel = $<HTMLSelectElement>('theater');
const canvas = $<HTMLCanvasElement>('screen');

let files: GameFiles | null = null;
let session: Session | null = null;

const NEEDED = [...REQUIRED_FILES, 'F15.SPR'];

function useFiles(f: GameFiles) {
    const missing = NEEDED.filter(n => !f.has(n));
    const theaters = THEATERS.filter(t => theaterAvailable(f, t));
    if (missing.length > 0 || theaters.length === 0) {
        status.textContent = `Game files incomplete (missing ${missing.join(', ') || 'theater data'}).`;
        return;
    }
    files = f;
    status.textContent = 'Game files found.';
    $('pick-label').hidden = true;
    theaterSel.innerHTML = theaters.map(t => `<option value="${t.index}">${t.name}</option>`).join('');
    theaterSel.value = String(theaters.find(t => t.index === 3)?.index ?? theaters[0].index);
    setup.hidden = false;
}

$<HTMLInputElement>('pick').addEventListener('change', async e => {
    const list = (e.target as HTMLInputElement).files;
    if (list) useFiles(await GameFiles.fromFileList(list));
});

$('fly').addEventListener('click', () => {
    if (!files) return;
    const t = THEATERS.find(x => x.index === Number(theaterSel.value))!;
    menu.hidden = true;
    try {
        session = new Session(canvas, files, {
            theater: t,
            difficulty: Number($<HTMLSelectElement>('difficulty').value),
            resolutionScale: Number($<HTMLSelectElement>('res').value),
            detail: Number($<HTMLSelectElement>('detail').value),
            // ?seed=n replays a mission (gameData->rand)
            seed: new URLSearchParams(location.search).has('seed') ? Number(new URLSearchParams(location.search).get('seed')) : undefined
        }, code => {
            session = null;
            menu.hidden = false;
            status.textContent = `Mission over (exit code ${code}).`;
        });
    } catch (err) {
        console.error((err as Error).stack ?? err);
        menu.hidden = false;
        status.textContent = `Error: ${(err as Error).message}`;
    }
});

void GameFiles.fromDevServer().then(f => {
    if (f) useFiles(f);
    else status.textContent = 'Select the folder that contains 15FLT.3D3, ME.WLD, 256PIT.PIC, F15.SPR, …';
});

// expose for debugging in the console
(window as unknown as { f15: () => Session | null }).f15 = () => session;
