/**
 * END's view of the COMM block (end.h's CommData and GameData, which name the
 * fields END uses), over the same bytes as VGAME's and START's.
 */
import { COMM_SEG, convMem } from '../farmem';
import { COMM_GAMEDATA_OFFSET } from '../comm';
import { CommData, GameData } from './endata.generated';

class EndComm {
    readonly commData = new CommData(convMem, COMM_SEG * 16);
    readonly gameData = new GameData(convMem, COMM_SEG * 16 + COMM_GAMEDATA_OFFSET);
}

export const comm = new EndComm();
