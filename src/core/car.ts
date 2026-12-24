/**
 * The car: two axles, weight that moves, and tires that can only give so much. Everything the coach says rests on
 * this file, because the player, the better driver and every "what if" are stepped by the same `stepCar`.
 *
 *   - Braking moves weight to the front tires, so the nose dives and the car turns better with some brake left.
 *   - The weight arrives on a spring: let the brake go all at once and the nose bounces up, and the front lets go.
 *   - Each axle has one budget for speeding up, slowing down and turning together (the friction circle).
 *
 * There are two ways to spend that budget, and the car's kind says which (src/core/kinds.ts): in the first car a pedal is
 * a force, in the others it works on wheels that have a speed of their own and can lock or spin.
 */
import { gripAt, readAt, weightAt } from './corner.ts'
import type { Corner } from './corner.ts'
import type { Kind } from './kinds.ts'

export const STEP_S = 1 / 240

const MASS = 860
const INERTIA = 1050
const TO_FRONT_M = 1.38
const TO_REAR_M = 1.22
export const WHEELBASE_M = TO_FRONT_M + TO_REAR_M
/** Height of the center of mass: what makes weight move at all. */
const TALL_M = 0.46
const GRIP = 1.22
/** How much grip an axle loses, per part, when it carries more than its share. */
const LOAD_FADE = 0.14
/** The slip angle at which a tire gives the most, in radians. */
export const BEST_SLIP = 0.115
const SHAPE = 1.45
const BITE = Math.tan(Math.PI / (2 * SHAPE))
const STIFF_FRONT = BITE / BEST_SLIP
/** The rear tires are stiffer: they give their most at a smaller angle. */
const REAR_STIFFER = 1.12
const STIFF_REAR = STIFF_FRONT * REAR_STIFFER
/** The best slip along the road: a wheel that turns this share faster or slower than the road goes by. */
const BEST_ALONG = 0.12
/** Both wheels of an axle, and at the rear the engine too, as the weight that a push at the rim has to move. */
const RIMS_FRONT_KG = 20
const RIMS_REAR_KG = 55
/** How much faster than the road the rear wheels can turn before the engine is at its end. */
const REVS_LEFT = 1.35
/** Stability control leaves a swing this small alone, rad/s: thumbs tremble. */
const SWING_LEFT_ALONE = 0.1
const HALF_TRACK_M = 0.86
/** A thumb all the way over asks for a little more slip than the best. */
export const FULL_THUMB = 1.38
const LOCK_RAD = 0.62
const POWER_W = 210_000
const PULL_N = 5700
/** A pedal at about 0.85 is the most the tires can use on a dry road. */
const BRAKE_N = MASS * 9.81 * GRIP * 1.2
const BRAKE_FRONT = 0.69
const AIR = 0.62
const DOWNFORCE = 0.55
const THUMB_PER_S = 7
const PEDAL_PER_S = 9
/** The springs: how fast weight follows the pedals, and how much it overshoots. */
const SPRING = 11
const DAMPING = 0.42

export interface Car {
    s: number
    n: number
    x: number
    y: number
    heading: number
    speed: number
    /** Sideways speed at the center of mass, to the left. */
    side: number
    yawRate: number
    /** Thumbs after the car's own reflexes: -1 right .. 1 left, and -1 full brake .. 1 full gas. */
    steer: number
    pedal: number
    /** Forward pull the springs have answered to so far, m/s2, and how fast that is changing. */
    dive: number
    diveRate: number
    /** Sideways pull, m/s2, for the body's lean and the sound. */
    lean: number
    wheelAngle: number
    /** Share of the tires' budget in use, 0 to 1, over the whole car. */
    used: number
    /** How far past its best each axle is: 1 is the peak, above it the tire slides. */
    pushFront: number
    pushRear: number
    /** Weight per kilogram, for the crest. */
    weight: number
    timeS: number
    /** Only a car with wheels of their own: the speed of their rims, m/s, and the sideways slip they have answered to. */
    rimFront: number
    rimRear: number
    slipFront: number
    slipRear: number
    /** Set by the help: how hard it brakes one wheel against a tail that swings, Nm for each rad/s. */
    guardNm: number
}

export function createCar(): Car {
    return {
        s: 0,
        n: 0,
        x: 0,
        y: 0,
        heading: 0,
        speed: 0,
        side: 0,
        yawRate: 0,
        steer: 0,
        pedal: 0,
        dive: 0,
        diveRate: 0,
        lean: 0,
        wheelAngle: 0,
        used: 0,
        pushFront: 0,
        pushRear: 0,
        weight: 9.81,
        timeS: 0,
        rimFront: 0,
        rimRear: 0,
        slipFront: 0,
        slipRear: 0,
        guardNm: 0,
    }
}

export function placeCar(car: Car, corner: Corner): void {
    Object.assign(car, createCar())
    car.n = corner.spec.startN
    car.y = corner.spec.startN
    car.speed = corner.spec.startSpeed
    car.rimFront = car.speed
    car.rimRear = car.speed
    // Wheels that can spin start on the pedal that holds this speed, until a thumb has landed.
    car.pedal = corner.kind.wheels ? 0.3 : 1
}

/** Asked for `ask` budgets along the road, what a tire gives there, and what is left for turning. */
const split = { along: 0, turning: 0 }
function shareBudget(ask: number): void {
    if (ask <= 1) {
        split.along = ask
        split.turning = Math.sqrt(1 - 0.9324 * ask * ask)
        return
    }
    // Past the limit the wheel locks or spins: a little less pull, and hardly any turning.
    const over = Math.min(1, (ask - 1) / 0.35)
    split.along = 1 - 0.16 * over
    split.turning = 0.26
}

function limit(value: number, most: number): number {
    return Math.max(-most, Math.min(most, value))
}

export function stepCar(car: Car, corner: Corner, thumb: number, pedal: number): void {
    const dt = STEP_S
    car.steer += limit(limit(thumb, 1) - car.steer, THUMB_PER_S * dt)
    car.pedal += limit(limit(pedal, 1) - car.pedal, PEDAL_PER_S * dt)
    if (corner.kind.wheels) {
        stepOnWheels(car, corner)
    } else {
        stepOnBudgets(car, corner)
    }
}

/** The most each axle can hold, in newtons, with the weight where it is now. */
const most = { front: 0, rear: 0 }
function findMost(car: Car, weight: number, grip: number, kind: Kind): void {
    const total = MASS * weight + DOWNFORCE * car.speed * car.speed
    const shifted = (MASS * car.dive * TALL_M) / WHEELBASE_M + kind.airBack * DOWNFORCE * car.speed * car.speed
    const even = (MASS * 9.81) / WHEELBASE_M
    const loadFront = Math.max(150, (total * TO_REAR_M) / WHEELBASE_M - shifted)
    const loadRear = Math.max(150, (total * TO_FRONT_M) / WHEELBASE_M + shifted)
    most.front = grip * (1 - LOAD_FADE * (loadFront / (even * TO_REAR_M) - 1)) * loadFront
    most.rear = grip * kind.rearGrip * (1 - LOAD_FADE * (loadRear / (even * TO_FRONT_M) - 1)) * loadRear
}

/** The first car. */
function stepOnBudgets(car: Car, corner: Corner): void {
    const { speed } = car
    const v = Math.max(4, speed)
    const weight = weightAt(corner, car.s, speed)
    car.weight = weight
    const grip = GRIP * gripAt(corner, car.s, car.n)
    findMost(car, weight, grip, corner.kind)
    const { front: mostFront, rear: mostRear } = most

    // Along the road.
    const brake = Math.max(0, -car.pedal) * BRAKE_N
    const gas = Math.max(0, car.pedal) * Math.min(PULL_N, POWER_W / v)
    const askFront = (brake * BRAKE_FRONT) / mostFront
    const askRear = (brake * (1 - BRAKE_FRONT) + gas) / mostRear
    shareBudget(askFront)
    const alongFront = -split.along * mostFront
    const turnFront = split.turning
    shareBudget(askRear)
    const alongRear = split.along * mostRear * (gas > 0 ? 1 : -1)
    const turnRear = split.turning

    // Across it. The front wheels follow where the car is really going and the thumb adds to that: enough angle for the
    // bend plus some slip. So a thumb asks for grip and not for an angle, and letting go straightens a slide.
    const going = Math.atan2(car.side, v)
    const bendAngle = (WHEELBASE_M * 1.2 * weight) / Math.max(120, v * v)
    car.wheelAngle = limit(going + car.steer * (BEST_SLIP * FULL_THUMB + bendAngle), LOCK_RAD)
    const slipFront = car.wheelAngle - Math.atan2(car.side + TO_FRONT_M * car.yawRate, v)
    const slipRear = -Math.atan2(car.side - TO_REAR_M * car.yawRate, v)
    const acrossFront = mostFront * turnFront * Math.sin(SHAPE * Math.atan(STIFF_FRONT * slipFront))
    const acrossRear = mostRear * turnRear * Math.sin(SHAPE * Math.atan(STIFF_REAR * slipRear))

    move(car, corner, alongFront, acrossFront, alongRear, acrossRear)
    car.used = Math.min(
        1,
        (Math.hypot(alongFront, acrossFront) + Math.hypot(alongRear, acrossRear)) / (mostFront + mostRear),
    )
    car.pushFront = Math.max(Math.abs(slipFront) / BEST_SLIP, askFront)
    car.pushRear = Math.max((Math.abs(slipRear) / BEST_SLIP) * 1.12, askRear)
}

/** What the grip of a tire comes to at a slip, where 1 is the best one. Past it a little is lost. */
function curve(slip: number): number {
    return Math.sin(SHAPE * Math.atan(BITE * slip))
}

/** A wet tire is as stiff as a dry one and has less to give, so it gives it sooner. */
function bestSlip(kind: Kind, road: number): number {
    return BEST_SLIP * (kind.wetSlip + (1 - kind.wetSlip) * Math.min(1, road))
}

/** One axle for one step: its rims' speed changes, and the grip goes where the rubber is dragged. */
const axle = { rim: 0, along: 0, across: 0, slip: 0 }
function roll(
    top: number,
    rim: number,
    v: number,
    slip: number,
    best: number,
    inertia: number,
    push: number,
    brake: number,
): void {
    const before = Math.hypot((rim - v) / v / BEST_ALONG, slip / best)
    // Newtons for each unit of slip along the road: the same for all directions, once each is measured by its best.
    const stiff = (top * curve(Math.max(1e-4, before))) / Math.max(1e-4, before)
    const hold = stiff / (BEST_ALONG * v)
    // Solved for the end of the step, so that a light wheel on a stiff tire stays calm at any speed.
    const turn = (torque: number): number => ((inertia / STEP_S) * rim + torque + hold * v) / (inertia / STEP_S + hold)
    // A brake can stop a wheel but not turn it backwards.
    axle.rim = Math.max(0, turn(push - brake))
    axle.slip = Math.hypot((axle.rim - v) / v / BEST_ALONG, slip / best)
    const now = (top * curve(Math.max(1e-4, axle.slip))) / Math.max(1e-4, axle.slip)
    axle.along = (now * (axle.rim - v)) / v / BEST_ALONG
    axle.across = (now * slip) / best
}

/** A car whose wheels have a speed of their own, with one slip and one grip for every direction. */
function stepOnWheels(car: Car, corner: Corner): void {
    const dt = STEP_S
    const { kind } = corner
    const { speed } = car
    const v = Math.max(4, speed)
    const bank = readAt(corner.bank, car.s)
    // In a banked bend the road pushes back: what holds the car across also presses it down.
    const weight = Math.max(1, weightAt(corner, car.s, speed) - (kind.presses ? car.lean * bank : 0))
    car.weight = weight
    const road = gripAt(corner, car.s, car.n)
    findMost(car, weight, GRIP * road, kind)
    const { front: mostFront, rear: mostRear } = most
    const best = bestSlip(kind, road)

    const going = Math.atan2(car.side, v)
    const bendAngle = (WHEELBASE_M * 1.2 * weight) / Math.max(120, v * v)
    const wanted = limit(going + car.steer * (BEST_SLIP * FULL_THUMB + bendAngle), LOCK_RAD)
    car.wheelAngle += limit(wanted - car.wheelAngle, kind.turnRate * dt)
    const answered = (speed * dt) / (kind.delayM + speed * dt)
    const slipFront = car.wheelAngle - Math.atan2(car.side + TO_FRONT_M * car.yawRate, v)
    const slipRear = -Math.atan2(car.side - TO_REAR_M * car.yawRate, v)
    car.slipFront += (slipFront - car.slipFront) * answered
    car.slipRear += (slipRear - car.slipRear) * answered

    const brake = Math.max(0, -car.pedal) * BRAKE_N * kind.brakes
    const gas = Math.max(0, car.pedal)
    // Power is force at the rim times its speed, so wheels that spin are pushed less, until the engine turns no faster.
    const push =
        gas * Math.min(PULL_N, POWER_W / Math.max(v, car.rimRear)) -
        (1 - gas) * kind.engineBrakeN * Math.min(1, speed / 12)
    roll(mostFront, car.rimFront, v, car.slipFront, best, RIMS_FRONT_KG, 0, brake * BRAKE_FRONT)
    const { along: alongFront, across: acrossFront } = axle
    car.rimFront = axle.rim
    car.pushFront = axle.slip
    roll(mostRear, car.rimRear, v, car.slipRear, best / REAR_STIFFER, RIMS_REAR_KG, push, brake * (1 - BRAKE_FRONT))
    const { along: alongRear, across: acrossRear } = axle
    car.rimRear = Math.min(axle.rim, v * REVS_LEFT + 3)
    car.pushRear = axle.slip
    car.used = (Math.hypot(alongFront, acrossFront) + Math.hypot(alongRear, acrossRear)) / (mostFront + mostRear)
    move(car, corner, alongFront, acrossFront, alongRear, acrossRear)
    if (car.guardNm > 0) {
        guard(car, (acrossRear + acrossFront) / MASS - 9.81 * bank, (mostFront / 2) * HALF_TRACK_M)
    }
}

/**
 * What stability control does: a car that turns faster than its path has one front wheel braked against the swing, as hard
 * as that wheel can hold, which also costs a little speed. It never turns a car into a bend.
 */
function guard(car: Car, across: number, mostNm: number): void {
    const swing = car.yawRate - across / Math.max(4, car.speed)
    const over = Math.abs(swing) - SWING_LEFT_ALONE
    if (over <= 0 || swing * car.yawRate <= 0) {
        return
    }
    const moment = Math.min(car.guardNm * over, mostNm) * Math.sign(swing)
    car.yawRate -= (moment / INERTIA) * STEP_S
    car.speed = Math.max(2.5, car.speed - (Math.abs(moment) / HALF_TRACK_M / MASS) * STEP_S)
}

/** What the four forces of the tires do to the car in one step, with the air, the slope and the grass. */
function move(
    car: Car,
    corner: Corner,
    alongFront: number,
    acrossFront: number,
    alongRear: number,
    acrossRear: number,
): void {
    const dt = STEP_S
    const { speed } = car
    const v = Math.max(4, speed)
    const grade = readAt(corner.grade, car.s)
    const bank = readAt(corner.bank, car.s)
    const off = Math.max(0, Math.min(1, (Math.abs(car.n) - 6) / 1.2))
    const cos = Math.cos(car.wheelAngle)
    const sin = Math.sin(car.wheelAngle)
    const forward =
        (alongRear + alongFront * cos - acrossFront * sin - AIR * speed * speed) / MASS -
        9.81 * grade -
        off * (1.5 + speed * 0.06)
    const across = (acrossRear + acrossFront * cos + alongFront * sin) / MASS - 9.81 * bank
    // The last term is the driver's quick hands: turning faster than the path bends is held back a little.
    const spin =
        (TO_FRONT_M * (acrossFront * cos + alongFront * sin) -
            TO_REAR_M * acrossRear -
            corner.kind.handsNm * (car.yawRate - across / v)) /
        INERTIA

    car.speed = Math.max(2.5, speed + (forward + car.side * car.yawRate) * dt)
    car.side += (across - speed * car.yawRate) * dt
    car.yawRate += spin * dt
    car.heading += car.yawRate * dt
    const c = Math.cos(car.heading)
    const d = Math.sin(car.heading)
    car.x += (car.speed * c - car.side * d) * dt
    car.y += (car.speed * d + car.side * c) * dt

    car.diveRate += (SPRING * SPRING * (forward + 9.81 * grade - car.dive) - 2 * DAMPING * SPRING * car.diveRate) * dt
    car.dive += car.diveRate * dt
    car.lean += (across + 9.81 * bank - car.lean) * Math.min(1, 14 * dt)
    car.timeS += dt
    findPlace(car, corner)
}

/**
 * How much pedal the tires can use right now, while they also hold the car in its bend: more gas and the back begins to
 * slide, more brake and the front goes straight on. The same budgets as in `stepCar`, asked the other way round.
 */
export function pedalLimits(car: Car, corner: Corner, out: { gas: number; brake: number }): void {
    const v = Math.max(4, car.speed)
    findMost(car, car.weight, GRIP * gripAt(corner, car.s, car.n), corner.kind)
    const { front: mostFront, rear: mostRear } = most
    const strength = BRAKE_N * corner.kind.brakes
    const across = Math.abs(car.lean) * MASS
    const front = Math.min(1, (across * TO_REAR_M) / WHEELBASE_M / mostFront)
    const rear = Math.min(1, (across * TO_FRONT_M) / WHEELBASE_M / mostRear)
    out.gas = (Math.sqrt((1 - rear * rear) / 0.9324) * mostRear) / Math.min(PULL_N, POWER_W / v)
    out.brake = (Math.sqrt((1 - front * front) / 0.9324) * mostFront) / (strength * BRAKE_FRONT)
    out.gas = Math.min(1, out.gas, mostRear / Math.min(PULL_N, POWER_W / v))
    out.brake = Math.min(1, out.brake, mostFront / (strength * BRAKE_FRONT))
    if (corner.kind.wheels) {
        out.brake = Math.min(out.brake, rearHolds(car, corner, (across * TO_FRONT_M) / WHEELBASE_M, mostRear))
    }
}

/** The most brake with which the rear tires still hold the car in its bend, once the weight has gone forward. */
function rearHolds(car: Car, corner: Corner, across: number, now: number): number {
    const grip = GRIP * gripAt(corner, car.s, car.n) * corner.kind.rearGrip
    const strength = BRAKE_N * corner.kind.brakes
    let [low, high] = [0, 1]
    for (let i = 0; i < 7; i++) {
        const brake = (low + high) / 2
        const pulls = (brake * strength) / MASS
        const there = now - (grip * MASS * Math.max(0, pulls + Math.min(0, car.dive)) * TALL_M) / WHEELBASE_M
        const along = brake * strength * (1 - BRAKE_FRONT) + corner.kind.engineBrakeN
        if (there > 0 && Math.hypot(across, along) < there) {
            low = brake
        } else {
            high = brake
        }
    }
    return low
}

/** Follow the car along the road: one correction a step is plenty at four steps a meter. */
function findPlace(car: Car, corner: Corner): void {
    const heading = readAt(corner.heading, car.s)
    const dx = car.x - readAt(corner.x, car.s)
    const dy = car.y - readAt(corner.y, car.s)
    const c = Math.cos(heading)
    const d = Math.sin(heading)
    const bend = readAt(corner.bend, car.s)
    const n = dy * c - dx * d
    car.s = Math.max(0, car.s + (dx * c + dy * d) / Math.max(0.35, 1 - n * bend))
    car.n = n
}

/** The angle between where the road goes and where the car goes. */
export function driftFromRoad(car: Car, corner: Corner): number {
    const angle = car.heading + Math.atan2(car.side, Math.max(4, car.speed)) - readAt(corner.heading, car.s)
    return Math.atan2(Math.sin(angle), Math.cos(angle))
}

/**
 * How far over to one side, 1 left and -1 right, the thumb may be until the front tires have given their most, 0 to 1.
 * In a bend the two sides differ: the car already turns one way. A brake leaves the tires of the new cars less.
 */
export function thumbLimit(car: Car, corner: Corner, side: 1 | -1): number {
    const v = Math.max(4, car.speed)
    const braked = corner.kind.wheels ? (car.rimFront - v) / v / BEST_ALONG : 0
    const best = bestSlip(corner.kind, gripAt(corner, car.s, car.n)) * Math.sqrt(Math.max(0, 1 - braked * braked))
    const turns = Math.atan2(car.side + TO_FRONT_M * car.yawRate, v) - Math.atan2(car.side, v)
    const bendAngle = (WHEELBASE_M * 1.2 * car.weight) / Math.max(120, v * v)
    return Math.max(0, Math.min(1, (best + side * turns) / (BEST_SLIP * FULL_THUMB + bendAngle)))
}

/** The thumb that would bend the car's path this much right now, with the weight where it is. */
export function thumbForPull(car: Car, corner: Corner, pull: number): number {
    const weight = corner.kind.wheels ? car.weight : weightAt(corner, car.s, car.speed)
    const total = MASS * weight + DOWNFORCE * car.speed * car.speed
    const front =
        GRIP *
        gripAt(corner, car.s, car.n) *
        ((total * TO_REAR_M) / WHEELBASE_M - (MASS * car.dive * TALL_M) / WHEELBASE_M)
    const wanted = limit(((pull + 9.81 * readAt(corner.bank, car.s)) * MASS * TO_REAR_M) / WHEELBASE_M / front, 0.985)
    const slip =
        (Math.tan(Math.asin(wanted) / SHAPE) / STIFF_FRONT) *
        (bestSlip(corner.kind, gripAt(corner, car.s, car.n)) / BEST_SLIP)
    const v = Math.max(4, car.speed)
    const bendAngle = (WHEELBASE_M * 1.2 * weight) / Math.max(120, v * v)
    return limit((slip + (TO_FRONT_M * car.yawRate) / v) / (BEST_SLIP * FULL_THUMB + bendAngle), 1)
}
