/**
 * Running END (the debriefing: the outcome picture, the mission report, the map
 * with the flight's events, the medals and the commander's reaction) from the
 * player's END.EXE, after VGAME, with the COMM block VGAME left.
 */
import type { GameFiles } from '../../data/gameFiles';
import { exeEntry, exeImage } from '../../data/lzexe';
import { host } from '../../egame/host';
import { activateProgram } from '../farmem';
import { findDgroup } from '../vgboot';
import { ExitSignal } from '../vgext';
import { mem, loadDataSegment } from './endata.generated';
import { main } from './enmain';

/** Load END.EXE's data segment and make END the running program (COMM is kept). */
export function loadEnd(files: GameFiles): void {
    host.files = files;
    const b = files.get('END.EXE');
    const img = exeImage(b);
    activateProgram(mem, findDgroup(img, exeEntry(b)));
    loadDataSegment(img, findDgroup(img, exeEntry(b)));
}

/** END: returns its exit code (0x23 after a debriefing). */
export async function runEnd(): Promise<number> {
    try {
        await main();
    } catch (e) {
        if (e instanceof ExitSignal) return e.code;
        throw e;
    }
    return 0;
}
