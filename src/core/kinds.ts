/**
 * The cars to choose from. They share weight, power, size and the curve of the tire; what differs is what the car does
 * near its limit. Every number that was changed has its own entry, so that each can be judged alone (tools/track.ts).
 */

export interface Kind {
    readonly id: string
    /** What it is called on the start screen. */
    readonly name: string
    /**
     * False is the first car: a pedal asks for a share of the grip, and whatever it asks for is there at once. True
     * gives the wheels a speed of their own, so that they lock and spin over time, and one grip for every direction.
     */
    readonly wheels: boolean
    /** Grip of the rear tires against the front ones. Nearer to 1 and the rear is nearer to its own limit. */
    readonly rearGrip: number
    /** Part of the air's push that a wing takes from the front wheels to the rear ones: steady when it is fast. */
    readonly airBack: number
    /** How hard the car itself holds back a turn that is faster than its path, Nm for each rad/s. No real car does. */
    readonly handsNm: number
    /** How fast the front wheels can be turned, rad/s: the hands of whoever sits in it. */
    readonly turnRate: number
    /** How far a tire rolls until it has answered, in meters. */
    readonly delayM: number
    /** What the engine holds back with no gas, in newtons. */
    readonly engineBrakeN: number
    /** Strength of the brakes against the first car's. Weaker ones lock nearer the end of the pedal. */
    readonly brakes: number
    /** Whether a bank presses the car onto the road, as well as holding it. */
    readonly presses: boolean
    /** How much of the slip that a dry tire likes is left when there is no grip at all: 1 is no change in the wet. */
    readonly wetSlip: number
}

/** The car as it was before there was a choice. Its better drivers and everybody's times are made with it. */
export const FIRST: Kind = {
    id: 'first',
    name: 'As before',
    wheels: false,
    rearGrip: 1.05,
    airBack: 0,
    handsNm: 5200,
    turnRate: Infinity,
    delayM: 0,
    engineBrakeN: 0,
    brakes: 1,
    presses: false,
    wetSlip: 1,
}

/** Wheels, tires and balance as a real car has them; its own hands still hold back most of a swing. */
export const STEADY: Kind = {
    id: 'steady',
    name: 'Steady',
    wheels: true,
    rearGrip: 1.06,
    airBack: 0.2,
    handsNm: 3500,
    turnRate: 4,
    delayM: 0.2,
    engineBrakeN: 400,
    brakes: 0.9,
    presses: true,
    wetSlip: 0.4,
}

/** The same car with its rear nearer the limit and hardly anything held back: more
 * gas and more brake than it can take are answered with a slide. */
export const LIVELY: Kind = {
    ...STEADY,
    id: 'lively',
    name: 'Lively',
    rearGrip: 1.04,
    airBack: 0.25,
    handsNm: 1200,
    turnRate: 2.5,
}

export const KINDS: readonly Kind[] = [FIRST, STEADY, LIVELY]

/** The car with this id, or the first one. */
export function kindOf(id: string | null | undefined): Kind | undefined {
    return KINDS.find((kind) => kind.id === id)
}
