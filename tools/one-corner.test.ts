import assert from 'node:assert/strict'
import test from 'node:test'

import { createCar, pedalLimits, placeCar, stepCar, thumbLimit } from '../src/core/car.ts'
import type { Car } from '../src/core/car.ts'
import { coachNow } from '../src/core/coach.ts'
import { longPedal, longPedalHeight } from '../src/core/controls.ts'
import { layCorner } from '../src/core/corner.ts'
import type { Corner, CornerSpec } from '../src/core/corner.ts'
import { CORNERS } from '../src/core/corners.ts'
import { Recorder, drivePlan, isOff } from '../src/core/driver.ts'
import { Help } from '../src/core/help.ts'
import { FIRST, KINDS } from '../src/core/kinds.ts'
import type { Kind } from '../src/core/kinds.ts'
import { createRng } from '../src/core/rng.ts'
import { BETTER, betterOf, clumsyDrive, mend } from './bot.ts'
import type { Faults } from './bot.ts'
import { AFTER, BEFORE, HELPED, shareOnRoad, unsteady } from './newcomer.ts'

const FLAT = {
    id: 'flat',
    name: 'Flat',
    pieces: [[900, 0, 0]],
    startSpeed: 30,
    startN: 0,
    turnInM: 300,
    turnOutM: 600,
} as const satisfies CornerSpec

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

test('the mark on the steering ring is where the front tires give their most', () => {
    for (const kind of KINDS) {
        const flat = layCorner(FLAT, kind)
        for (const part of [0.9, 1.1]) {
            const car = createCar()
            placeCar(car, flat)
            for (let i = 0; i < 400; i++) {
                stepCar(car, flat, thumbLimit(car, flat) * part, 0.3)
            }
            assert.equal(car.pushFront > 1, part > 1, `${kind.id}: ${car.pushFront}`)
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
        // An engine that holds back keeps the nose a little lower.
        assert.ok(highest > (kind.engineBrakeN > 0 ? -0.4 : 0.3), `${kind.id}: ${highest}`)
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
        const flatOut = drivePlan(corner, { n: better.plan.n, pedal: better.plan.pedal.map(() => 1) }, 14)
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
    const corner = layCorner(CORNERS[0] ?? FLAT)
    const help = new Help(corner)
    const car = createCar()
    placeCar(car, corner)
    for (let i = 0; i < 1500; i++) {
        const asked = Math.sin(i / 90)
        const given = help.ease(car, corner, asked)
        assert.ok(given <= Math.max(asked, 0) + 1e-9)
        stepCar(car, corner, 0, given)
    }
})
