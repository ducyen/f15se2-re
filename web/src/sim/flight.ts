/**
 * Player flight model and the flight-related parts of the per-frame update.
 * Ported from egflight.c (stepFlightModel, computeAttitudeAngles,
 * rebuildOrientation, renderFrame camera setup) and egframe.c (updateFrame:
 * start-up, landing corridor, crash checks, frame counters).
 *
 * Variable names follow the C globals without their g_ prefix. All arithmetic
 * keeps the original 16-bit integer behaviour.
 */
import { ROLL_GEE_TABLE } from '../data/tables.generated';
import {
    buildRotationMatrix, clampRange, clampValue, complementAngle, cosine, cosMul, fixedMulQ14, i16, idiv,
    isqrt, multiplyMatrix3x3, rangeApprox, signedRatio16, sine, sinMul, u16, valueToAngle
} from './fixed';

export enum ViewMode {
    Cockpit = 0,
    Rear = 0x41,
    Left = 0x42,
    Right = 0x43,
    Forward = 0x44,
    ExtDynamic = 0x84,
    ExtSide = 0x85,
    ExtFollow = 0x87
}

/** A landable base (subset of the plane table: airbases and carriers from the .WLD). */
export interface Base {
    name: string;
    mapX: number; // world >> 5
    mapY: number; // map Y grows south: (0x100000 - worldY) >> 5
    flags: number;
}

export interface StickInput {
    /** Raw axes as the keyboard handler produces them: 0x80 centre. */
    rawRoll: number;
    rawPitch: number;
}

export interface SimEvents {
    message(text: string): void;
    sound(id: number, priority: number): void;
    engine(knots: number, thrust: number): void;
    crash(reason: number): void;
}

const PLANE_GEAR_UP = 1;
const PLANE_BRAKES = 8;

export class FlightSim {
    // attitude (16-bit word angles) and orientation matrix (Q15)
    ourHead = 0;
    ourPitch = 0;
    ourRoll = 0;
    orientMatrix = new Int16Array(9);
    orientationDirty = 0;
    rotationCounter = 0;
    rollWasNonzero = 0;

    // position
    ViewX = 0; // int32 world, east
    ViewY = 0; // int32 world, north
    viewX_ = 0; // map units
    viewY_ = 0;
    altitude = 0; // feet
    viewZ = 0; // compressed altitude used for rendering
    groundAltitude = 0;

    // engine / aerodynamics
    setThrust = 0;
    thrust = 0;
    velocity = 0;
    knots = 0;
    gees = 0;
    stallSpeed = 0;
    cornerSpeed = 0;
    liftForce = 0;
    rollPitchTrim = 0;
    climbRate = 0;
    fuelRemaining = 10000;
    playerPlaneFlags = 0;
    gunHits = 0;
    autoCrashDive = 0;
    gearDownArmed = 0;
    highGee = 0;
    geeString = '1.0G';

    rollInput = 0;
    pitchInput = 0;

    // game state
    frameRateScaling = 15;
    frameTick = 0;
    missionTick = 0;
    realism = 1; // gameData->unk4
    northSouthSign = 1;
    inLandingCorridor = 0;
    landingTimer = 0;
    landingDoneFlag = 0;
    closestBase = -1;
    nearestBaseRange = 0x7fff;
    crashed = false;
    viewMode: ViewMode = ViewMode.Cockpit;
    externalCamDist = 4;
    /** Set by the renderer when the eye is inside a solid object (g_posVisibleFlag). */
    collision = false;

    private snapshots = Array.from({ length: 16 }, () => ({ heading: 0, pitch: 0, roll: 0, x: 0, y: 0, alt: 0 }));
    private readonly rollMatrix = Int16Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0x7fff]);
    private readonly pitchMatrix = Int16Array.from([0x7fff, 0, 0, 0, 0, 0, 0, 0, 0]);
    private readonly yawMatrix = Int16Array.from([0, 0, 0, 0, 0x7fff, 0, 0, 0, 0]);
    private rngState = 0x1234;

    constructor(readonly bases: Base[], readonly events: SimEvents) {}

    /**
     * Mission start (updateFrame init phase 1 + stepFlightModel phase 0).
     * `airborne` mirrors difficulty 0: start at 2000 ft, 300 kts.
     */
    start(baseIndex: number, theater: number, airborne: boolean) {
        const base = this.bases[baseIndex];
        this.closestBase = baseIndex;
        this.ViewX = base.mapX << 5;
        this.ViewY = (0x8000 - base.mapY) << 5;
        this.ourPitch = this.ourRoll = this.viewZ = this.altitude = this.velocity = this.setThrust = this.thrust = 0;
        this.ourHead = theater === 6 ? 0 : theater & 1 ? 0 : i16(0x8000);
        const carrier = (base.flags & 0x200) !== 0;
        if (carrier) this.ourHead = i16(this.ourHead + 0x400);
        this.rebuildOrientation();
        this.northSouthSign = theater === 6 ? 1 : theater & 1 ? 1 : -1;
        this.playerPlaneFlags = 0;
        if (carrier) {
            this.ViewX -= this.northSouthSign * 0x80;
            this.playerPlaneFlags |= PLANE_BRAKES;
            this.groundAltitude = this.altitude = this.viewZ = 0x80;
        } else {
            this.ViewY -= 1800 * this.northSouthSign;
        }
        this.fuelRemaining = 10000;
        this.gunHits = 0;
        this.realism = 1;
        if (airborne) {
            this.altitude = 2000;
            this.velocity = 8100;
            this.setThrust = 100;
            this.playerPlaneFlags |= PLANE_GEAR_UP;
            this.playerPlaneFlags &= ~PLANE_BRAKES;
        }
        this.updateViewZ();
        this.updateMapPos();
    }

    private random(max: number): number {
        // MSC rand(): LCG, 15-bit result
        this.rngState = (this.rngState * 214013 + 2531011) >>> 0;
        const r = (this.rngState >>> 16) & 0x7fff;
        return i16(Math.floor((r * max) / 32768));
    }

    private updateMapPos() {
        this.viewX_ = i16((this.ViewX + 0x10) >> 5);
        this.viewY_ = i16(-(i16((this.ViewY + 0x10) >> 5) - 0x8000));
    }

    private updateViewZ() {
        const a = u16(this.altitude);
        if (a < 0x2000) this.viewZ = a;
        else if (a < 0x4000) this.viewZ = ((a - 0x2000) >> 1) + 0x2000;
        else this.viewZ = ((a - 0x4000) >> 2) + 0x3000;
    }

    // ---- key commands handled inside stepFlightModel ----
    throttleDown() {
        this.setThrust = clampRange(this.setThrust - 10, 0, 100);
    }
    throttleUp() {
        this.setThrust = clampRange(this.setThrust + (this.setThrust < 10 ? 5 : 10), 0, 100);
        this.playerPlaneFlags &= ~PLANE_BRAKES;
    }
    afterburner() {
        this.setThrust = 0x90;
        this.playerPlaneFlags &= ~PLANE_BRAKES;
    }
    fullThrottle() {
        this.setThrust = 100;
        this.playerPlaneFlags &= ~PLANE_BRAKES;
        this.brakeCheck();
    }
    idle() {
        this.setThrust = 0;
        this.events.sound(16, 0);
    }
    toggleBrakes() {
        this.playerPlaneFlags ^= PLANE_BRAKES;
        this.brakeCheck();
    }
    toggleGear() {
        if (this.viewZ !== this.groundAltitude) {
            this.playerPlaneFlags ^= PLANE_GEAR_UP;
            this.gearDownArmed = 0;
            this.events.sound(32, 2);
        }
    }
    private brakeCheck() {
        if (!(this.playerPlaneFlags & PLANE_BRAKES) && this.groundAltitude !== 0 && this.setThrust === 100) {
            this.velocity = 1350; // carrier catapult
            this.events.sound(28, 2);
        }
    }

    get gearDown(): boolean {
        return (this.playerPlaneFlags & PLANE_GEAR_UP) === 0;
    }
    get brakes(): boolean {
        return (this.playerPlaneFlags & PLANE_BRAKES) !== 0;
    }

    /** One game frame: updateFrame (flight parts) + stepFlightModel. */
    frame(input: StickInput) {
        if (this.crashed) return;
        this.updateMapPos();
        const vx = clampRange(this.viewX_, 0x100, 0x7e00);
        if (vx !== this.viewX_) {
            this.viewX_ = vx;
            this.ViewX = vx << 5;
        }
        const vy = clampRange(this.viewY_, 0x200, 0x7d00);
        if (vy !== this.viewY_) {
            this.viewY_ = vy;
            this.ViewY = (0x8000 - vy) << 5;
        }
        if ((this.frameTick & 7) === 0) this.findClosestBase();
        this.landingChecks();
        this.frameTick = u16(this.frameTick + 1);
        if (this.frameTick % this.frameRateScaling === 0) this.missionTick++;
        this.stepFlightModel(input);
    }

    private findClosestBase() {
        this.nearestBaseRange = 0x7fff;
        for (let i = 0; i < this.bases.length; i++) {
            const f = this.bases[i].flags;
            if ((f & 0x201) !== 0 && (f & 0x500) !== 0 && (f & 0x800) === 0) {
                const r = rangeApprox(this.viewX_ - this.bases[i].mapX, this.viewY_ - this.bases[i].mapY);
                if (r < this.nearestBaseRange) {
                    this.nearestBaseRange = r;
                    this.closestBase = i;
                }
            }
        }
    }

    private landingChecks() {
        const base = this.bases[this.closestBase];
        if (base && (this.nearestBaseRange < 0x200 || this.groundAltitude === this.viewZ)) {
            this.groundAltitude = 0;
            let rangeX = 0xa0, rangeY = 0x800;
            if (base.flags & 0x800) rangeY = 0x400;
            if (base.flags & 0x200) {
                this.groundAltitude = 0x80;
                rangeX = 0x100;
                rangeY = 0x3c0;
            }
            if (this.realism === 1) {
                rangeX += 0x100;
                rangeY += 0x200;
            }
            if (Math.abs(this.viewX_ - base.mapX) > rangeX >> 5 || Math.abs(this.viewY_ - base.mapY) > rangeY >> 5) {
                this.groundAltitude = 0;
                this.inLandingCorridor = 0;
            } else {
                this.inLandingCorridor = 1;
                if (this.knots <= 1 && (this.frameTick & 7) === 0 && base.flags & 0x500 && this.landingTimer !== 0 && !(base.flags & 0x800)) {
                    this.gearDownArmed = 1;
                    this.landingDoneFlag = 1;
                    if (this.landingTimer++ === 1) {
                        this.events.message('Safe Landing');
                    }
                    if (this.landingTimer > this.frameRateScaling) {
                        this.fuelRemaining = 10000;
                        this.events.message(this.frameTick & 8 ? 'Ready for takeoff' : 'Weapons replenished');
                    }
                }
            }
        } else {
            this.landingDoneFlag = 0;
            this.inLandingCorridor = 0;
        }
        if (this.inLandingCorridor === 0) {
            if (this.viewZ === 0) {
                if ((this.realism !== 0 || this.gunHits > 4 || this.fuelRemaining === 0) && this.knots > 50) {
                    this.events.sound(0, 2);
                    this.crashed = true;
                    this.events.crash(1);
                }
            } else {
                this.landingTimer = 1;
            }
        }
        if (this.collision && (this.viewMode & 0x80) === 0) {
            if (this.realism !== 0 && this.altitude !== 0) {
                this.events.sound(0, 2);
                this.crashed = true;
                this.events.crash(2);
            } else {
                this.altitude += 500;
            }
        }
        this.collision = false;
    }

    private stepFlightModel(input: StickInput) {
        if (this.setThrust !== 0 && this.thrust === 0) this.events.sound(14, 2);

        // keyboard stick; with the default g_kbdSensitivity (2) the scaling is the identity
        const joy0 = input.rawRoll & 0xff;
        const joy1 = input.rawPitch & 0xff;
        this.rollInput = (joy0 >> 4) - 8;
        if (this.rollInput < 0) this.rollInput++;
        this.pitchInput = (joy1 >> 4) - 8;
        if (this.pitchInput < 0) this.pitchInput++;
        this.rollInput = -((Math.abs(this.rollInput) + 2) * this.rollInput) * 2;
        this.pitchInput *= 6;
        if (this.pitchInput < 0) this.pitchInput = idiv(this.pitchInput, 2);

        if (this.groundAltitude === this.viewZ && this.pitchInput < 0 && this.ourPitch <= 0) this.pitchInput = 0;

        if (this.knots > 350 && !(this.playerPlaneFlags & PLANE_GEAR_UP) && this.gearDownArmed !== 0) {
            this.gearDownArmed = 0;
            this.playerPlaneFlags |= PLANE_GEAR_UP;
            this.events.message('Landing gear raised');
            this.events.sound(32, 2);
        }
        if (this.groundAltitude === this.viewZ && this.setThrust === 0 && !(this.playerPlaneFlags & PLANE_BRAKES)) {
            this.playerPlaneFlags |= PLANE_BRAKES;
            this.events.message('Brakes on');
        }

        let turbulence = this.realism !== 0 ? Math.floor((this.knots * (1000 - this.viewZ)) / 32768) : 0;
        if (!(this.playerPlaneFlags & PLANE_GEAR_UP)) turbulence += clampRange((this.knots - 200) >> 5, 0, 32);
        if (turbulence > 0 && u16(this.groundAltitude) < u16(this.viewZ)) {
            this.rollInput += this.random(turbulence) - (turbulence >> 1);
            this.pitchInput += (this.random(turbulence) - (turbulence >> 1)) >> 1;
        }

        // gear-up auto pitch-up near the ground (ground collision avoidance)
        if (this.playerPlaneFlags & PLANE_GEAR_UP && this.pitchInput <= 0 && u16(this.stallSpeed) < u16(this.velocity) &&
            this.realism < 2 && Math.abs(i16(this.ourRoll)) < 0x3000) {
            const t = (((this.rollPitchTrim - this.ourPitch) >> 2) - this.viewZ + 300) >> 2;
            if (t > 0) this.pitchInput = clampRange(t, 0, 32);
        }

        if (this.gunHits !== 0) {
            const cap = -(this.gunHits * 4 - 0x90);
            if (this.setThrust > cap) this.setThrust = Math.max(0, cap);
        }

        const frs = this.frameRateScaling;
        this.thrust += idiv(idiv(this.setThrust - this.thrust, 4), frs);
        if (this.setThrust > this.thrust) this.thrust++;
        if (this.setThrust < this.thrust) this.thrust = this.setThrust;

        if (this.frameTick % (frs << 1) === 0 && this.setThrust !== 0) {
            this.fuelRemaining -= idiv(this.setThrust * this.setThrust, 750) + 2;
        }
        if (this.fuelRemaining <= 0) {
            this.thrust = 0;
            this.fuelRemaining = 0;
        }

        const rollIdx = (Math.abs(i16(this.ourRoll)) >> 8) & 0x7f;
        this.gees = ROLL_GEE_TABLE[rollIdx];
        if (u16(this.groundAltitude) < u16(this.viewZ)) this.gees += idiv(this.pitchInput, 2);
        if (this.gees > 0x80) {
            this.gees = 0x80;
            this.pitchInput = clampRange(0x80 - ROLL_GEE_TABLE[rollIdx], 0, this.pitchInput);
        }
        this.geeString = `${idiv(this.gees, 16)}.${(Math.abs(this.gees) & 0xf) >> 1}G`;

        let speedCalc = i16(idiv((this.thrust - sinMul(this.ourPitch, 80)) * 800, 100));
        speedCalc = i16(Math.floor((((u16(this.viewZ) >> 7) + 0x400) * speedCalc) / 1024));
        this.cornerSpeed = i16(Math.floor((100 * (u16(this.altitude >> 6) + 0x400)) / 1024));
        speedCalc = i16(idiv(speedCalc * -((this.fuelRemaining >> 9) - 100), 90));
        speedCalc = i16(Math.floor((speedCalc * (128 - this.gees)) / 128));
        this.cornerSpeed = Math.abs(i16(Math.floor((isqrt(this.gees * 4) * this.cornerSpeed) / 8)));
        if (!(this.playerPlaneFlags & PLANE_GEAR_UP)) speedCalc -= speedCalc >> 3;

        this.stallSpeed = i16(this.cornerSpeed * 27);
        const targetVel = clampRange(speedCalc, 0, 899) * 27;
        this.velocity = u16(this.velocity + idiv(idiv(targetVel - this.velocity, 16), frs));

        this.liftForce = idiv(this.stallSpeed * 3072, Math.abs(i16(this.velocity)) + 1);
        if (u16(this.liftForce) > 0x2000) this.liftForce = 0x2000;
        this.rollPitchTrim = cosMul(this.ourRoll, this.liftForce - 0x300);

        if (this.playerPlaneFlags & PLANE_BRAKES) {
            if (this.groundAltitude === this.viewZ) {
                this.velocity = u16(this.velocity - idiv(-((this.realism * 8) - 32) * 27, frs));
                if (this.groundAltitude !== 0 && u16(this.velocity) < 0x1b0) this.velocity = 0;
            } else {
                this.velocity = u16(this.velocity - idiv(u16(this.velocity) >> 4, frs));
            }
        }
        if (u16(this.velocity) > 0xafc8) this.velocity = 0;

        const horizVel = cosMul(this.ourPitch, i16(this.velocity));
        this.knots = idiv(u16(this.velocity), 27);
        this.events.engine(this.knots, this.thrust);

        let yaw = i16(idiv(sinMul(this.ourRoll, this.gees << 4) * 128, i16((u16(this.velocity) >> 9) + 0x20)));
        yaw = cosMul(this.ourPitch, yaw);
        if (this.groundAltitude === this.viewZ) {
            yaw = i16(-this.rollInput << 6);
            this.rollInput = 0;
            if (this.knots < this.cornerSpeed) this.pitchInput = 0;
        }
        if (this.autoCrashDive !== 0) {
            this.pitchInput = -0x400 - this.ourPitch;
            this.setThrust = this.velocity = 0;
        }

        const rollAngle = i16(idiv(this.rollInput << 7, frs));
        if (rollAngle !== 0) {
            this.rollMatrix[0] = this.rollMatrix[4] = cosine(rollAngle);
            this.rollMatrix[1] = sine(rollAngle);
            this.rollMatrix[3] = i16(-this.rollMatrix[1]);
            this.applyRotationDelta(this.orientMatrix, this.rollMatrix);
        }
        const pitchAngle = i16(idiv(i16(this.pitchInput << 7), frs));
        if (pitchAngle !== 0) {
            this.pitchMatrix[8] = this.pitchMatrix[4] = cosine(pitchAngle);
            this.pitchMatrix[7] = sine(pitchAngle);
            this.pitchMatrix[5] = i16(-this.pitchMatrix[7]);
            this.applyRotationDelta(this.orientMatrix, this.pitchMatrix);
        }
        const yawAngle = idiv(yaw, frs);
        if (yawAngle !== 0) {
            this.yawMatrix[8] = this.yawMatrix[0] = cosine(yawAngle);
            this.yawMatrix[2] = sine(yawAngle);
            this.yawMatrix[6] = i16(-this.yawMatrix[2]);
            this.applyRotationDelta(this.yawMatrix, this.orientMatrix);
        }
        this.computeAttitudeAngles();

        if (u16(this.stallSpeed) > u16(this.velocity) && u16(this.groundAltitude) < u16(this.viewZ)) {
            const shift = this.realism === 2 || this.gunHits > 8 ? 1 : 2;
            this.ourPitch = i16(this.ourPitch - ((u16(this.stallSpeed) - u16(this.velocity)) >> shift));
            this.orientationDirty = 1;
            if (this.ourPitch < 0 || u16(this.viewZ) < 200) this.events.sound(20, 1);
        }
        if (this.groundAltitude === this.viewZ) {
            if (this.ourRoll !== 0) {
                this.ourRoll = 0;
                this.orientationDirty = 1;
            }
            if (this.ourPitch < 0 || (this.ourPitch > 0 && this.knots < this.cornerSpeed)) {
                if (this.autoCrashDive === 0) this.ourPitch = 0;
                this.orientationDirty = 1;
            }
        }
        this.autoCrashDive = 0;
        this.highGee = Math.abs(this.ourPitch) - idiv(Math.abs(i16(this.ourRoll)), 2) > 0x1000 ? 1 : 0;
        if (this.orientationDirty) this.rebuildOrientation();

        const prevAlt = this.altitude;
        this.climbRate = fixedMulQ14(idiv(u16(this.velocity), 10), sine(this.ourPitch - this.rollPitchTrim));
        this.altitude = i16(this.altitude + idiv(this.climbRate, frs));
        this.ViewX += idiv(idiv(fixedMulQ14(horizVel, sine(this.ourHead)), 10), frs);
        this.ViewY += idiv(idiv(fixedMulQ14(horizVel, cosine(this.ourHead)), 10), frs);
        if (u16(this.altitude) > 0xf230 || u16(this.altitude) < u16(this.groundAltitude)) this.altitude = this.groundAltitude;
        if (u16(this.altitude) > 0xea60) this.altitude = i16(0xea60);
        this.updateViewZ();

        if (this.groundAltitude === this.viewZ) {
            if (prevAlt > this.groundAltitude && this.inLandingCorridor !== 0) {
                this.events.sound(12, 2);
                const base = this.bases[this.closestBase];
                const limit = base && base.flags & 0x200 ? 0x100 : 0x80;
                if (limit < idiv(-this.climbRate * 1, 2) ||
                    (this.realism !== 0 && (this.playerPlaneFlags & PLANE_GEAR_UP || Math.abs(i16(this.ourRoll)) > (idiv(0x30, 2) << 8)))) {
                    this.events.sound(0, 2);
                    this.crashed = true;
                    this.events.crash(5);
                }
            }
            this.climbRate = 0;
        }

        const s = this.snapshots[this.frameTick & 0xf];
        s.heading = this.ourHead;
        s.pitch = this.ourPitch;
        s.roll = this.ourRoll;
        s.x = this.ViewX;
        s.y = this.ViewY;
        s.alt = this.viewZ;
    }

    private applyRotationDelta(a: ArrayLike<number>, b: ArrayLike<number>) {
        this.rotationCounter++;
        if ((this.rotationCounter & 7) === 0) this.orientationDirty = 1;
        multiplyMatrix3x3(a, b, this.orientMatrix);
    }

    private computeAttitudeAngles() {
        const m = this.orientMatrix;
        this.ourPitch = valueToAngle(-m[5]);
        const cosPitch = cosine(this.ourPitch);
        if (cosPitch !== 0) {
            if (Math.abs(m[2]) < 0x5a81) this.ourHead = valueToAngle(Math.abs(i16(signedRatio16(m[2], cosPitch))));
            else this.ourHead = complementAngle(Math.abs(i16(signedRatio16(m[8], cosPitch))));
            if (m[2] <= 0 && m[8] < 0) this.ourHead = i16(this.ourHead + 0x8000);
            if (m[2] > 0 && m[8] < 0) this.ourHead = i16(0x8000 - this.ourHead);
            if (m[2] < 0 && m[8] > 0) this.ourHead = i16(-this.ourHead);
            if (Math.abs(m[3]) < 0x5a81) this.ourRoll = valueToAngle(Math.abs(i16(signedRatio16(m[3], cosPitch))));
            else this.ourRoll = complementAngle(Math.abs(i16(signedRatio16(m[4], cosPitch))));
            if (m[3] <= 0 && m[4] < 0) this.ourRoll = i16(this.ourRoll + 0x8000);
            if (m[3] > 0 && m[4] < 0) this.ourRoll = i16(0x8000 - this.ourRoll);
            if (m[3] < 0 && m[4] > 0) this.ourRoll = i16(-this.ourRoll);
        } else {
            this.ourRoll = 0;
            this.ourHead = valueToAngle(m[1]);
            if (m[3] <= 0 && m[4] < 0) this.ourHead = i16(this.ourHead + 0x8000);
            if (m[3] > 0 && m[4] < 0) this.ourHead = i16(0x8000 - this.ourHead);
            if (m[3] < 0 && m[4] > 0) this.ourHead = i16(-this.ourHead);
        }
        if (this.ourPitch > 0x38e3 && this.ourPitch < 0x4001) this.orientationDirty = 1;
        if (this.ourPitch < -0x38e3 && this.ourPitch > -0x4001) this.orientationDirty = 1;
        if (this.rollWasNonzero !== 0 && this.ourRoll === 0) this.orientationDirty = 1;
    }

    rebuildOrientation() {
        buildRotationMatrix(this.orientMatrix, this.ourHead, this.ourPitch, this.ourRoll);
        this.orientationDirty = 0;
        this.rotationCounter = 0;
    }

    /** renderFrame: camera for the current view mode. Returns eye (world x, y north, z) and view angles. */
    camera(): { x: number; y: number; z: number; heading: number; pitch: number; roll: number; hud: boolean } {
        let x = this.ViewX, y = this.ViewY, z = this.viewZ + 0x18;
        let heading = this.ourHead, pitch = this.ourPitch, roll = this.ourRoll;
        const camDist = (this.externalCamDist = Math.min(8, Math.max(2, this.externalCamDist)));
        switch (this.viewMode) {
            case ViewMode.Rear:
                heading = this.ourHead + 0x8000;
                pitch = -this.ourPitch;
                roll = -this.ourRoll;
                break;
            case ViewMode.Right:
                heading = this.ourHead + 0x4000;
                pitch = -this.ourRoll;
                roll = this.ourPitch;
                break;
            case ViewMode.Left:
                heading = this.ourHead - 0x4000;
                pitch = this.ourRoll;
                roll = -this.ourPitch;
                break;
            case ViewMode.ExtDynamic: {
                const s = this.snapshots[(this.frameTick - ((this.frameRateScaling + 1) >> 1) - 1) & 0xf];
                heading = s.heading;
                pitch = s.pitch;
                roll = s.roll;
                x = s.x;
                y = s.y;
                z = s.alt;
                break;
            }
            case ViewMode.ExtSide:
                heading = this.ourHead - 0x4000;
                pitch = roll = 0;
                x = sinMul(this.ourHead + 0x4000, 0x18 << camDist) + this.ViewX;
                y = cosMul(this.ourHead + 0x4000, 0x18 << camDist) + this.ViewY;
                break;
            case ViewMode.ExtFollow:
                heading = this.ourHead;
                pitch = roll = 0;
                x = sinMul(this.ourHead + 0x8000, 0x18 << camDist) + this.ViewX;
                y = cosMul(this.ourHead + 0x8000, 0x18 << camDist) + this.ViewY;
                z = (4 << camDist) + this.viewZ;
                break;
        }
        heading = i16(heading);
        pitch = i16(pitch);
        roll = i16(roll);
        if (Math.abs(pitch) > 0x4000 || pitch === -0x8000) {
            pitch = i16(0x8000 - pitch);
            heading = i16(heading + 0x8000);
            roll = i16(0x8000 - roll);
        }
        z = Math.max(0x10, z);
        return { x, y, z, heading, pitch, roll, hud: (this.viewMode & 0xc0) === 0 };
    }
}
