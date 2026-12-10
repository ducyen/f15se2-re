/* Translated from enaward.c by tools/c2ts.ts, then fixed by hand. */
/* eslint-disable */
import { D, ADDR, mem, at, GameData, TextCtx } from './endata.generated';
import { comm } from './comm';
import { i8, u8, i16, u16, i32, u32, idiv, ptrAdd, ptrDiff, addrOf, cstrInit, copyStruct, localStruct, peek_i8, peek_u8, peek_i16, peek_u16, peek_i32, peek_u32, poke_i8, poke_u8, poke_i16, poke_u16, poke_i32, poke_u32 } from '../../c/cstd';
import { MK_FP } from '../../c/cstd';
import { randomInt, showPicture, waitSelector } from './enmain';
import { layoutText, readFile, readPicture } from './enui';
import { X, decodePicture, doNothing3, drv_6a8a, drv_6b11, drv_6b16, drv_6bb1, lib_42be, loadPicToPage, sprintf, strcat, strcpy, zeroMem } from './enext';
void D; void ADDR; void mem; void comm; void at;

export async function showAwards(): Promise<number> {
    if ((comm.commData.field30 && (!D.primaryDone)) && (!D.secondaryDone)) {
        return i16(0);
    }
    D.promoted = D.noMedal = D.promotionDelayed = D.newMedal = D.newCombatRibbon = D.newRibbon = 0;
    showPicture(D.strAwards, awardsDraw);
    D.fillRect.f4 = 0xfd;
    D.fillRect.f6 = 0xfe;
    checkPromotion();
    checkAwards();
    if (((D.newMedal || D.newCombatRibbon) || D.newRibbon) || D.promoted) {
        drv_6bb1(0x24);
    }
    (await showPromotion());
    (await showMedalText());
    drv_6bb1(0);
    return 0;
}

export function awardsDraw(): void {
    drv_6a8a(0, 0, 0, 1, 0, 0, 0x140, 0xc8);
    drv_6a8a(0, 0, 0, 4, 0, 0, 0x140, 0xc8);
    loadPicToPage(D.strMedalsPic, 3);
    drawRibbons();
    doNothing3();
    drv_6a8a(1, 0, 0, 0, 0, 0, 0x140, 0xc8);
}

export function drawRibbons(): void {
    let k: number = 0;
    let list = new Uint8Array(12);
    let n: number = 0;
    let p: any = 0;
    let i: number = 0;
    zeroMem(list, 12);
    k = u8(n = u8(0));
    p = addrOf(at(GameData, comm.gameData), 'purpleHearts');
    for (i = i16(0); i < 6; i = i16(i + 1), p = ptrAdd(p, +2), k = u8(k + 1)) {
        if (peek_i16(p, 0)) {
            list[((__t) => (n = u8(__t + 1), __t))(n)] = k;
        }
    }
    p = addrOf(at(GameData, comm.gameData), 'combatRibbon');
    for (i = i16(0); i < 5; i = i16(i + 1), p = ptrAdd(p, +2), k = u8(k + 1)) {
        if (peek_i16(p, 0)) {
            list[((__t) => (n = u8(__t + 1), __t))(n)] = k;
        }
    }
    for (i = i16(0); i < 3; i = i16(i + 1)) {
        if (n >= 12) {
            break;
        }
        list[((__t) => (n = u8(__t + 1), __t))(n)] = ((__t) => (k = u8(__t + 1), __t))(k);
    }
    for (i = i16(0); i < n; i = i16(i + 1)) {
        drawRibbon(list[i], i, n);
    }
}

export function drawRibbon(idx: number = 0, pos: number = 0, count: number = 0): void {
    idx = i16(idx);
    pos = i16(pos);
    count = i16(count);
    let sx: number = 0;
    let sy: number = 0;
    let x: number = 0;
    let row: number = 0;
    row = i16(idiv(count, 3));
    if ((count % 3) === 0) {
        row = i16(row - 1);
    }
    sx = i16(0x104);
    sy = i16(idx * 2);
    if ((row * 3) > pos) {
        x = i16(0x82);
    } else {
        switch (count % 3) {
        case 0:
            x = i16(0x82);
            break;
        case 1:
            x = i16(0x8d);
            break;
        case 2:
            x = i16(0x88);
            break;
        }
    }
    drv_6a8a(3, sx, sy, 1, x = i16(x + ((pos % 3) * 0xb)), (((idiv(pos, 3)) - row) * 2) + 0x95, 0xb, 2);
}

export function checkAwards(): void {
    if (((!comm.gameData.combatRibbon) && comm.commData.field30) && (D.primaryDone || D.secondaryDone)) {
        comm.gameData.combatRibbon = 1;
        D.newCombatRibbon = 1;
    }
    if (!comm.commData.field30) {
        if (((!comm.gameData.shortTour) && (comm.gameData.field36 >= 5)) && (comm.gameData.field36 < 10)) {
            comm.gameData.shortTour = 1;
            D.newRibbon = 1;
        }
        if ((!comm.gameData.longTour) && (comm.gameData.field36 >= 10)) {
            comm.gameData.shortTour = 0;
            comm.gameData.longTour = 1;
            D.newRibbon = 2;
        }
        if (((!comm.gameData.longevity) && (comm.gameData.field36 >= 30)) && (comm.gameData.field36 < 60)) {
            comm.gameData.longevity = 1;
            D.newRibbon = 3;
        }
        if ((!comm.gameData.longevityGold) && (comm.gameData.field36 >= 60)) {
            comm.gameData.longevity = 0;
            comm.gameData.longevityGold = 1;
            D.newRibbon = 4;
        }
    }
    if ((((!comm.gameData.purpleHearts) && (comm.commData.damage >= 7)) && (comm.commData.damageFlags & 8)) && (comm.commData.damageFlags & 4)) {
        comm.gameData.purpleHearts = 1;
        D.newMedal = 1;
    }
    if ((!comm.gameData.cmhs) && (comm.gameData.lastMission > 1200)) {
        if (D.captured || comm.commData.field30) {
            D.noMedal = 6;
        } else {
            D.newMedal = 6;
            comm.gameData.cmhs = 1;
        }
    } else if (((comm.gameData.afcs + 1) * 900) <= comm.gameData.lastMission) {
        if (D.captured || comm.commData.field30) {
            D.noMedal = 5;
        } else {
            D.newMedal = 5;
            ++comm.gameData.afcs;
        }
    } else if (((comm.gameData.silverStars + 1) * 600) <= comm.gameData.lastMission) {
        if (D.captured || comm.commData.field30) {
            D.noMedal = 4;
        } else {
            D.newMedal = 4;
            ++comm.gameData.silverStars;
        }
    } else if (((comm.gameData.dfcs + 1) * 300) <= comm.gameData.lastMission) {
        if (D.captured || comm.commData.field30) {
            D.noMedal = 3;
        } else {
            D.newMedal = 3;
            ++comm.gameData.dfcs;
        }
    } else if ((comm.gameData.airMedals < 9) && (((comm.gameData.airMedals + 1) * 100) <= comm.gameData.lastMission)) {
        if (D.captured || comm.commData.field30) {
            D.noMedal = 2;
        } else {
            D.newMedal = 2;
            ++comm.gameData.airMedals;
        }
    }
}

export async function showAwardText(s: any = 0): Promise<void> {
    drv_6a8a(1, 0x98, 0x13, 0, 0x98, 0x13, 0x9e, 0x34);
    D.fillRect.fc = 4;
    layoutText(D.fillRect, s, 0x98, 0x13, 0x9e, 8, 1);
    (await waitSelector(0xe7, 0x3f));
}

export async function showMedalText(): Promise<void> {
    let buf = new Int8Array(256);
    let x: number = 0;
    let post: any = 0;
    let y: number = 0;
    let fmt: any = 0;
    drv_6a8a(4, 0xdb, 0x4f, 0, 0xdb, 0x4f, 0x50, 0x70);
    drv_6a8a(4, 0xdb, 0x4f, 1, 0xdb, 0x4f, 0x50, 0x70);
    buf[0] = 0;
    if (D.newMedal) {
        if (comm.commData.field28) {
            post = D.strPosthumously;
        } else {
            post = D.strEmpty1;
        }
        sprintf(buf, D.fmtAwarded, D.pilotTitle, post, D.medalDescs[D.newMedal - 1]);
        drv_6a8a(3, 0xb4, 0, 1, 0xdb, 0x4f, 0x50, 0x70);
        y = i16((idiv(D.newMedal - 1, 3)) * 100);
        drv_6a8a(3, x = i16(((D.newMedal - 1) % 3) * 0x3c), y, 1, 0xe7, 0x57, 0x3c, 0x60);
        drv_6a8a(1, 0xdb, 0x4f, 0, 0xdb, 0x4f, 0x50, 0x70);
        (await showAwardText(buf));
    }
    if (D.newCombatRibbon) {
        sprintf(buf, D.fmtCombatRibbon, D.pilotTitle);
        (await showAwardText(buf));
    }
    if (D.newRibbon) {
        if (D.newMedal || D.newCombatRibbon) {
            fmt = D.fmtAlsoRibbon;
        } else {
            fmt = D.fmtRibbon;
        }
        sprintf(buf, fmt, D.pilotTitle, D.ribbonNames[D.newRibbon - 1], comm.gameData.field36);
        (await showAwardText(buf));
    }
    if (D.noMedal) {
        if (comm.commData.field30) {
            sprintf(buf, D.awardMsgs[0], D.medalNames[D.noMedal - 1]);
        } else {
            sprintf(buf, D.awardMsgs[1], D.medalNames[D.noMedal - 1]);
        }
        (await showAwardText(buf));
    }
}

export function drawRank(): void {
    let unused: number = 0;
    let sy: number = 0;
    drv_6a8a(3, 0xb4, 0, 1, 0xdb, 0x4f, 0x50, 0x70);
    switch (comm.gameData.rank) {
    case 1:
    case 2:
    case 3:
    case 4:
    case 6:
        sy = i16((comm.gameData.rank - 1) * 0x1d);
        drv_6a8a(3, 0x11e, sy, 1, 0xf3, 0x62, 0x22, 0x1d);
        drv_6a8a(3, 0x11e, sy, 1, 0xf3, 0x8d, 0x22, 0x1d);
        break;
    case 5:
        drv_6a8a(3, 0x119, 0x74, 1, 0xf1, 0x62, 0x27, 0x1d);
        drv_6a8a(3, 0xf2, 0x74, 1, 0xf1, 0x8d, 0x27, 0x1d);
        break;
    }
    drv_6a8a(1, 0xdb, 0x4f, 0, 0xdb, 0x4f, 0x50, 0x70);
}

export async function showPromotion(): Promise<void> {
    let buf = new Int8Array(256);
    let post: any = 0;
    let show: number = 0;
    show = i8(0);
    if (D.promoted) {
        if (comm.commData.field28 === 0) {
            post = D.strEmpty2;
        } else {
            post = D.strPosthumously2;
        }
        sprintf(buf, D.awardMsgs[3], D.pilotTitle, post, D.longRankNames[comm.gameData.rank - 1]);
        drawRank();
        show = i8(1);
    } else if (D.promotionDelayed) {
        sprintf(buf, D.awardMsgs[2], D.pilotTitle, D.longRankNames[comm.gameData.rank]);
        show = i8(1);
    } else if ((((!D.newMedal) && (!D.newCombatRibbon)) && (!D.newRibbon)) && (!D.noMedal)) {
        sprintf(buf, D.fmtRemained, D.pilotTitle);
        show = i8(1);
    }
    if (show) {
        (await showAwardText(buf));
    }
    if ((comm.gameData.field36 === 99) && (comm.commData.field28 === 0)) {
        (await showAwardText(D.awardMsgs[4]));
    }
    if (D.promoted && (D.newMedal === 1)) {
        D.newMedal = 0;
    }
}

export function checkPromotion(): number {
    let r: number = 0;
    if (comm.commData.field30) {
        return i16(0);
    }
    for (r = i16(5); comm.gameData.rank <= r; r = i16(r - 1)) {
        if (((u16(comm.gameData.score) >= D.rankScores[r]) && (comm.gameData.field36 >= D.rankMissions[r])) && (u16(idiv(comm.gameData.score, comm.gameData.field36)) >= D.rankAverages[r])) {
            if ((comm.gameData.rank !== 5) || (comm.gameData.field36 !== 99)) {
                if (comm.gameData.rank >= 5) {
                    break;
                }
                if (D.captured === 1) {
                    D.promotionDelayed = 1;
                    break;
                }
            }
            D.promoted = 1;
            ++comm.gameData.rank;
            break;
        }
    }
    return 0;
}

export async function showReport(): Promise<void> {
    let tmp = new Int8Array(100);
    let line = new Int8Array(256);
    let score: number = 0;
    let obj: number = 0;
    let n: number = 0;
    let n2: number = 0;
    let mil: number = 0;
    let h: number = 0;
    let ctx: any = localStruct(TextCtx, 22);
    score = i16(missionScore(0x100));
    drv_6b11();
    readPicture(D.strFlagPic, MK_FP(D.worldBufSeg, 0));
    decodePicture(D.worldBufSeg, D.pageSegs[0]);
    readFile(D.strFlagPal, D.palette);
    lib_42be();
    drv_6b16();
    obj = i16((D.primaryDone << 1) | D.secondaryDone);
    if (comm.commData.field28 && comm.commData.field30) {
        if (obj) {
            sprintf(tmp, D.fmtAccomplished, D.objNames[obj]);
        } else {
            strcpy(tmp, D.strBothUnaccomplished);
        }
        sprintf(line, D.fmtWouldBeDead, D.pilotTitle, tmp);
    } else if (comm.commData.field28) {
        if (obj) {
            sprintf(line, D.fmtKilledAfter, D.pilotTitle);
        } else {
            sprintf(line, D.fmtDied, D.pilotTitle);
        }
    } else if ((comm.commData.flightEnd !== 1) && (!D.endTerrain)) {
        if (obj) {
            sprintf(tmp, D.fmtCalmed, D.objNames[obj]);
        } else {
            strcpy(tmp, D.strNotPleased);
        }
        sprintf(line, D.fmtIncident, D.pilotTitle, tmp);
    } else if ((comm.commData.flightEnd === 2) && D.endTerrain) {
        if (obj) {
            sprintf(line, D.fmtSurvivedAfter, D.pilotTitle, D.objNames[obj]);
        } else {
            sprintf(line, D.fmtSurvivedFailed, D.pilotTitle);
        }
    } else if (comm.commData.flightEnd === 3) {
        if (obj) {
            sprintf(line, D.fmtLandedAfter, D.pilotTitle, D.objNames[obj]);
        } else {
            sprintf(line, D.fmtLandedFailed, D.pilotTitle);
        }
    }
    strcat(D.reportText, line);
    strcat(D.reportText, D.strNewPara);
    if (!comm.commData.field30) {
        tmp[0] = 0;
    } else {
        strcpy(tmp, D.strNotRecorded);
    }
    sprintf(line, D.fmtRating, score, tmp);
    strcat(D.reportText, line);
    if ((n = i16(D.airKills + D.unauthAir)) > 0) {
        if ((n > 1) && (n < 12)) {
            sprintf(line, D.fmtAirKills, n);
        } else if (n >= 12) {
            sprintf(line, D.fmtManyAirKills, n);
        } else if (n === 1) {
            strcpy(line, D.strOneAirKill);
        }
        strcat(D.reportText, line);
    }
    if ((n2 = i16(D.groundKills + D.unauthGround)) > 0) {
        if (n2 === 1) {
            strcpy(line, D.strOneGroundKill);
        } else {
            sprintf(line, D.fmtGroundKills, n2);
        }
        strcat(D.reportText, line);
    }
    if (comm.gameData.field3a === 0) {
        mil = i16(D.unauthAir + D.unauthGround);
        if (D.civilianKills || mil) {
            if (D.civilianKills && mil) {
                sprintf(tmp, D.fmtCivMil, D.civilianKills, mil);
            } else if (mil) {
                sprintf(tmp, D.fmtMil, mil);
            } else {
                sprintf(tmp, D.fmtCiv, D.civilianKills);
            }
            sprintf(line, D.fmtRoe, tmp);
            if ((D.civilianKills + mil) > 1) {
                strcat(line, D.strTargetsDestroyed);
            } else {
                strcat(line, D.strTargetDestroyed);
            }
            strcat(D.reportText, line);
        }
    } else if ((comm.gameData.field3a === 1) && D.civilianKills) {
        sprintf(line, D.fmtRoeCiv, D.civilianKills);
        if (D.civilianKills > 1) {
            strcat(line, D.strTargetsDestroyed2);
        } else {
            strcat(line, D.strTargetDestroyed2);
        }
        strcat(D.reportText, line);
    }
    if (D.friendlyAir || D.friendlyGround) {
        strcat(D.reportText, D.strFriendlyOutraged);
        if (D.friendlyAir && D.friendlyGround) {
            strcat(D.reportText, D.strAircraftAndInst);
        } else if (D.friendlyAir) {
            strcat(D.reportText, D.strAircraft);
        } else {
            strcat(D.reportText, D.strInstallations);
        }
    }
    D.fillRect.fc = 4;
    D.fillRect.f4 = 0xfd;
    D.fillRect.f6 = 0xfe;
    copyStruct(ctx, D.fillRect, 22);
    ctx.f0 = -1;
    layoutText(ctx, D.reportText, 0, 0, 0x104, 8, 0);
    layoutText(D.fillRect, D.reportText, 0x1e, 0xb8 - (h = i16(ctx.y)), 0x104, 8, 1);
    (await waitSelector(0xa0, 0xc0));
    drv_6bb1(0);
}

export function missionScore(upto: number = 0): number {
    upto = u16(upto);
    let obj: number = 0;
    let score: number = 0;
    let i: number = 0;
    let nothingCnt: number = 0;
    let objType: number = 0;
    let ejected: number = 0;
    let ev: any = 0;
    D.unauthAir = D.unauthGround = D.airKills = D.groundKills = D.friendlyAir = D.friendlyGround = D.civilianKills = D.primaryDone = D.secondaryDone = 0;
    score = i32(0);
    for (i = u16(ejected = i16(nothingCnt = i16(0))); (i <= upto) && D.mapEvents[i].kind; i = u16(i + 1)) {
        obj = i16(i8(D.mapEvents[i].obj));
        objType = u8(D.wldReadBuf7[u8(D.worldObjects[obj & 0x7f].objectIdx)]);
        switch (D.mapEvents[i].kind & 0x3f) {
        case 8:
            if (score < 0) {
                score = i32(0);
            }
            if (i) {
                ejected = i16(1);
            }
            break;
        case 10:
            if (D.mapEvents[i].kind & 0x80) {
                score = i32(score + D.ptsPrimary[comm.gameData.field3a]);
                D.primaryDone = 1;
                if (D.secondaryDone) {
                    score = i32(score + (D.ptsSecondary[1] - D.ptsSecondary[0]));
                }
            } else if (D.mapEvents[i].kind & 0x40) {
                score = i32(score + D.ptsSecondary[D.primaryDone]);
                D.secondaryDone = 1;
            }
            break;
        case 11:
            if (D.mapEvents[i].kind & 0x80) {
                score = i32(score + D.ptsPrimary[comm.gameData.field3a]);
                D.primaryDone = 1;
                if (D.secondaryDone) {
                    score = i32(score + (D.ptsSecondary[1] - D.ptsSecondary[0]));
                }
            } else if (D.mapEvents[i].kind & 0x40) {
                score = i32(score + D.ptsSecondary[D.primaryDone]);
                D.secondaryDone = 1;
            }
            break;
        case 9:
            if (D.terrainGrid[(D.mapEvents[i].y >> 4) * 16 + (D.mapEvents[i].x >> 4)] & 3) {
                break;
            }
            if (comm.gameData.field3a === 0) {
                nothingCnt = i16(nothingCnt + 1);
                score = i32(score + 1);
            } else if (comm.gameData.field3a === 1) {
                nothingCnt = i16(nothingCnt + 1);
                if (comm.gameData.field42 && (!(nothingCnt & 7))) {
                    score = i32(score + 1);
                }
                if (!(nothingCnt & 3)) {
                    score = i32(score + 1);
                }
            }
            break;
        case 1:
        case 12:
            if (D.worldObjects[obj].targetFlags & 0x1000) {
                score = i32(score - D.ptsTrack[comm.gameData.field3a]);
            }
            if (D.mapEvents[i].kind & 0x80) {
                score = i32(score + D.ptsPrimary[comm.gameData.field3a]);
                D.primaryDone = 1;
                if (D.secondaryDone) {
                    score = i32(score + (D.ptsSecondary[1] - D.ptsSecondary[0]));
                }
                ++D.groundKills;
            } else if (D.mapEvents[i].kind & 0x40) {
                score = i32(score + D.ptsSecondary[D.primaryDone]);
                D.secondaryDone = 1;
                ++D.groundKills;
            } else if ((objType & 0x40) || (D.worldObjects[obj].targetFlags & 0x500)) {
                score = i32(score + D.ptsFriendlyGround[comm.gameData.field3a]);
                ++D.friendlyGround;
            } else if (((D.worldObjects[obj].targetFlags & 0x1000) && (comm.gameData.field3a === 0)) || (comm.gameData.field3a !== 0)) {
                score = i32(score + D.ptsGround[comm.gameData.field3a]);
                ++D.groundKills;
            } else {
                score = i32(score + D.ptsUnauthGround[comm.gameData.field3a]);
                if (!D.ptsUnauthGround[comm.gameData.field3a]) {
                    ++D.unauthGround;
                }
            }
            break;
        case 3:
            if (obj & 0x80) {
                score = i32(score - D.ptsVisual[comm.gameData.field3a]);
            }
            if (D.mapEvents[i].kind & 0x80) {
                score = i32(score + D.ptsPrimary[comm.gameData.field3a]);
                D.primaryDone = 1;
                if (D.secondaryDone) {
                    score = i32(score + (D.ptsSecondary[1] - D.ptsSecondary[0]));
                }
                ++D.airKills;
            } else if (D.mapEvents[i].kind & 0x40) {
                score = i32(score + D.ptsSecondary[D.primaryDone]);
                D.secondaryDone = 1;
                ++D.airKills;
            } else if (D.planes[obj & 0x7f].homeBase === (-1)) {
                score = i32(score + D.ptsFriendlyAir[comm.gameData.field3a]);
                ++D.friendlyAir;
            } else if (((obj & 0x80) && (comm.gameData.field3a === 0)) || (comm.gameData.field3a !== 0)) {
                if (D.planes[obj & 0x7f].homeBase === 0) {
                    score = i32(score + D.ptsAirNoBase[comm.gameData.field3a]);
                } else if (D.worldObjects[D.planes[obj & 0x7f].homeBase].targetFlags & 4) {
                    score = i32(score + D.ptsAirBase[comm.gameData.field3a]);
                } else {
                    score = i32(score + D.ptsAirOther[comm.gameData.field3a]);
                }
                ++D.airKills;
            } else {
                score = i32(score + D.ptsUnauthAir[comm.gameData.field3a]);
                ++D.unauthAir;
            }
            break;
        case 2:
            if (D.mapEvents[i].kind & 0x80) {
                score = i32(score + D.ptsPrimary[comm.gameData.field3a]);
                D.primaryDone = 1;
                ++D.groundKills;
            } else if (D.mapEvents[i].kind & 0x40) {
                score = i32(score + D.ptsSecondary[comm.gameData.field3a]);
                D.secondaryDone = 1;
                ++D.groundKills;
            } else if ((objType & 0x40) || (D.terrainGrid[(D.mapEvents[i].y >> 4) * 16 + (D.mapEvents[i].x >> 4)] & 3)) {
                score = i32(score + D.ptsFriendlyGround[comm.gameData.field3a]);
                ++D.friendlyGround;
            } else if (objType & 0x80) {
                score = i32(score + D.ptsCivilian[comm.gameData.field3a]);
                ++D.civilianKills;
            } else {
                score = i32(score + D.ptsGroundType[(comm.gameData.field3a) * 16 + (objType & 0xf)]);
                if (D.ptsUnauthFlag[comm.gameData.field3a] < 0) {
                    ++D.unauthGround;
                } else {
                    ++D.groundKills;
                }
            }
            break;
        case 7:
            score = i32(score + D.ptsTrack[comm.gameData.field3a]);
            break;
        case 6:
            score = i32(score + D.ptsVisual[comm.gameData.field3a]);
            break;
        }
    }
    score = i32(idiv(score * D.mulTheater[comm.gameData.theater], 8));
    score = i32(idiv(score * D.mulField3c[comm.gameData.field3c], 8));
    score = i32(idiv(score * D.mulField3e[comm.gameData.field3e], 8));
    score = i32(idiv(score * D.mulField40[comm.gameData.field40], 8));
    if (ejected && (comm.commData.flightEnd === 2)) {
        score = i32(idiv(score * D.mulTerrain[D.endTerrain], 8));
    }
    if ((comm.commData.flightTime >= 7000) && (comm.commData.flightTime < 9000)) {
        score = i32(idiv(score * 9, 8));
    } else if ((comm.commData.flightTime >= 9000) && (comm.commData.flightTime < 11500)) {
        score = i32(idiv(score * 10, 8));
    } else if (comm.commData.flightTime >= 11500) {
        score = i32(idiv(score * 11, 8));
    }
    return i16(score);
}

export function reactionDraw(): void {
    loadPicToPage(D.strRequestrPic2, 2);
    drv_6a8a(2, (comm.gameData.rank << 3) + 0xf1, 0x9c, 0, 0x113, 0x6f, 8, 7);
}

export async function showReaction(): Promise<void> {
    let pic: number = 0;
    let draw: any = 0;
    if (comm.commData.field28 || comm.commData.field30) {
        return;
    }
    D.fillRect.fc = 4;
    D.fillRect.f4 = 0xfd;
    D.fillRect.f6 = 0xfe;
    if (((((!D.promoted) && (!D.newMedal)) && (!D.primaryDone)) && (!D.secondaryDone)) && (comm.gameData.field36 !== 99)) {
        D.reactMsgs = ADDR.msgsFailed;
        D.reactCount = 8;
        pic = u8(0);
        draw = reactionDraw;
    } else if ((((D.primaryDone || D.secondaryDone) && (!D.endTerrain)) && (!D.promoted)) && (!D.newMedal)) {
        D.reactMsgs = ADDR.msgsCaptured;
        D.reactCount = 7;
        pic = u8(0);
        draw = reactionDraw;
    } else {
        if ((comm.gameData.field36 === 99) && (comm.gameData.rank === 6)) {
            D.reactMsgs = ADDR.msgsGeneral;
            D.reactCount = 4;
            pic = u8(2);
        } else if ((comm.gameData.field36 === 99) && (comm.gameData.rank !== 6)) {
            D.reactMsgs = ADDR.msgsRetired;
            D.reactCount = 4;
            pic = u8(2);
        } else {
            if (D.promoted || D.newMedal) {
                D.reactMsgs = ADDR.msgsParty;
                D.reactCount = 5;
            } else if (comm.commData.field2c < 3) {
                D.reactMsgs = ADDR.msgsQuiet;
                D.reactCount = 5;
            } else {
                D.reactMsgs = ADDR.msgsGood;
                D.reactCount = 6;
            }
            pic = u8(1);
        }
        draw = 0;
    }
    showPicture(D.reactPics[pic], draw);
    layoutText(D.fillRect, peek_u16(D.reactMsgs, randomInt(D.reactCount) * 2), D.reactX[pic], D.reactY[pic], D.reactW[pic], 8, 1);
    (await waitSelector(D.reactSelX[pic], D.reactSelY[pic]));
}
