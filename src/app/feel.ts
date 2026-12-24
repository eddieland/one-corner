/**
 * What the tires tell, before they let go. A real driver has the wheel in the hands and the seat at the back; here the
 * ears and eyes have to do. A tire has used three quarters of its grip at a third of its best slip, and nearly all of
 * it at two thirds, so whoever waits for the last third hears of it too late. The telling starts at that first third.
 */
import type { Car } from '../core/car.ts'

const STARTS = 0.3
const LETS_GO = 1.02

export interface Told {
    /** 0 is a tire with grip to spare, 1 one that gives its best. */
    front: number
    rear: number
    /** How far past its best each axle is: 0 still holds, 1 has let go for good. */
    frontGone: number
    rearGone: number
}

/** The front and the rear are told apart: one runs wide, the other comes round, and each needs another thumb. */
export function tell(car: Car, out: Told): Told {
    const calm = Math.min(1, car.speed / 12)
    out.front = works(car.pushFront) * calm
    out.rear = works(car.pushRear) * calm
    out.frontGone = gone(car.pushFront) * calm
    out.rearGone = gone(car.pushRear) * calm
    return out
}

function works(push: number): number {
    return Math.max(0, Math.min(1, (push - STARTS) / (1 - STARTS)))
}

function gone(push: number): number {
    return Math.max(0, Math.min(1, (push - LETS_GO) / 0.8))
}

/** The color of a tire knows slip only from 0.62 on. This moves the start to where the telling starts. */
export function colorPush(push: number): number {
    return push >= 1 ? push : push < STARTS ? 0 : 0.62 + ((push - STARTS) / (1 - STARTS)) * 0.38
}
