/**
 * All sound is made here, from oscillators and noise. The tires sing: a rising note near their best, a howl once
 * they are past it, so that a thumb can find the limit without the eyes leaving the road.
 */
import type { Car } from '../core/car.ts'
import { tell } from './feel.ts'

export interface Sound {
    /** Call from a touch: phones allow sound only then. */
    wake: () => void
    /** With `tells`, the tires are heard long before they let go, and the front sounds different from the rear. */
    drive: (car: Car, offRoad: number, running: boolean, tells: boolean, wet: boolean) => void
    /** One tenth falling off the ladder. `step` counts them, so that they climb in pitch. */
    tick: (step: number) => void
    stamp: () => void
    best: () => void
    off: () => void
    quiet: () => void
}

const GEARS = [15, 23, 31, 39, 47, 60]

function noiseBuffer(context: BaseAudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const data = buffer.getChannelData(0)
    // A fixed scramble: noise needs no real randomness.
    let state = 1
    for (let i = 0; i < data.length; i++) {
        state = Math.imul(state, 48271) % 0x7fffffff
        data[i] = state / 0x40000000
    }
    return buffer
}

/** Every voice of the car, running and silent. */
function build(ctx: BaseAudioContext) {
    const squeeze = ctx.createDynamicsCompressor()
    squeeze.threshold.value = -14
    squeeze.ratio.value = 6
    const master = ctx.createGain()
    master.gain.value = 0.85
    master.connect(squeeze).connect(ctx.destination)
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer(ctx)
    noise.loop = true
    noise.start()

    // Engine: two saws and a square an octave down, through a soft clip and a filter that the gas opens.
    const engine = ctx.createGain()
    engine.gain.value = 0
    const clip = ctx.createWaveShaper()
    clip.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 2.6))
    const throat = ctx.createBiquadFilter()
    throat.type = 'lowpass'
    throat.Q.value = 1.4
    const out = ctx.createGain()
    clip.connect(throat).connect(engine).connect(out).connect(master)
    const voices = (
        [
            ['sawtooth', 1, 0.42],
            ['sawtooth', 1.503, 0.2],
            ['square', 0.5, 0.34],
            ['triangle', 3.01, 0.12],
        ] as const
    ).map(([type, ratio, level]) => {
        const voice = ctx.createOscillator()
        voice.type = type
        const gain = ctx.createGain()
        gain.gain.value = level
        voice.connect(gain).connect(clip)
        voice.start()
        return { voice, ratio }
    })

    const band = (type: BiquadFilterType, hz: number, q: number): { filter: BiquadFilterNode; gain: GainNode } => {
        const filter = ctx.createBiquadFilter()
        filter.type = type
        filter.frequency.value = hz
        filter.Q.value = q
        const gain = ctx.createGain()
        gain.gain.value = 0
        noise.connect(filter).connect(gain).connect(master)
        return { filter, gain }
    }
    const wind = band('lowpass', 500, 0.3)
    const scrub = band('bandpass', 1100, 3)
    const gravel = band('lowpass', 210, 1.2)

    const howl = ctx.createGain()
    howl.gain.value = 0
    const howlTone = ctx.createBiquadFilter()
    howlTone.type = 'bandpass'
    howlTone.frequency.value = 1500
    howlTone.Q.value = 0.8
    howlTone.connect(howl).connect(master)
    const cries = [1, 1.267].map((ratio) => {
        const cry = ctx.createOscillator()
        cry.type = 'sawtooth'
        cry.connect(howlTone)
        cry.start()
        return { cry, ratio }
    })

    // The front, only for the cars that tell: a low, rough groan. It flutters once the front runs wide.
    const groan = ctx.createGain()
    groan.gain.value = 0
    const groanTone = ctx.createBiquadFilter()
    groanTone.type = 'bandpass'
    groanTone.frequency.value = 620
    groanTone.Q.value = 1.1
    const flutter = ctx.createGain()
    flutter.connect(groanTone).connect(groan).connect(master)
    const beat = ctx.createOscillator()
    beat.frequency.value = 23
    const beats = ctx.createGain()
    beats.gain.value = 0
    beat.connect(beats).connect(flutter.gain)
    beat.start()
    const low = ctx.createOscillator()
    low.type = 'sawtooth'
    low.connect(flutter)
    low.start()
    noise.connect(flutter)
    return { master, engine, throat, voices, wind, scrub, gravel, howl, cries, groan, beats, low, out }
}

export function createSound(
    open: () => BaseAudioContext = () => new AudioContext({ latencyHint: 'interactive' }),
): Sound {
    let context: BaseAudioContext | null = null
    let nodes: ReturnType<typeof build> | null = null
    let gear = 0
    let shiftUntil = 0

    const ease = (param: AudioParam, value: number, overS = 0.04): void => {
        if (context !== null) {
            param.setTargetAtTime(value, context.currentTime, overS)
        }
    }

    const told = { front: 0, rear: 0, frontGone: 0, rearGone: 0 }
    /**
     * Rubber that works hisses, louder and higher as it nears its best. Then it lets go, and each end has its own word:
     * the front groans and flutters, the rear howls and falls in pitch. Water hisses and does not howl.
     */
    const sing = (voices: ReturnType<typeof build>, car: Car, dry: number, wet: boolean): void => {
        const { front, rear, frontGone, rearGone } = tell(car, told)
        const most = Math.max(front, rear)
        const gone = Math.max(frontGone, rearGone)
        const now = context?.currentTime ?? 0
        // The engine steps back for the tires: on the gas out of a bend it would cover them.
        ease(voices.out.gain, 1 - 0.35 * most * dry, 0.05)
        ease(voices.scrub.gain.gain, dry * (most * 0.22 + most ** 3 * 0.2 + gone * 0.1), 0.02)
        ease(voices.scrub.filter.frequency, 520 + most * 900 + (wet ? 900 : 0), 0.03)
        // Both ends at once would be too loud for the speaker.
        const rubber = (wet ? 0.35 : 1) * (1 - 0.45 * Math.min(frontGone, rearGone))
        ease(voices.howl.gain, dry * rubber * (rear ** 4 * 0.05 + rearGone * 0.17), 0.02)
        const cry = 520 + rear * 260 - rearGone * 230 + Math.sin(now * 31) * 18 * rearGone
        for (const { cry: voice, ratio } of voices.cries) {
            ease(voice.frequency, cry * ratio, 0.02)
        }
        ease(voices.groan.gain, dry * rubber * (front ** 4 * 0.12 + frontGone * 0.17), 0.02)
        ease(voices.low.frequency, 205 - front * 40 - frontGone * 45, 0.03)
        ease(voices.beats.gain, 0.15 + frontGone * 0.7, 0.03)
    }

    /** One struck note. */
    const strike = (hz: number, atS: number, lastS: number, level: number, type: OscillatorType): void => {
        if (context === null || nodes === null) {
            return
        }
        const start = context.currentTime + atS
        const voice = context.createOscillator()
        voice.type = type
        voice.frequency.setValueAtTime(hz * 1.02, start)
        voice.frequency.exponentialRampToValueAtTime(hz, start + 0.03)
        const gain = context.createGain()
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(level, start + 0.004)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + lastS)
        voice.connect(gain).connect(nodes.master)
        voice.start(start)
        voice.stop(start + lastS + 0.02)
    }

    return {
        wake() {
            if (context === null) {
                context = open()
                nodes = build(context)
            }
            if (context instanceof AudioContext && context.state !== 'running') {
                context.resume().catch(() => {
                    // Not allowed yet: the next touch asks again.
                })
            }
        },
        drive(car, offRoad, running, tells, wet) {
            if (context === null || nodes === null) {
                return
            }
            const now = context.currentTime
            const kmh = car.speed
            const top = GEARS[gear] ?? 60
            if (kmh > top && gear < GEARS.length - 1) {
                gear += 1
                shiftUntil = now + 0.09
            } else if (gear > 0 && kmh < (GEARS[gear - 1] ?? 0) - 4.5) {
                gear -= 1
                shiftUntil = now + 0.05
            }
            const turns = 0.3 + 0.7 * Math.min(1.08, kmh / (GEARS[gear] ?? 60))
            const hz = 26 + turns * 118
            const gas = Math.max(0, car.pedal)
            const cut = now < shiftUntil ? 0.25 : 1
            for (const { voice, ratio } of nodes.voices) {
                ease(voice.frequency, hz * ratio, 0.03)
            }
            ease(nodes.throat.frequency, 260 + turns * 900 + gas * 2300 * turns, 0.05)
            ease(nodes.engine.gain, running ? (0.085 + gas * 0.13) * cut : 0.05, 0.03)
            ease(nodes.wind.gain.gain, running ? (kmh / 60) ** 2 * 0.3 : 0.02, 0.1)
            ease(nodes.wind.filter.frequency, 300 + kmh * 14, 0.1)
            ease(nodes.gravel.gain.gain, offRoad * Math.min(1, kmh / 15) * 0.9, 0.04)
            if (tells) {
                sing(nodes, car, running ? 1 - offRoad : 0, wet)
                return
            }
            ease(nodes.out.gain, 1)
            ease(nodes.groan.gain, 0)
            const push = Math.max(car.pushFront, car.pushRear)
            const moving = Math.min(1, kmh / 12) * (1 - offRoad) * (running ? 1 : 0)
            // The song of the limit: silent below two thirds, clear at the best, ugly beyond.
            const near = Math.max(0, Math.min(1, (push - 0.66) / 0.4)) * Math.max(0, car.used - 0.5) * 2
            const past = Math.max(0, Math.min(1, (push - 1.12) / 0.7))
            ease(nodes.scrub.gain.gain, moving * (near * 0.1 + past * 0.16), 0.03)
            ease(nodes.scrub.filter.frequency, 800 + near * 500, 0.05)
            ease(nodes.howl.gain, moving * (near * 0.018 + past * 0.1), 0.035)
            const cry = 420 + near * 210 - past * 90 + Math.sin(now * 31) * 14 * past
            for (const { cry: voice, ratio } of nodes.cries) {
                ease(voice.frequency, cry * ratio, 0.03)
            }
        },
        tick(step) {
            strike(430 * 1.0595 ** (step * 2), 0, 0.09, 0.22, 'triangle')
            strike(1290 * 1.0595 ** (step * 2), 0, 0.03, 0.07, 'square')
        },
        stamp() {
            strike(92, 0, 0.22, 0.5, 'sine')
            strike(184, 0, 0.08, 0.2, 'triangle')
        },
        best() {
            for (const [i, note] of [523.25, 659.25, 783.99, 1174.66].entries()) {
                strike(note, i * 0.075, 0.6, 0.16, 'triangle')
            }
        },
        off() {
            strike(140, 0, 0.3, 0.3, 'sawtooth')
            strike(98, 0.09, 0.4, 0.3, 'sawtooth')
        },
        quiet() {
            if (context instanceof AudioContext && context.state === 'running') {
                context.suspend().catch(() => {
                    // Already gone.
                })
            }
        },
    }
}
