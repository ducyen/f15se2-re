/**
 * START's view of the COMM block (start.h's CommData and GameData, which name
 * the fields START uses), over the same bytes as VGAME's (src/f117/comm.ts).
 */
import { COMM_SEG, convMem } from '../farmem';
import { COMM_GAMEDATA_OFFSET } from '../comm';
import { CommData, GameData } from './stdata.generated';

class StartComm {
    readonly commData = new CommData(convMem, COMM_SEG * 16);
    readonly gameData = new GameData(convMem, COMM_SEG * 16 + COMM_GAMEDATA_OFFSET);
}

export const comm = new StartComm();
