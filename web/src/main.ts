import { GameFiles, REQUIRED_FILES, THEATERS, theaterAvailable } from './data/gameFiles';
import { Game, friendlyBases } from './game';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const menu = $('menu');
const status = $('files-status');
const setup = $('setup-section');
const theaterSel = $<HTMLSelectElement>('theater');
const baseSel = $<HTMLSelectElement>('base');
const canvas = $<HTMLCanvasElement>('screen');

let files: GameFiles | null = null;
let game: Game | null = null;

function useFiles(f: GameFiles) {
    const missing = REQUIRED_FILES.filter(n => !f.has(n));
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
    fillBases();
    setup.hidden = false;
}

function fillBases() {
    if (!files) return;
    const t = THEATERS.find(x => x.index === Number(theaterSel.value))!;
    const bases = friendlyBases(files, t);
    const options = bases
        .map((b, i) => ({ b, i }))
        .filter(({ b }) => (b.flags & 0x400) !== 0 && (b.flags & 0x800) === 0);
    baseSel.innerHTML = options
        .map(({ b, i }) => `<option value="${i}">${b.name}${b.flags & 0x200 ? ' (carrier)' : ''}</option>`)
        .join('');
}

theaterSel.addEventListener('change', fillBases);

$<HTMLInputElement>('pick').addEventListener('change', async e => {
    const list = (e.target as HTMLInputElement).files;
    if (list) useFiles(await GameFiles.fromFileList(list));
});

$('fly').addEventListener('click', () => {
    if (!files) return;
    const t = THEATERS.find(x => x.index === Number(theaterSel.value))!;
    menu.hidden = true;
    try {
        game = new Game(canvas, files, {
            theater: t,
            baseIndex: Number(baseSel.value),
            airborne: $<HTMLSelectElement>('start').value === 'air',
            resolutionScale: Number($<HTMLSelectElement>('res').value),
            detail: Number($<HTMLSelectElement>('detail').value)
        }, () => {
            game = null;
            menu.hidden = false;
        });
    } catch (err) {
        console.error(err);
        menu.hidden = false;
        status.textContent = `Error: ${(err as Error).message}`;
    }
});

void GameFiles.fromDevServer().then(f => {
    if (f) useFiles(f);
    else status.textContent = 'Select the folder that contains 15FLT.3D3, ME.WLD, 256PIT.PIC, …';
});

// expose for debugging in the console
(window as unknown as { f15: () => Game | null }).f15 = () => game;
