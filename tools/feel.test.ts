import assert from 'node:assert/strict'
import { test } from 'node:test'

import { colorPush, tell } from '../src/app/feel.ts'
import { createCar } from '../src/core/car.ts'
import { steerCurve, steerPart } from '../src/core/controls.ts'

test('the mark on the steering ring stands where the thumb would', () => {
    for (let steer = 0; steer <= 1; steer += 0.05) {
        assert.ok(Math.abs(steerCurve(steerPart(steer)) - steer) < 1e-9, String(steer))
    }
})

test('the tires tell more the harder they are pushed, from a third of their best on', () => {
    const car = createCar()
    car.speed = 30
    const told = { front: 0, rear: 0, frontGone: 0, rearGone: 0 }
    let [last, lastColor] = [0, 0]
    for (let push = 0; push < 3; push += 0.05) {
        car.pushFront = push
        tell(car, told)
        const sum = told.front + told.frontGone
        assert.ok(sum >= last && colorPush(push) >= lastColor, String(push))
        assert.equal(told.front > 0, push > 0.3 + 1e-9, String(push))
        assert.equal(told.rear, 0, 'the rear is told apart')
        ;[last, lastColor] = [sum, colorPush(push)]
    }
    assert.equal(last, 2)
})
