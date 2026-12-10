/**
 * F-117A's COMM block, shared by START, VGAME and END through F117.COM: the
 * CommData struct (commData, whose tail from +0x7a carries the mission world
 * from START) and the pilot's GameData (gameData, at +0x1272). The original
 * finds its segment at 0:4F0; here it is COMM_SEG in conventional memory, so
 * that far pointers into it (transferCursor) work.
 */
import { COMM_SEG, convMem } from './farmem';
import { CommData, GameData } from './vgdata.generated';

export const COMM_GAMEDATA_OFFSET = 0x1272;
export const COMM_WORLD_OFFSET = 0x7a;

class CommSegment {
    readonly commData = new CommData(convMem, COMM_SEG * 16);
    readonly gameData = new GameData(convMem, COMM_SEG * 16 + COMM_GAMEDATA_OFFSET);
    /** Zero the block (a new session). */
    clear() {
        convMem.u8.fill(0, COMM_SEG * 16, COMM_SEG * 16 + 0x2000);
    }
}

export const comm = new CommSegment();
