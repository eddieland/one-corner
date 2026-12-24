import assert from 'node:assert/strict'
import test from 'node:test'

import { FIRST } from '../src/core/kinds.ts'
import { Run, changePedal, circle, pad, report, stopping } from './track.ts'

test('the pad has no end: a car that circles for a minute is still on it, at the same speed and pull', () => {
    const run = new Run(pad(), 80)
    const hands = (): { steer: number; pedal: number } => ({ steer: 0.4, pedal: run.hold(80) })
    run.run(5, hands)
    const early = run.across
    run.run(60, hands)
    assert.ok(Math.abs(run.across - early) < 0.01)
    assert.ok(Math.abs(run.speed * 3.6 - 80) < 5)
})

test('a circle to the left pulls as hard as one to the right', () => {
    assert.ok(Math.abs(circle(pad(), 100, 1).mostG - circle(pad(), 100, -1).mostG) < 0.005)
})

test('the pull measured on the pad is what the circle that was driven asks for', () => {
    const run = new Run(pad(), 90)
    run.run(4, () => ({ steer: 0.3, pedal: run.hold(90) }))
    // Half a turn later the car is one diameter away.
    const [x, y, course] = [run.x, run.y, run.course]
    while (run.course < course + Math.PI) {
        run.step({ steer: 0.3, pedal: run.hold(90) })
    }
    const radius = Math.hypot(run.x - x, run.y - y) / 2
    assert.ok(Math.abs(run.speed ** 2 / radius - run.across) < 0.15)
})

test('stopping from twice the speed takes about four times the road', () => {
    const [slow, fast] = [stopping(pad(), 60).bestM, stopping(pad(), 120).bestM]
    assert.ok(fast / slow > 3.4 && fast / slow < 4.2, String(fast / slow))
})

test('a pedal that stays where it was changes nothing', () => {
    const same = changePedal(pad(), 80, 0.6, 0.2, 0.2)
    assert.ok(Math.abs(same.pullAfter - 1) < 0.1)
})

test('the track gives the same numbers twice', () => {
    assert.deepEqual(report(FIRST), report(FIRST))
})
