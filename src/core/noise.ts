/** Value noise: a hash at every whole-number place of a grid, blended smoothly in between. */

/** Scramble one 32-bit integer into another: the finishing step of MurmurHash3. */
function scramble(value: number): number {
    let h = value
    h ^= h >>> 16
    h = Math.imul(h, 0x85ebca6b)
    h ^= h >>> 13
    h = Math.imul(h, 0xc2b2ae35)
    h ^= h >>> 16
    return h >>> 0
}

/** A number in [0, 1) for a grid place. A scramble after each input is what stops stripes along the diagonals. */
export function hashAt(seed: number, x: number, z: number): number {
    let h = scramble(seed ^ 0x9e3779b9)
    h = scramble(h ^ x)
    h = scramble(h ^ z)
    return h / 4294967296
}

/** Smoothstep: flat at both ends, so that no crease shows along the grid lines. */
function ease(t: number): number {
    return t * t * (3 - 2 * t)
}

/** A value in [0, 1). One unit of x or z is one grid square. */
export function valueNoise2(seed: number, x: number, z: number): number {
    const x0 = Math.floor(x)
    const z0 = Math.floor(z)
    const tx = ease(x - x0)
    const tz = ease(z - z0)
    const a = hashAt(seed, x0, z0)
    const b = hashAt(seed, x0 + 1, z0)
    const c = hashAt(seed, x0, z0 + 1)
    const d = hashAt(seed, x0 + 1, z0 + 1)
    const near = a + (b - a) * tx
    const far = c + (d - c) * tx
    return near + (far - near) * tz
}
