/**
 * Everything the translated START code calls that is not one of its own C
 * functions. The stdio, keyboard and C runtime pieces are shared with EGAME.
 *
 * START is driven by its own blocking loops (key polling, the arm animation
 * waiting on the timer). Those primitives are async here: each poll waits one
 * timer tick (`stHost.sleep`) and advances the counters the timer interrupt
 * increments in the original.
 */
import { type CPtr, cstr, memset, poke_i16, strcat, strcmp as cStrcmp, strcpy, strlen } from '../c/cstd';
import { gfx, pageSeg, PAGE_SIZE, LAYER_PAGE } from '../c/gfx';
import { EGA_PALETTES } from '../data/tables.generated';
import { buildPalette } from '../render/palette';
import { fclose, fopen, fileData, gfx_blitSpriteClipped, gfx_drawString, ExitSignal } from '../egame/egext';
import { host } from '../egame/host';
import { decodePic } from '../data/pic';
import { D } from './stdata.generated';

export { abs, fclose, fopen, fread, fwrite, getTimeOfDay, rand, srand, picBlit, gfx_copyRect, gfx_switchColor } from '../egame/egext';

const noop = (..._a: unknown[]) => 0;
const segPage = (seg: number) => (((seg & 0xffff) - 0xa000) >> 12) & 0xf;

// ---------------------------------------------------------------- host side
export const stHost = {
    /** Wait one tick of the timer interrupt (about 60 Hz). Tests replace it with an immediate resolve. */
    sleep: (): Promise<void> => new Promise(r => setTimeout(r, 1000 / 60)),
    /** RGBA palette the presenter shows page 0 with. */
    palette: buildPalette(false, 2),
    /** Ticks waited so far (for tests and the presenter). */
    ticks: 0,
    /** The running program's timer interrupt (increaseTimerCounters). */
    onTick: () => {},
    /** A picture shown in EGA mode 10h instead of page 0 (showPic640: the 640x350 title). */
    hires: null as HiresPicture | null
};

/** An EGA 640x350 16-colour picture and the palette registers it is shown with. */
export interface HiresPicture {
    width: number;
    height: number;
    pixels: Uint8Array;
    /** 16 EGA palette register values (rgbRGB bits). */
    regs: ArrayLike<number>;
}

/**
 * EGRAPHIC's gfx_setDac tables: 5 sets of EGA palette registers (16 + overscan),
 * at 0x2104 in EGRAPHIC.EXE. Sets 0, 1 and 3 use the 200-line colour encoding,
 * 2 and 4 the 350-line one; set 4 (shown during the intro tune) blanks colours 2 and 10.
 */
export const EGRAPHIC_PALETTES = [
    [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17],
    [0x00, 0x01, 0x02, 0x03, 0x04, 0x00, 0x06, 0x07, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17],
    [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x14, 0x07, 0x38, 0x39, 0x3a, 0x3b, 0x3c, 0x3d, 0x3e, 0x3f],
    [0x00, 0x01, 0x00, 0x03, 0x04, 0x05, 0x06, 0x07, 0x10, 0x11, 0x00, 0x13, 0x14, 0x15, 0x16, 0x17],
    [0x00, 0x01, 0x00, 0x03, 0x04, 0x05, 0x14, 0x07, 0x38, 0x39, 0x00, 0x3b, 0x3c, 0x3d, 0x3e, 0x3f]
];

/** An EGA palette register value (350-line encoding: bits 0-2 = BGR at 2/3, bits 3-5 = bgr at 1/3) as RGB. */
export function egaRegRgb(v: number): [number, number, number] {
    const ch = (hi: number, lo: number) => ((v >> hi) & 1) * 0xaa + ((v >> lo) & 1) * 0x55;
    return [ch(2, 5), ch(1, 4), ch(0, 3)];
}

/** stmissn.c showPic640: EGA mode 10h, EGRAPHIC palette 4, the picture. False if the file is missing. */
export function showPic640(name: string): boolean {
    if (!host.files?.has(name)) return false;
    stHost.hires = { width: 640, height: 350, pixels: decodePic(host.files.get(name), 350, 640), regs: EGRAPHIC_PALETTES[4] };
    return true;
}

/** gfx_setDac through EGRAPHIC while the EGA picture is up. */
export function egaSetDac(n: number) {
    if (stHost.hires && EGRAPHIC_PALETTES[n]) stHost.hires.regs = EGRAPHIC_PALETTES[n];
}

/** One timer tick: what the original's timer ISR (increaseTimerCounters) does. */
export async function waitTick(): Promise<void> {
    await stHost.sleep();
    stHost.ticks++;
    stHost.onTick();
}

/** START's timer interrupt. */
export function startTimerTick() {
    D.timerCounter = (D.timerCounter + 1) & 0xffff;
    D.timerCounter2 = (D.timerCounter2 + 1) & 0xffff;
    D.timerCounter3 = (D.timerCounter3 + 1) & 0xffff;
    D.timerCounter4 = (D.timerCounter4 + 1) & 0xffff;
}

// ---------------------------------------------------------------- C runtime
export const mystrcpy = (d: CPtr, s: CPtr) => strcpy(d, s);
export const mystrcat = (d: CPtr, s: CPtr) => strcat(d, s);
export const mystrlen = (s: CPtr) => strlen(s);
export const strcmp = (a: CPtr, b: CPtr) => cStrcmp(a, b);
export const nearmemset = (d: CPtr, v: number, n: number) => memset(d, v, n);
/** doNothing2: a debug print in the original. */
export const doNothing2 = (msg: CPtr, ..._a: number[]) => {
    console.debug('[start]', cstr(msg));
};
export function exit(code: number): never {
    throw new ExitSignal(code);
}
export const cleanup = noop;
export const putch = noop;
export const dos_printstring = (s: CPtr) => console.warn('[start]', cstr(s));
/** DOS memory allocation: the only buffer START allocates is the menu sprite sheet. */
export const dos_alloc = (_paragraphs: number) => pageSeg(3);
/** gfx_blitSprite on a SpriteParams pointer (END keeps them as near pointers). */
export function blitSpritePtr(p: CPtr) {
    gfx_blitSpriteClipped(p);
}

// ---------------------------------------------------------------- keyboard, joystick, interrupts
/** 0 when a key is waiting, 0xFFFF otherwise. Each poll is one timer tick. */
export async function misc_checkKeyBuf(): Promise<number> {
    await waitTick();
    return host.keyQueue.length > 0 ? 0 : 0xffff;
}
export async function misc_getKey(): Promise<number> {
    while (host.keyQueue.length === 0) await waitTick();
    return host.keyQueue.shift()!;
}
export async function getch(): Promise<number> {
    return (await misc_getKey()) & 0xff;
}
export const misc_clearKeyFlags = noop;
export const misc_readJoystick = (_n: number) => 0;
export const pollJoystick = noop;
export const copyJoystickData = noop;
export const installCBreakHandler = noop;
export const restoreCbreakHandler = noop;
/** The timer interrupt also ticks the sound driver (increaseTimerCounters → audio_timerTick). */
export const setTimerIrqHandler = () => { host.audio?.timer?.(true, false); return 0; };
export const restoreTimerIrqHandler = () => { host.audio?.timer?.(false, false); return 0; };
export const setupOverlaySlots = noop;
export const intDispatch = noop;
export const inp = (_port: number) => 0;
/** FCB search for the write-protected original disk: the roster is always saved here. */
export const doFcbSearch = () => 1;
export const audio_setup = (_seg = 0, _n = 0) => { host.audio?.setup?.(false); return 0; };
export const audio_shutdown = () => { host.audio?.shutdown?.(); return 0; };
/**
 * audio_playIntro: the drivers play the title tune until a key is pressed (they
 * poll INT 16h without reading the key) or the tune ends.
 */
export async function audio_playIntro() {
    const a = host.audio;
    if (!a?.intro) return 0;
    let done = false;
    const p = a.intro().then(() => { done = true; });
    let waiting = false;
    while (!done) {
        const avail = host.keyQueue.length > 0;
        if (avail !== waiting) { a.keyWaiting?.(avail); waiting = avail; }
        await waitTick();
    }
    await p;
    a.keyWaiting?.(false);
    return 0;
}

// ---------------------------------------------------------------- MGRAPHIC slots
export const gfx_allocPage = (n: number) => pageSeg(n);
export const gfx_storeBufPtr = noop;
export const gfx_setMode13 = noop;
export const gfx_setMonoFlag = noop;
export const gfx_nop23 = noop;
export const gfx_setFadeSteps = noop;
export const gfx_commitPage = noop;
export const gfx_flipPage = noop;
export const gfx_getModecode = () => 3;
export const gfx_getVal = (v: number) => v;
export const gfx_getBufSize = () => 0xfa00;
export const gfx_setPageN = (n: number) => gfx.setPageN(n);
export const gfx_getCurPageSeg = () => gfx.getCurPageSeg();
export const gfx_setColor = (c: number) => gfx.setColor(c);
export const gfx_drawLine = (x1: number, y1: number, x2: number, y2: number) => gfx.drawLine(x1, y1, x2, y2);
/** Width of one character in a font (stringWidth sums it). */
export const gfx_setFont = (ch: number, font: number) => gfx.charWidth(ch & 0xff, font);
export async function gfx_waitRetrace(): Promise<void> {
    await waitTick();
}
/** gfx_setDac(n): DAC entries 0-15 from MGRAPHIC's palette table n. */
export function gfx_setDac(n: number) {
    const src = EGA_PALETTES.subarray(n * 48, n * 48 + 48);
    const expand6 = (v: number) => ((v & 0x3f) << 2) | ((v & 0x3f) >> 4);
    for (let i = 0; i < 16; i++) {
        for (let c = 0; c < 3; c++) stHost.palette[i * 4 + c] = expand6(src[i * 3 + c]);
    }
}
/** Copy a whole page (by segment) into the current page. */
export function gfx_blitToCurrent(seg: number) {
    const src = segPage(seg);
    gfx.pages[gfx.curPage].set(gfx.pages[src]);
    gfx.layers[gfx.curPage].fill(LAYER_PAGE);
}
/** drawstr.c: set the cursor in the page descriptor, then draw. */
export function drawStringAt(desc: CPtr, s: CPtr, x: number, y: number) {
    poke_i16(desc, 8, x);
    poke_i16(desc, 10, y);
    gfx_drawString(desc, s);
}

/** gfx_blitSprite (slot 0x11): SpriteParams block. */
export function gfx_blitSprite(p: { bufPtr: number; srcX: number; srcY: number; page: number; dstX: number; dstY: number; width: number; height: number }) {
    gfx.blitSprite([p.bufPtr, p.srcX, p.srcY, p.page, p.dstX, p.dstY, p.width, p.height]);
}

// ---------------------------------------------------------------- files and pictures
export const openFileWrapper = (name: CPtr, _mode: number) => {
    const h = fopen(name, 'rb');
    if (!h) throw new Error(`Missing game file ${cstr(name)}`);
    return h;
};
export const closeFileWrapper = (h: number) => fclose(h);
export function picToPage(h: number, page: number) {
    const data = fileData(h);
    if (!data) return;
    const img = decodePic(data);
    gfx.pages[page].set(img.subarray(0, PAGE_SIZE));
    gfx.layers[page].fill(LAYER_PAGE);
}
export function showPicFile(h: number, page: number) {
    picToPage(h, page & 0xf);
}
/** filepic.c openShowPic: open, draw the PIC into a page, close. */
export async function openShowPic(name: CPtr, page: number): Promise<void> {
    const h = openFileWrapper(name, 0);
    picToPage(h, page & 0xf);
    fclose(h);
}
/** filepic.c loadPic: decode a PIC into a segment (a page here). */
export function loadPic(name: CPtr, seg: number) {
    const h = openFileWrapper(name, 0);
    picToPage(h, segPage(seg));
    fclose(h);
}
