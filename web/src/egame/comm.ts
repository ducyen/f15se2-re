/**
 * The COMM segment shared by START, EGAME and END (comm.h): struct GameComm at
 * offset 0 (its worldBuf tail carries the mission world/targets from START's
 * exportWorldToComm to EGAME's initMissionStrings and back), struct Game at
 * COMM_GAMEDATA_OFFSET. One instance lives for the whole session.
 */
import { Mem } from '../c/mem';
import { Game, GameComm } from './egdata.generated';

export const COMM_SIZE = 320 * 16;
export const COMM_GAMEDATA_OFFSET = 0x120e;
export const COMM_WORLDBUF_OFFSET = 0x7a;

class CommSegment {
    readonly mem = new Mem(COMM_SIZE);
    readonly commData = new GameComm(this.mem, 0);
    readonly gameData = new Game(this.mem, COMM_GAMEDATA_OFFSET);
}

export const comm = new CommSegment();
