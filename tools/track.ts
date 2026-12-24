/**
 * The test track: the tests a real car goes through, on a pad with no edges, so that its numbers can stand beside
 * published ones. Nothing here is a driver: a thumb is held, moved or let go, and the car is read.
 *
 *   npm run track        every test, one line each and one column for each car
 */
import { createCar, placeCar, stepCar, STEP_S } from '../src/core/car.ts'
import type { Car } from '../src/core/car.ts'
import { layCorner } from '../src/core/corner.ts'
import type { Corner, CornerSpec } from '../src/core/corner.ts'
import { FIRST, KINDS } from '../src/core/kinds.ts'
import type { Kind } from '../src/core/kinds.ts'

const G = 9.81
const DEG = 180 / Math.PI
const KMH = 3.6
/** The car is put back to this meter after every step, so that the pad never ends. */
const HERE_M = 100

export function pad(kind: Kind = FIRST, more: Partial<CornerSpec> = {}): Corner {
    const spec: CornerSpec = {
        id: 'pad',
        name: 'Pad',
        pieces: [[300, 0, 0]],
        startSpeed: 30,
        startN: 0,
        turnInM: 100,
        turnOutM: 200,
        ...more,
    }
    return layCorner(spec, kind)
}

export interface Hands {
    readonly steer: number
    readonly pedal: number
}

/** A car on the pad, and where it has been. */
export class Run {
    readonly car: Car = createCar()
    readonly pad: Corner
    x = 0
    y = 0
    alongM = 0
    timeS = 0
    /** Pull toward the middle of the bend and along the car, m/s2, over the last step. */
    across = 0

    constructor(corner: Corner, kmh: number) {
        this.pad = corner
        placeCar(this.car, corner)
        this.car.speed = kmh / KMH
        this.car.rimFront = this.car.speed
        this.car.rimRear = this.car.speed
        this.car.pedal = 0
        this.stay()
    }

    private stay(): void {
        const { car, pad: here } = this
        car.s = HERE_M
        car.x = here.x[HERE_M] ?? 0
        car.y = here.y[HERE_M] ?? 0
        car.n = 0
    }

    step(hands: Hands): void {
        const { car } = this
        const [x, y] = [car.x, car.y]
        const course = this.course
        stepCar(car, this.pad, hands.steer, hands.pedal)
        this.x += car.x - x
        this.y += car.y - y
        this.alongM += Math.hypot(car.x - x, car.y - y)
        this.timeS += STEP_S
        const turned = this.course - course
        this.across = (Math.atan2(Math.sin(turned), Math.cos(turned)) / STEP_S) * this.speed
        this.stay()
    }

    run(forS: number, hands: (timeS: number) => Hands, note?: () => void): void {
        for (let i = 0; i < forS / STEP_S; i++) {
            this.step(hands(i * STEP_S))
            note?.()
        }
    }

    get speed(): number {
        return Math.hypot(this.car.speed, this.car.side)
    }

    /** Where the car goes, which is not where it points. */
    get course(): number {
        return this.car.heading + Math.atan2(this.car.side, this.car.speed)
    }

    /** The angle between the two, in degrees: positive when the nose points into a left bend more than the car goes. */
    get slideDeg(): number {
        return -Math.atan2(this.car.side, this.car.speed) * DEG
    }

    /** The pedal that holds this speed. */
    hold(kmh: number): number {
        return Math.max(-0.4, Math.min(1, (kmh / KMH - this.car.speed) * 0.6 + 0.12))
    }
}

/** The slowest that `stepCar` lets a car go, m/s. */
const CRAWL_MS = 2.5

/** Seconds from standing to a speed, flat to the floor or with the best steady pedal. */
export function sprint(corner: Corner, toKmh: number): { flatS: number; bestS: number } {
    const drive = (pedal: number): number => {
        // The car cannot go slower than a crawl. What is missing below it takes as long as the same again above it.
        const run = new Run(corner, CRAWL_MS * KMH)
        let missingS = 0
        while (run.car.speed < toKmh / KMH && run.timeS < 60) {
            run.step({ steer: 0, pedal })
            missingS = run.car.speed < 2 * CRAWL_MS ? run.timeS : missingS
        }
        return run.timeS + missingS
    }
    let bestS = Infinity
    for (let pedal = 0.4; pedal <= 1.001; pedal += 0.02) {
        bestS = Math.min(bestS, drive(pedal))
    }
    return { flatS: drive(1), bestS }
}

/** Meters from a speed to a stop, with the pedal on the floor or with the best steady one. */
export function stopping(corner: Corner, fromKmh: number): { flatM: number; bestM: number; bestPedal: number } {
    const drive = (pedal: number): number => {
        const run = new Run(corner, fromKmh)
        while (run.car.speed > 3 && run.timeS < 60) {
            run.step({ steer: 0, pedal: -pedal })
        }
        return run.alongM + run.car.speed ** 2 / (2 * 9)
    }
    let [bestM, bestPedal] = [Infinity, 0]
    for (let pedal = 0.3; pedal <= 1.001; pedal += 0.02) {
        const meters = drive(pedal)
        if (meters < bestM) {
            ;[bestM, bestPedal] = [meters, pedal]
        }
    }
    return { flatM: drive(1), bestM, bestPedal }
}

export interface Circle {
    /** The most the car can turn at this speed, in g, and the thumb that gives it. */
    readonly mostG: number
    readonly thumb: number
    /** At that moment: how far the nose points in, and how hard each axle is pushed. */
    readonly slideDeg: number
    readonly pushFront: number
    readonly pushRear: number
    /** Pull that is left with the thumb all the way over, as a share of the most. */
    readonly fullThumb: number
    /** Degrees of front wheel for each g more, beyond what the circle itself needs: how much it understeers. */
    readonly gradientDeg: number
    /** Every thumb on the way there, with the pull and the push it gives. */
    readonly curve: readonly { readonly thumb: number; readonly g: number; readonly push: number; used: number }[]
}

/** A thumb that comes over so slowly that the car is always settled, at one speed. */
export function circle(corner: Corner, kmh: number, side = 1): Circle {
    const run = new Run(corner, kmh)
    run.run(1, () => ({ steer: 0, pedal: run.hold(kmh) }))
    const curve: { thumb: number; g: number; push: number; used: number }[] = []
    let best = { g: 0, thumb: 0, slideDeg: 0, pushFront: 0, pushRear: 0 }
    const angles: [number, number][] = []
    for (let thumb = 0; thumb <= 1.0001; thumb += 0.01) {
        let sum = 0
        let count = 0
        run.run(
            0.5,
            () => ({ steer: thumb * side, pedal: run.hold(kmh) }),
            () => {
                sum += run.across * side
                count += 1
            },
        )
        const g = sum / count / G
        const { car } = run
        curve.push({ thumb, g, push: Math.max(car.pushFront, car.pushRear), used: car.used })
        const bend = (g * G) / Math.max(1, run.speed ** 2)
        angles.push([g, (car.wheelAngle * side - Math.atan(2.6 * bend)) * DEG])
        if (g > best.g) {
            best = { g, thumb, slideDeg: run.slideDeg * side, pushFront: car.pushFront, pushRear: car.pushRear }
        }
    }
    const at = (share: number): [number, number] => angles.find(([g]) => g >= best.g * share) ?? [0, 0]
    const [low, high] = [at(0.1), at(0.4)]
    return {
        mostG: best.g,
        thumb: best.thumb,
        slideDeg: best.slideDeg,
        pushFront: best.pushFront,
        pushRear: best.pushRear,
        fullThumb: (curve.at(-1)?.g ?? 0) / best.g,
        gradientDeg: (high[1] - low[1]) / Math.max(0.01, high[0] - low[0]),
        curve,
    }
}

export interface Changed {
    /** Turning and pull after the time, as a share of before; the largest angle; and whether it spun. */
    readonly turnsAfter: number
    readonly pullAfter: number
    readonly mostSlideDeg: number
    readonly leastSlideDeg: number
    readonly spun: boolean
}

/**
 * Settled in a bend at a share of the most it can do, then the pedal goes somewhere else and the thumb stays. A share
 * that is never reached is a thumb all the way over.
 */
export function changePedal(corner: Corner, kmh: number, share: number, pedal: number, afterS = 1): Changed {
    const { curve, mostG } = circle(corner, kmh)
    const thumb = curve.find((at) => at.g >= mostG * share)?.thumb ?? 1
    const run = new Run(corner, kmh)
    run.run(3, () => ({ steer: thumb, pedal: run.hold(kmh) }))
    const [turned, pulled] = [run.car.yawRate, run.across]
    let [most, least] = [-Infinity, Infinity]
    let after = { turn: 0, pull: 0 }
    run.run(
        3,
        () => ({ steer: thumb, pedal }),
        () => {
            if (run.car.speed < 6) {
                return
            }
            most = Math.max(most, run.slideDeg)
            least = Math.min(least, run.slideDeg)
            if (run.timeS <= 3 + afterS) {
                after = { turn: run.car.yawRate, pull: run.across }
            }
        },
    )
    return {
        turnsAfter: after.turn / turned,
        pullAfter: after.pull / pulled,
        mostSlideDeg: most,
        leastSlideDeg: least,
        spun: most > 80,
    }
}

/** Seconds until the car turns with nine tenths of what a sudden thumb asks, and how far the turning overshoots. */
export function answer(corner: Corner, kmh: number, share: number): { riseS: number; over: number } {
    const { curve, mostG } = circle(corner, kmh)
    const thumb = curve.find((at) => at.g >= mostG * share)?.thumb ?? 0
    const run = new Run(corner, kmh)
    run.run(1, () => ({ steer: 0, pedal: run.hold(kmh) }))
    const pulls: number[] = []
    const turns: number[] = []
    run.run(
        2,
        () => ({ steer: thumb, pedal: run.hold(kmh) }),
        () => {
            pulls.push(run.across)
            turns.push(run.car.yawRate)
        },
    )
    const settled = pulls.slice(-120).reduce((sum, pull) => sum + pull, 0) / 120
    const turning = turns.slice(-120).reduce((sum, turn) => sum + turn, 0) / 120
    return { riseS: pulls.findIndex((pull) => pull >= settled * 0.9) * STEP_S, over: Math.max(...turns) / turning - 1 }
}

export interface Caught {
    /** Seconds until the car goes where it points again, or null if it spins. */
    readonly backS: number | null
    /** How far it swings to the other side. */
    readonly snapDeg: number
}

/** The tail is out by this much and still coming; a thumb does something, off the pedals. */
export function catchSlide(corner: Corner, kmh: number, slideDeg: number, steer: number, pedal = 0): Caught {
    const run = new Run(corner, kmh)
    const { car } = run
    const angle = slideDeg / DEG
    car.speed = (kmh / KMH) * Math.cos(angle)
    car.side = -(kmh / KMH) * Math.sin(angle)
    car.yawRate = 0.6
    let backS: number | null = null
    let snapDeg = 0
    let most = 0
    run.run(
        4,
        () => ({ steer, pedal }),
        () => {
            most = Math.max(most, run.slideDeg)
            if (backS === null && run.slideDeg < 2) {
                backS = run.timeS
            }
            snapDeg = Math.min(snapDeg, run.slideDeg)
        },
    )
    return { backS: most > 80 ? null : backS, snapDeg: -snapDeg }
}

/** A thumb that goes all the way over in this time: when the front passes a push, in seconds, and at its best. */
export function warning(corner: Corner, kmh: number, overS: number, heardAt: number): number {
    const run = new Run(corner, kmh)
    let heard = Infinity
    let best = Infinity
    run.run(
        overS + 1,
        (timeS) => ({ steer: Math.min(1, timeS / overS), pedal: run.hold(kmh) }),
        () => {
            const push = Math.max(run.car.pushFront, run.car.pushRear)
            heard = push >= heardAt ? Math.min(heard, run.timeS) : heard
            best = push >= 1 ? Math.min(best, run.timeS) : best
        },
    )
    return best - heard
}

const n1 = (value: number): string => value.toFixed(1)
const n2 = (value: number): string => value.toFixed(2)
const percent = (value: number): string => `${Math.round(value * 100)} %`

/** How hard a tire is pushed when it is first heard: src/app/sound.ts, and src/app/feel.ts for the cars that tell. */
const HEARD_AT = { late: 0.66, early: 0.3 }

/** Every test on one car, as a name and a number. */
export function report(kind: Kind): [string, string][] {
    const flat = pad(kind)
    const heardAt = kind === FIRST ? HEARD_AT.late : HEARD_AT.early
    const rows: [string, string][] = []
    const say = (name: string, text: string): void => {
        rows.push([name, text])
    }
    say('0 to 100 km/h', `${n2(sprint(flat, 100).flatS)} s`)
    const stop = stopping(flat, 100)
    say('100 km/h to 0, best pedal', `${n1(stop.bestM)} m`)
    say('100 km/h to 0, on the floor', `${n1(stop.flatM)} m`)
    for (const kmh of [80, 100, 180]) {
        const round = circle(flat, kmh)
        say(`circle at ${kmh} km/h`, `${n2(round.mostG)} g`)
        if (kmh === 100) {
            say('  rear tires then, share of best slip', percent(round.pushRear))
            say('  pull left with the thumb all over', percent(round.fullThumb))
            say('  understeer', `${n1(round.gradientDeg)} deg/g`)
            const heard = round.curve.find((at) => at.push >= heardAt)
            say('  grip in use when first heard', percent((heard?.g ?? 0) / round.mostG))
        }
    }
    say('first heard to best, thumb over in 0.5 s', `${n2(warning(flat, 100, 0.5, heardAt))} s`)
    const step = answer(flat, 100, 0.4)
    say('sudden thumb: to 90 % of the pull', `${n2(step.riseS)} s`)
    say('  turning overshoots by', percent(step.over))
    for (const [name, pedal, kmh, part] of [
        ['lift, 80 km/h', 0, 80, 0.95],
        ['brake a third, 100 km/h', -0.33, 100, 0.9],
        ['the same, closer to the limit', -0.33, 100, 0.95],
        ['half gas, 60 km/h', 0.5, 60, 0.95],
        ['full gas, 60 km/h', 1, 60, 0.95],
        ['the same, thumb all the way over', 1, 60, 2],
    ] as const) {
        const now = changePedal(flat, kmh, part, pedal)
        say(`${name}: turning after 1 s`, percent(now.turnsAfter))
        say('  largest slide in 3 s', `${Math.round(now.mostSlideDeg)} deg`)
    }
    for (const slide of [15, 30, 45]) {
        const gone = catchSlide(flat, 80, slide, 0)
        const [half, whole] = [-0.5, -1].map((thumb) => catchSlide(flat, 80, slide, thumb))
        say(`tail out ${slide} deg, thumb let go`, gone.backS === null ? 'spins' : `back in ${n2(gone.backS)} s`)
        const over = (caught?: Caught): string =>
            (caught?.backS ?? null) === null ? 'spins' : `${Math.round(caught?.snapDeg ?? 0)} deg`
        say('  half a thumb held against it: swings over', over(half))
        say('  a whole one', over(whole))
    }
    // A crest of 300 m radius, a bank of 0.42 as in The Bowl, and the two grips of Lantern Rain.
    for (const [name, spec] of [
        ['crest of 300 m, 100 km/h', { height: (s: number) => (-s * s) / 600 + s / 3 }],
        ['bank of 0.42, 100 km/h', { bank: () => -0.42 }],
        ['rain, 100 km/h', { grip: () => 0.7 }],
        ['rain, polished line, 100 km/h', { grip: () => 0.46 }],
    ] as const) {
        const there = circle(pad(kind, spec), 100)
        say(name, `${n2(there.mostG)} g`)
        if (name.startsWith('rain,')) {
            say('  thumb at which it lets go', n2(there.thumb))
        }
    }
    say('rain, 100 km/h to 0', `${n1(stopping(pad(kind, { grip: () => 0.7 }), 100).bestM)} m`)
    return rows
}

if (process.argv[1]?.endsWith('track.ts') === true) {
    const reports = KINDS.map((kind) => report(kind))
    console.log(`${''.padEnd(44)}${KINDS.map((kind) => kind.name.padStart(16)).join('')}`)
    for (const [i, [name]] of (reports[0] ?? []).entries()) {
        console.log(name.padEnd(44) + reports.map((rows) => (rows[i]?.[1] ?? '').padStart(16)).join(''))
    }
}
