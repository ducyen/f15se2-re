/**
 * Running START (the menus, the briefing and the mission generator) from the
 * player's START.EXE: its data segment is loaded as VGAME's is (../vgboot.ts),
 * and the mission it generates goes into the COMM block VGAME reads.
 */
import type { GameFiles } from '../../data/gameFiles';
import { exeEntry, exeImage } from '../../data/lzexe';
import { host } from '../../egame/host';
import { activateProgram, clearLowMemory, conv } from '../farmem';
import { findDgroup } from '../vgboot';
import { comm } from './comm';
import { D, mem, loadDataSegment } from './stdata.generated';
import { buildTargetList } from './stbrief';
import { missionGenerate, exportWorldToComm } from './stgen';
import { initPilot, initProgram, initWeapons, main } from './stmain';
import { ExitSignal } from '../vgext';
import { copyStruct } from '../../c/cstd';
import { pageSeg } from '../../c/gfx';
import { drv_6b11 } from './stext';

/**
 * Load START.EXE's data segment and make START the running program: with a fresh
 * COMM block, or (fresh false, back from a mission) keeping the one VGAME left.
 */
export function loadStart(files: GameFiles, fresh = true): void {
    host.files = files;
    const b = files.get('START.EXE');
    const img = exeImage(b);
    const dg = findDgroup(img, exeEntry(b));
    if (fresh) clearLowMemory();
    activateProgram(mem, dg);
    loadDataSegment(img, dg);
}

/** What F117.COM leaves in COMM and the BIOS area before running START. */
function f117com(resume: boolean): void {
    // 0:4F2: 1 when the game starts (initPilot takes the current pilot from the roster and
    // the roster screen comes first, then clears it); 0 on a return from a mission, when
    // initPilot keeps the gameData END left in COMM: pilots[pilotIdx] = *gameData, saved
    conv[0x4f2] = resume ? 0 : 1;
    comm.commData.field22 = 1;
    // a mouse driver was found (bit 1; bit 0 is the joystick): START's menus follow the mouse
    comm.commData.inputFlags |= 2;
    // the detail level VGAME reads (its commData->unk2e[4]): F117.COM leaves 3 on VGA
    comm.commData.unk32 = 3;
    // +0x20, VGAME's gfxInitResult: the segment of the third graphics page (the cockpit
    // picture, also the source of the cockpit sprites such as the canopy corners)
    new DataView(comm.commData.unk20.buffer, comm.commData.unk20.byteOffset, 2).setUint16(0, pageSeg(2), true);
}

/**
 * START with its menus: returns its exit code (0xc, 0xd for a carrier mission;
 * anything else means the player quit).
 */
export async function runStart(resume: boolean): Promise<number> {
    f117com(resume);
    try {
        await main();
    } catch (e) {
        if (e instanceof ExitSignal) return e.code;
        throw e;
    }
    return 0;
}

/**
 * START without its menus, as f117-re's DEBUG_AUTOSTART build: the roster's
 * current pilot flies its theater and conflict at the Green level with no
 * crashes, the suggested weapons are kept, and the mission goes to COMM.
 * Returns START's exit code (0xc, or 0xd when the mission starts on a carrier).
 */
export async function startAutoMission(): Promise<number> {
    // as when the game starts: the roster's current pilot flies
    f117com(false);
    initProgram();
    (await initPilot());
    initWeapons();
    // mainMenu (DEBUG_AUTOSTART)
    copyStruct(comm.gameData, D.pilots[D.curPilot], 0x50);
    comm.gameData.field3e = 0; // opponents: Green
    comm.gameData.field40 = 0; // landings: no crashes
    missionGenerate();
    D.flag_d2a2 = 1;
    buildTargetList();
    for (let id = 0; id < 4; id++) {
        if (((2 - comm.gameData.field42) * 2 & 0xffff) <= id) comm.commData.weaponType[id] = 0x13;
    }
    D.drvArea67e0.set(D.bytes11be.subarray(0, 3));
    drv_6b11();
    // main, after mainMenu
    exportWorldToComm();
    comm.commData.field26 = 3;
    comm.commData.field28 = 0;
    comm.commData.field2c = 0;
    comm.commData.field30 = (comm.gameData.field3c & 0xffff) > 1 ? 1 : 0;
    return D.worldObjects[D.targets[0].baseIdx].targetFlags & 0x200 ? 0xd : 0xc;
}
