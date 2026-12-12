import { GameAudio } from './audio/audio';
import type { SoundDevice } from './audio/driverSound';
import { GameFiles, REQUIRED_FILES, THEATERS, theaterAvailable } from './data/gameFiles';
import { comm, COMM_SIZE } from './egame/comm';
import { host } from './egame/host';
import { Keyboard } from './egame/keyboard';
import { Session } from './egame/session';
import { stHost } from './start/stext';
import { runStart } from './start/stmain';
import { EXIT_DEBRIEF, runEnd } from './end/enmain';
import { PageScreen } from './ui/pageScreen';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const menu = $('menu');
const status = $('files-status');
const setup = $('setup-section');
const theaterSel = $<HTMLSelectElement>('theater');
const canvas = $<HTMLCanvasElement>('screen');
const screen2d = new PageScreen($<HTMLCanvasElement>('screen2d'), () => stHost.palette, () => stHost.hires);

/** Files the game writes (the pilot roster) are kept in localStorage. */
const SAVE_PREFIX = 'f15se2.file.';
function restoreSavedFiles(f: GameFiles) {
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (!k.startsWith(SAVE_PREFIX)) continue;
        const bin = atob(localStorage.getItem(k)!);
        f.set(k.slice(SAVE_PREFIX.length), Uint8Array.from(bin, ch => ch.charCodeAt(0)));
    }
}
host.onFileSaved = (name, data) => {
    localStorage.setItem(SAVE_PREFIX + name, btoa(String.fromCharCode(...data)));
};

/** The menu settings are remembered between visits. */
const SETTINGS_KEY = 'f15se2.settings';
const SETTINGS = ['theater', 'difficulty', 'res', 'aspect', 'detail', 'roads', 'rivers', 'mountains', 'sound', 'engine', 'volume', 'voice'];
/** Displayed height / width of the 320x200 screen. */
const aspect = () => Number($<HTMLSelectElement>('aspect').value) || 0.75;
function applyAspect() {
    $('screen2d').style.setProperty('--aspect', String(aspect()));
}
$('aspect').addEventListener('change', applyAspect);
function restoreSettings() {
    let saved: Record<string, string> = {};
    try {
        saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    } catch { /* ignore */ }
    for (const id of SETTINGS) {
        const el = $<HTMLSelectElement>(id);
        if (saved[id] !== undefined && [...el.options].some(o => o.value === saved[id])) el.value = saved[id];
    }
}
for (const id of SETTINGS) {
    $<HTMLSelectElement>(id).addEventListener('change', () => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(Object.fromEntries(SETTINGS.map(k => [k, $<HTMLSelectElement>(k).value]))));
    });
}

const wideRoads = () => $<HTMLSelectElement>('roads').value === 'wide';
const cleanRivers = () => $<HTMLSelectElement>('rivers').value === 'clean';
const relief = () => $<HTMLSelectElement>('mountains').value === 'relief';

let files: GameFiles | null = null;
const audio = new GameAudio();
host.audio = audio;
$('volume').addEventListener('change', () => audio.setVolume(Number($<HTMLSelectElement>('volume').value) || 1));
/** Audio can only start from a user gesture (the PLAY / QUICK MISSION click). */
function startAudio(f: GameFiles): Promise<void> {
    audio.engineLoop = $<HTMLSelectElement>('engine').value === '1';
    audio.voiceFromDriver = $<HTMLSelectElement>('voice').value === 'driver';
    audio.setVolume(Number($<HTMLSelectElement>('volume').value) || 1);
    return audio.start(f, $<HTMLSelectElement>('sound').value as SoundDevice).catch(e => console.warn('audio', e));
}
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
    restoreSavedFiles(f);
    status.textContent = 'Game files found.';
    $('pick-label').hidden = true;
    theaterSel.innerHTML = theaters.map(t => `<option value="${t.index}">${t.name}</option>`).join('');
    theaterSel.value = String(theaters.find(t => t.index === 3)?.index ?? theaters[0].index);
    restoreSettings();
    applyAspect();
    setup.hidden = false;
}

$<HTMLInputElement>('pick').addEventListener('change', async e => {
    const list = (e.target as HTMLInputElement).files;
    if (list) useFiles(await GameFiles.fromFileList(list));
});

$('fly').addEventListener('click', async () => {
    if (!files) return;
    await startAudio(files);
    const t = THEATERS.find(x => x.index === Number(theaterSel.value))!;
    menu.hidden = true;
    try {
        session = new Session(canvas, files, {
            resolutionScale: Number($<HTMLSelectElement>('res').value),
            wideRoads: wideRoads(),
            rivers: cleanRivers(),
            relief: relief(),
            aspect: aspect(),
            mission: {
                theater: t,
                difficulty: Number($<HTMLSelectElement>('difficulty').value),
                detail: Number($<HTMLSelectElement>('detail').value),
                // ?seed=n replays a mission (gameData->rand)
                seed: new URLSearchParams(location.search).has('seed') ? Number(new URLSearchParams(location.search).get('seed')) : undefined
            }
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

/** START or END on the 2D screen with the keyboard feeding the BIOS key queue. */
async function runMenuProgram(keyboard: Keyboard, run: () => Promise<number>): Promise<number> {
    host.keyQueue.length = 0;
    keyboard.attach(window);
    screen2d.show();
    try {
        return await run();
    } finally {
        keyboard.detach(window);
        screen2d.hide();
    }
}

/** f15.com: START, EGAME and END in a loop until one of them quits. */
async function playGame(f: GameFiles) {
    menu.hidden = true;
    host.files = f;
    // game_init(): COMM as f15.com and SU.EXE leave it
    new Uint8Array(comm.mem.buf, 0, COMM_SIZE).fill(0);
    comm.commData.setupDetail = Number($<HTMLSelectElement>('detail').value);
    comm.commData.setupDone = 1;
    comm.commData.gfxModeNum = 3;
    const keyboard = new Keyboard(() => {});
    let needSplash = true;
    try {
        for (;;) {
            const splash = needSplash;
            if ((await runMenuProgram(keyboard, () => runStart(splash))) !== 12) break;
            needSplash = false;
            const code = await new Promise<number>(resolve => {
                session = new Session(canvas, f, { resolutionScale: Number($<HTMLSelectElement>('res').value), aspect: aspect(), wideRoads: wideRoads(), rivers: cleanRivers(), relief: relief() }, resolve);
            });
            session = null;
            if (code === 0) break;
            if ((await runMenuProgram(keyboard, runEnd)) !== EXIT_DEBRIEF) break;
        }
        status.textContent = 'Game over.';
    } catch (err) {
        console.error((err as Error).stack ?? err);
        status.textContent = `Error: ${(err as Error).message}`;
    }
    menu.hidden = false;
}

$('play').addEventListener('click', () => {
    if (!files) return;
    const f = files;
    void startAudio(f).then(() => playGame(f));
});

void GameFiles.fromDevServer().then(f => {
    if (f) useFiles(f);
    else status.textContent = 'Select the folder that contains 15FLT.3D3, ME.WLD, 256PIT.PIC, F15.SPR, …';
});

// expose for debugging in the console
(window as unknown as { f15: () => Session | null }).f15 = () => session;
(window as unknown as { f15audio: () => GameAudio }).f15audio = () => audio;
