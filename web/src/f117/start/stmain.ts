/* Translated from stmain.c (f117-re) by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, GameData } from './stdata.generated';
import { MK_FP } from '../../c/cstd';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { allocBuffer } from './stalloc';
import { briefingScreen } from './stbrief';
import { coOffice } from './stco';
import { exportWorldToComm } from './stgen';
import { initGraphics, loadIcons } from './stinit';
import { loadoutScreen } from './stload';
import { exitProgram, randomInt } from './stmisc';
import { drawPilotInfo } from './stpilot';
import { rosterScreen } from './stroster';
import { hideCursor, quitMenu, runMenu, showMessage, showScreen } from './stscreen';
import { FP_OFF, FP_SEG, diskWritable, fclose, fopen, fread, fwrite, getTicks, srand, sub_851a, sub_8573, sub_860e, sub_8ca8 } from './stext';
void D; void ADDR; void mem; void comm; void at;

export async function mainMenu(): Promise<void> {
    let donee: number = 0;
    let choice: number = 0;
    let first: number = 0;
    first = i8(1);
    choice = i16(0);
    donee = i8(0);
    if (((peek_i16(D.resumeFlag, 0)) !== 0) || (comm.gameData.field4e !== 0)) {
        choice = i16(4);
    }
    while (!donee) {
        if (choice === 0) {
            if (first) {
                (await showScreen(5, drawPilotInfo));
            }
            do {
                choice = i16((await runMenu(D.mainMenuDef)));
            } while (choice === 0x63);
        }
        first = i8(1);
        switch (choice) {
        case 1:
            hideCursor();
            choice = i16((await coOffice()));
            break;
        case 2:
            hideCursor();
            choice = i16((await briefingScreen()));
            break;
        case 3:
            hideCursor();
            choice = i16((await loadoutScreen()));
            break;
        case 4:
            hideCursor();
            choice = i16((await rosterScreen()));
            break;
        case 5:
            hideCursor();
            donee = i8((await quitMenu()));
            choice = i16(0);
            break;
        }
    }
}

export function initWeapons(): void {
    let wg: number = 0;
    let n: number = 0;
    let i: number = 0;
    for (i = u16(0); i < 20; i = u16(i + 1)) {
        D.weaponUnavail[i] = 0;
    }
    n = u16(randomInt(5));
    for (i = u16(0); i < n; ) {
        wg = u16(randomInt(16));
        if ((D.weaponPairs[wg] !== 0xff) && (D.weaponUnavail[D.weaponPairs[wg]] === 0)) {
            D.weaponUnavail[wg] = 1;
            i = u16(i + 1);
        }
    }
    D.weaponUnavail[0] = D.weaponUnavail[1] = comm.gameData.field42;
}

export async function initPilot(): Promise<void> {
    let i: number = 0;
    let p: any = 0;
    loadRoster();
    p = D.pilots;
    i = i16(0);
    do {
        D.pilots[0].field42 = D.pilots[0].field42 & 1;
        if ((at(GameData, p).field42 !== 0) && ((at(GameData, p).field3c === 0) || (at(GameData, p).field3c === 2))) {
            ++at(GameData, p).field3c;
        }
        i = i16(i + 1);
        p = ptrAdd(p, +80);
    } while (i < 10);
    if ((peek_i16(D.resumeFlag, 0)) !== 0) {
        copyStruct(comm.gameData, D.pilots[D.curPilot], 80);
    } else {
        copyStruct(D.pilots[comm.gameData.pilotIdx], comm.gameData, 80);
    }
    if (comm.commData.field22 === 0) {
        comm.gameData.theater = 0;
        comm.gameData.field3c = comm.gameData.field3c | 2;
    }
    (await saveRoster(0));
}

export function loadRoster(): void {
    let i: number = 0;
    let fp: any = 0;
    fp = fopen(D.rosterFile, D.rosterReadMode);
    fread(ADDR.curPilot, 2, 1, fp);
    for (i = i16(0); i < 10; i = i16(i + 1)) {
        fread(D.pilots[i], 0x50, 1, fp);
    }
    fclose(fp);
}

export async function saveRoster(showErrors: number = 0): Promise<void> {
    showErrors = i8(showErrors);
    let ud: number = 0;
    let i: number = 0;
    let fp: any = 0;
    D.curPilot = u8(comm.gameData.pilotIdx);
    if (diskWritable()) {
        if ((fp = fopen(D.rosterFile2, D.rosterWriteMode)) !== 0) {
            fwrite(ADDR.curPilot, 2, 1, fp);
            for (i = i16(0); i < 10; i = i16(i + 1)) {
                fwrite(D.pilots[i], 0x50, 1, fp);
            }
            fclose(fp);
        } else if (showErrors) {
            (await showMessage(D.msgRosterWrite, 0x56, 0x46));
        }
    } else if (showErrors) {
        (await showMessage(D.msgDiskProtected, 0x56, 0x46));
    }
}

export function initProgram(): void {
    initPointers();
    sub_860e(comm.commData.field1e);
    sub_860e(comm.commData.field1a);
    sub_860e(comm.commData.field1c);
    D.terrainCands = MK_FP(D.worldBufSeg = allocBuffer(0x5dc0), 0);
    initGraphics();
    loadIcons();
    sub_8ca8();
    if (comm.commData.inputFlags & 1) {
        sub_851a(comm.commData.field48);
    }
    if (comm.commData.inputFlags & 2) {
        sub_8573();
    }
    srand(getTicks());
    D.flag_d2a2 = 0;
}

export function initPointers(): void {
    D.resumeFlag = MK_FP(0, 0x4f2);
    D.biosArea4f4 = MK_FP(0, 0x4f4);
    // commData/gameData: the COMM segment found at 0:4F0 is fixed here (./comm).
}

export async function main(): Promise<void> {
    initProgram();
    if ((peek_i16(D.resumeFlag, 0)) !== 0) {
    }
    (await initPilot());
    initWeapons();
    (await mainMenu());
    exportWorldToComm(); // the original pushes a stray 0x42
    comm.commData.field26 = 3;
    comm.commData.field28 = 0;
    comm.commData.field2c = 0;
    if ((u16(comm.gameData.field3c)) > 1) {
        comm.commData.field30 = 1;
    } else {
        comm.commData.field30 = 0;
    }
    if (D.worldObjects[D.targets[0].baseIdx].targetFlags & 0x200) {
        exitProgram(0xd);
    } else {
        exitProgram(0xc);
    }
}
