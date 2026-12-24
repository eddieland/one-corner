import assert from 'node:assert/strict'
import test from 'node:test'

import { createCar, pedalLimits, placeCar, stepCar, thumbLimit } from '../src/core/car.ts'
import type { Car } from '../src/core/car.ts'
import { coachNow } from '../src/core/coach.ts'
import { longPedal, longPedalHeight } from '../src/core/controls.ts'
import { layCorner } from '../src/core/corner.ts'
import type { Corner, CornerSpec } from '../src/core/corner.ts'
import { CORNERS } from '../src/core/corners.ts'
import { Recorder, drivePlan, isOff, steerAlong } from '../src/core/driver.ts'
import type { Drive } from '../src/core/driver.ts'
import { Help } from '../src/core/help.ts'
import { FIRST, KINDS, LIVELY, STEADY } from '../src/core/kinds.ts'
import type { Kind } from '../src/core/kinds.ts'
import { createRng } from '../src/core/rng.ts'
import { BETTER, betterOf, clumsyDrive, mend } from './bot.ts'
import type { Faults } from './bot.ts'
import { AFTER, BEFORE, HELPED, firstDrive, shareOnRoad, unsteady } from './newcomer.ts'
import type { Controls } from './newcomer.ts'

const FLAT = {
    id: 'flat',
    name: 'Flat',
    pieces: [[900, 0, 0]],
    startSpeed: 30,
    startN: 0,
    turnInM: 300,
    turnOutM: 600,
} as const satisfies CornerSpec

const cornerOf = (id: string): CornerSpec => CORNERS.find((spec) => spec.id === id) ?? assert.fail(id)

/** How hard the car turns after a second, in m/s2, with this pedal. */
function turnsWith(kind: Kind, pedal: number): number {
    const flat = layCorner(FLAT, kind)
    const car = createCar()
    placeCar(car, flat)
    for (let i = 0; i < 160; i++) {
        stepCar(car, flat, i > 60 ? 0.6 : 0, pedal)
    }
    return car.lean
}

test('a car with a little brake left turns better than one on the gas, and a locked one hardly turns', () => {
    for (const kind of KINDS) {
        assert.ok(turnsWith(kind, -0.3) > turnsWith(kind, 0.8), kind.id)
        assert.ok(turnsWith(kind, -1) < turnsWith(kind, -0.3) * 0.4, kind.id)
    }
})

test('the first car drives as it did before there were others', () => {
    // Its times are the ones people have kept. A change here needs a new name for the store.
    const times = CORNERS.map((spec) => betterOf(layCorner(spec, FIRST)).timeS.toFixed(3))
    assert.deepEqual(times, ['8.864', '11.536', '9.000', '11.823', '9.978', '8.908', '11.890', '10.307'])
})

/** Half a second on this brake, on a straight road. */
function brakes(kind: Kind, brake: number): { car: Car; flat: Corner } {
    const flat = layCorner(FLAT, kind)
    const car = createCar()
    placeCar(car, flat)
    for (let i = 0; i < 120; i++) {
        stepCar(car, flat, 0, -brake)
    }
    return { car, flat }
}

test('a car whose wheels turn by themselves locks them on a full brake and lets them go again', () => {
    for (const kind of KINDS.filter((one) => one.wheels)) {
        const { car, flat } = brakes(kind, 1)
        assert.ok(car.rimFront < car.speed * 0.02, kind.id)
        for (let i = 0; i < 120; i++) {
            stepCar(car, flat, 0, 0)
        }
        assert.ok(car.rimFront > car.speed * 0.98, kind.id)
    }
})

test('the red mark on the long pedal is where the front wheels lock', () => {
    for (const kind of KINDS) {
        const limits = { gas: 0, brake: 0 }
        const { car, flat } = brakes(kind, 0.75)
        pedalLimits(car, flat, limits)
        assert.ok(brakes(kind, limits.brake - 0.05).car.pushFront < 1, kind.id)
        assert.ok(brakes(kind, limits.brake + 0.07).car.pushFront > 1, kind.id)
    }
})

test('the marks on the steering ring are where the front tires give their most, each side for itself', () => {
    for (const kind of KINDS) {
        const flat = layCorner(FLAT, kind)
        for (const [side, part] of ([1, -1] as const).flatMap((way) => [[way, 0.9] as const, [way, 1.1] as const])) {
            const car = createCar()
            placeCar(car, flat)
            for (let i = 0; i < 400; i++) {
                stepCar(car, flat, side * thumbLimit(car, flat, side) * part, 0.3)
            }
            assert.equal(car.pushFront > 1, part > 1, `${kind.id}: ${car.pushFront}`)
            const back = thumbLimit(car, flat, side === 1 ? -1 : 1)
            assert.ok(back < thumbLimit(car, flat, side) - 0.1, `${kind.id}: the way back out of a bend is shorter`)
        }
    }
})

test('braking moves the nose down and lets it come back up past level', () => {
    for (const kind of KINDS) {
        const flat = layCorner(FLAT, kind)
        const car = createCar()
        placeCar(car, flat)
        let highest = -9
        for (let i = 0; i < 480; i++) {
            stepCar(car, flat, 0, i < 200 ? -0.7 : 0)
            if (i === 199) {
                assert.ok(car.dive < -7, kind.id)
            }
            highest = Math.max(highest, car.dive)
        }
        assert.ok(highest > 0.3, `${kind.id}: ${highest}`)
    }
})

test('the better driver stays on every road and drives the time in the file', () => {
    for (const kind of KINDS) {
        for (const spec of CORNERS) {
            const drive = betterOf(layCorner(spec, kind))
            assert.ok(!isOff(drive), `${kind.id} ${spec.id}`)
            assert.ok(Math.abs(drive.timeS - (BETTER[kind.id]?.[spec.id]?.timeS ?? 0)) < 0.02, `${kind.id} ${spec.id}`)
        }
    }
})

test('the same plan drives the same drive', () => {
    for (const kind of KINDS) {
        for (const spec of CORNERS) {
            const corner = layCorner(spec, kind)
            const better = betterOf(corner)
            assert.deepEqual(drivePlan(corner, better.plan)?.n, better.n)
            // Phones round the last digit of a sine differently: a plan must not hang on it.
            const nearly = { ...better.plan, pedal: better.plan.pedal.map((pedal) => pedal * (1 - 1e-6)) }
            const close = drivePlan(corner, nearly)
            assert.ok(close !== null && Math.abs(close.timeS - better.timeS) < 0.005, `${kind.id} ${spec.id}`)
        }
    }
})

for (const kind of KINDS) {
    test(`a bot that only listens to the coach gets faster on every corner: ${kind.name}`, () => {
        for (const spec of CORNERS) {
            const corner = layCorner(spec, kind)
            const better = betterOf(corner)
            const rng = createRng(3).fork(spec.id)
            let faults: Faults = { earlyM: 16, drop: 1, gasM: 9, middle: 0.8, shake: 0.35, caution: 0.22 }
            let first = 0
            let best = Infinity
            for (let i = 0; i < 8; i++) {
                const drive = clumsyDrive(corner, better, faults, rng)
                const hint = coachNow(corner, drive, better)
                assert.ok(isOff(drive) || hint.worthS <= drive.timeS - better.timeS + 0.05, `${spec.id}: ${hint.text}`)
                first = i === 0 ? drive.timeS : first
                best = isOff(drive) ? best : Math.min(best, drive.timeS)
                faults = mend(faults, hint)
            }
            assert.ok(best < first - 0.5, `${spec.id}: ${first} to ${best}`)
            assert.ok(best > better.timeS, `${spec.id}: the clumsy bot beats the better driver`)
        }
    })
}

test('a car that leaves the road hears what its own thumbs did', () => {
    for (const [spec, kind] of CORNERS.flatMap((one) => KINDS.map((car) => [one, car] as const))) {
        const corner = layCorner(spec, kind)
        const better = betterOf(corner)
        // Flat out along the better line: only the brake is missing.
        const flatOut = drivePlan(corner, { ...better.plan, pedal: better.plan.pedal.map(() => 1) }, 14)
        if (flatOut !== null) {
            assert.ok(isOff(flatOut), spec.id)
        }
        const car = createCar()
        placeCar(car, corner)
        const recorder = new Recorder(corner)
        for (let i = 0; i < 5000 && Math.abs(car.n) < 12 && !recorder.note(car); i++) {
            stepCar(car, corner, 0, 1)
        }
        const hint = coachNow(corner, recorder.giveUp(), better)
        if (corner.spec.id === 'elbow' || corner.spec.id === 'goat') {
            assert.match(hint.text, /never touched the brake/u, spec.id)
        }
        assert.ok(hint.kind === 'brake' || hint.kind === 'line' || hint.kind === 'gas', `${spec.id}: ${hint.text}`)
    }
})

test('the long pedal says where to stand for every amount, with nothing at the coasting mark', () => {
    for (const amount of [-1, -0.5, 0, 0.3, 1]) {
        assert.ok(Math.abs(longPedal(longPedalHeight(amount)) - amount) < 1e-9, String(amount))
    }
})

test('a shaking thumb is steadier on the new pedal and the new steering than on the old ones', () => {
    for (const amount of [0.5, -0.5]) {
        assert.ok(unsteady(AFTER.pedal, AFTER.pedalPx(amount)) < 0.7 * unsteady(BEFORE.pedal, BEFORE.pedalPx(amount)))
    }
    assert.ok(unsteady(AFTER.steer, 0) < 0.7 * unsteady(BEFORE.steer, 0))
})

test('with the help on, a newcomer with a late and shaking thumb gets round every corner within three tries', () => {
    for (const [spec, kind] of CORNERS.flatMap((one) => KINDS.map((car) => [one, car] as const))) {
        const share = shareOnRoad(layCorner(spec, kind), HELPED, 12)
        assert.ok(share.onRoad >= 0.85 && share.withinThree === 1, `${kind.id} ${spec.id}: ${JSON.stringify(share)}`)
    }
})

test('the help only ever takes gas away: it never gives more than the thumb asks for', () => {
    for (const [spec, kind] of CORNERS.flatMap((one) => KINDS.map((car) => [one, car] as const))) {
        const corner = layCorner(spec, kind)
        const help = new Help(corner)
        const car = createCar()
        placeCar(car, corner)
        for (let i = 0; i < 1500; i++) {
            const asked = Math.sin(i / 90)
            const given = help.ease(car, corner, asked)
            assert.ok(given <= Math.max(asked, 0) + 1e-9, `${kind.id} ${spec.id}`)
            stepCar(car, corner, Math.sin(i / 70) * 0.6, given)
        }
    }
})

test('the wheel that the help brakes only ever holds a swing back, and costs nothing in a steady bend', () => {
    for (const kind of KINDS.filter((one) => one.wheels)) {
        for (const bank of [0, -0.42]) {
            const bend = layCorner({ ...FLAT, pieces: [[900, 0.008, 0.008]], bank: () => bank }, kind)
            // The same car twice, one step long: with the help's hold on the tail and without.
            for (const yawRate of [-0.2, 0, 0.1, 0.35, 0.8, 1.5]) {
                const [held, free] = [4500, 0].map((guardNm) => {
                    const car = createCar()
                    placeCar(car, bend)
                    Object.assign(car, { yawRate, guardNm })
                    stepCar(car, bend, 0.3, 0)
                    return car
                })
                assert.ok(Math.abs(held?.yawRate ?? 9) <= Math.abs(free?.yawRate ?? 0) + 1e-12, `${kind.id} ${yawRate}`)
            }
            const middle = new Float32Array(bend.lengthM + 1)
            const settled = createCar()
            placeCar(settled, bend)
            const hold = (car: Car, steps: number): void => {
                for (let i = 0; i < steps; i++) {
                    stepCar(car, bend, steerAlong(car, bend, middle), 0.2)
                }
            }
            hold(settled, 720)
            assert.ok(Math.abs(settled.n) < 2, `${kind.id} is on the road: ${settled.n}`)
            const [held, free] = [4500, 0].map((guardNm) => {
                const car = { ...settled, guardNm }
                hold(car, 240)
                return car.speed
            })
            assert.ok(Math.abs((held ?? 0) - (free ?? 9)) < 0.001, `${kind.id}, bank ${bank}: ${held} and ${free}`)
        }
    }
})

/** Newcomers' drives, kept as the page keeps them, with how far the tail was out in the last 45 m of each. */
function newcomers(
    corner: Corner,
    controls: Controls,
    people: number,
): { drive: Drive; done: boolean; tailDeg: number }[] {
    return Array.from({ length: people }, (_, person) => {
        const rng = createRng(500 + person).fork(corner.spec.id)
        const recorder = new Recorder(corner)
        const tail: [number, number][] = []
        const time = firstDrive(corner, controls, rng.range(0.9, 2), rng, (car) => {
            recorder.note(car)
            const angle = -Math.atan2(car.side, Math.max(4, car.speed)) * Math.sign(car.yawRate)
            tail.push([car.s, car.pushRear > 1.35 ? 90 : (angle * 180) / Math.PI])
        })
        const from = (tail.at(-1)?.[0] ?? 0) - 45
        const tailDeg = Math.max(...tail.filter(([s]) => s > from).map(([, deg]) => deg))
        return { drive: time === null ? recorder.giveUp() : recorder.drive, done: time !== null, tailDeg }
    })
}

test('whoever hears that the tail came round had a tail that did', () => {
    let told = 0
    for (const [spec, kind] of CORNERS.flatMap((one) => KINDS.map((car) => [one, car] as const))) {
        const corner = layCorner(spec, kind)
        for (const { drive, done, tailDeg } of newcomers(corner, AFTER, 20)) {
            if (!done && coachNow(corner, drive, betterOf(corner)).text.includes('tail came round')) {
                told += 1
                assert.ok(tailDeg > 8, `${kind.id} ${spec.id}: ${tailDeg}`)
            }
        }
    }
    assert.ok(told > 10, String(told))
})

test('a drive with the help on can be driven again by the coach, held tail and all', () => {
    for (const kind of KINDS) {
        const missed = CORNERS.map((spec) => {
            const corner = layCorner(spec, kind)
            return newcomers(corner, HELPED, 10).filter(({ drive, done }) => {
                const { n, pedal, guardNm } = drive
                const again = done ? drivePlan(corner, { n, pedal, guardNm }) : null
                return done && (again === null || Math.abs(again.timeS - drive.timeS) > 0.25)
            }).length
        }).reduce((sum, count) => sum + count, 0)
        // The others have their speeds held as well, and then every one of them is.
        assert.ok(missed <= 28, `${kind.id}: ${missed} of 80`)
    }
})

test('a plan is driven with the hold on the tail that it names', () => {
    const corner = layCorner(cornerOf('elbow'), LIVELY)
    const { plan } = betterOf(corner)
    // The better driver slides enough for the held wheel to matter.
    const [held, same, free] = [4500, 4500, 0].map((guardNm) => drivePlan(corner, { ...plan, guardNm }))
    assert.equal(held?.guardNm, 4500, 'and the drive remembers it')
    assert.equal(held.timeS, same?.timeS)
    assert.ok(Math.abs(held.timeS - (free?.timeS ?? held.timeS)) > 0.05, `${held.timeS} and ${free?.timeS}`)
})

test('the wheel that the help brakes holds less in the rain than on a dry road', () => {
    const [dry, wet] = [false, true].map((rain) => {
        const road = layCorner({ ...FLAT, ...(rain ? { grip: () => 0.4 } : {}) }, LIVELY)
        const [held, free] = [4500, 0].map((guardNm) => {
            const car = createCar()
            placeCar(car, road)
            Object.assign(car, { yawRate: 2, guardNm })
            stepCar(car, road, 0, 0)
            return car.yawRate
        })
        return (free ?? 0) - (held ?? 0)
    })
    assert.ok((wet ?? 9) > 0 && (wet ?? 9) < (dry ?? 0) * 0.6, `${dry} dry, ${wet} wet`)
})

test('the coach names no time that only holding the speeds of a drive has cost', () => {
    // This drive cannot be driven again freely. Its gas was once said to be worth 0.87 s, and wins 0.11 s. Then its
    // brake was said to be worth 1.56 s: that is what it would cost the better driver.
    const corner = layCorner(cornerOf('elbow'), LIVELY)
    const { drive } = newcomers(corner, HELPED, 9)[8] ?? assert.fail('nobody drove')
    const hint = coachNow(corner, drive, betterOf(corner))
    assert.ok(hint.worthS < 0.16, `${hint.kind} ${hint.worthS}`)
})

test('the coach shows no time that only the speeds of the better driver have won', () => {
    // Letting go of the brake later was once said to be worth 1.80 s here. What won it was more gas.
    const corner = layCorner(cornerOf('bowl'), STEADY)
    const { drive } = newcomers(corner, HELPED, 5)[4] ?? assert.fail('nobody drove')
    const hint = coachNow(corner, drive, betterOf(corner))
    assert.equal(hint.kind, 'release')
    assert.ok(hint.worthS < 0.025, String(hint.worthS))
})

test('the coach counts a time from the drive itself, not from a slower repeat of it', () => {
    // The change wins 0.90 s here. Counted from the repeat it was 1.02 s.
    const corner = layCorner(cornerOf('lantern'), LIVELY)
    const { drive } = newcomers(corner, AFTER, 4)[3] ?? assert.fail('nobody drove')
    const { worthS } = coachNow(corner, drive, betterOf(corner))
    assert.ok(worthS > 0.85 && worthS < 0.95, String(worthS))
})

test('the coach asks about a helped drive with the hold of the help', () => {
    const corner = layCorner(cornerOf('shell'), LIVELY)
    const { drive } = newcomers(corner, HELPED, 8)[7] ?? assert.fail('nobody drove')
    const says = (guardNm: number): string => coachNow(corner, { ...drive, guardNm }, betterOf(corner)).text
    assert.notEqual(says(drive.guardNm), says(0))
})
