/**
 * Opens the built page as a phone does, drives one corner with two thumbs on the glass and reads what the coach says.
 *
 *   npm run build && npm run drive                      the page in dist/
 *   npm run drive -- --at https://example.com/          a page somewhere else, at its real address
 *   npm run drive -- --car lively                       another car, taken with a tap as a person does
 *   npm run drive -- --shots <folder>                   keeps a picture of the start, the drive and the review
 *
 * It draws in software on WebGL 2: it proves what is drawn and how the game answers, never how fast or how it feels.
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { chromium } from 'playwright'
import type { CDPSession, Page } from 'playwright'
import { preview } from 'vite'

import { longPedalHeight, steerPart, steerWay } from '../src/core/controls.ts'
import { FIRST, KINDS } from '../src/core/kinds.ts'

const { values: options } = parseArgs({
    options: { at: { type: 'string' }, car: { type: 'string', default: 'first' }, shots: { type: 'string' } },
})
const kind = KINDS.find((one) => one.id === options.car)
assert.ok(kind !== undefined, `there is no car called ${options.car}`)

/** An iPhone held upright, under the browser's own bars. */
const PHONE = { width: 390, height: 664 }
const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ' +
    'Version/18.0 Mobile/15E148 Safari/604.1'
const LEFT = { x: 105, y: 540 }
/** Game time between two looks at the road. */
const LOOK_MS = 50
/** No corner takes this long, so a drive that does has hung. */
const LONGEST_S = 30
/** Frames of the live page to wait for: by the 60th the game itself has noticed a blank picture and said so. */
const FRAMES = 70

interface Seen {
    mode: string
    timeS: number
    s: number
    /** What the better driver's thumbs would do here. */
    steer: number
    pedal: number
    /** How much of the long pedal is filled, in percent: gas above zero, brake below. */
    filled: number
}

/** Let the game's clock run on by this much, then look. */
const run = (page: Page, ms: number): Promise<Seen> =>
    page.evaluate(async (forMs) => {
        const game = globalThis.oneCorner
        if (game === undefined) {
            throw new Error('the game is not there')
        }
        await game.advance(forMs)
        const fill = Number.parseFloat(document.querySelector<HTMLElement>('.oc-fill')?.style.height ?? '')
        const filled = document.querySelector('.oc-long.is-brake') === null ? fill : -fill
        return { mode: game.mode, timeS: game.timeS, s: game.s, ...game.wish(), filled }
    }, ms)

/**
 * Brightest less darkest of what is on the canvas, 0 to 255. It has to be read in the same frame as the drawing, or it
 * is empty: right after the game was made to draw, or, on a page that runs by itself, after the game's own frame.
 */
const contrast = (page: Page, live = false): Promise<number> =>
    page.evaluate(async (runsByItself) => {
        if (runsByItself) {
            await new Promise((resolve) => {
                requestAnimationFrame(resolve)
            })
        } else {
            void globalThis.oneCorner?.advance(16)
        }
        const small = document.createElement('canvas')
        const [wide, tall] = [16, 24]
        const eye = small.getContext('2d')
        const canvas = document.querySelector('canvas')
        if (eye === null || canvas === null) {
            throw new Error('no canvas')
        }
        eye.drawImage(canvas, 0, 0, wide, tall)
        const reds = eye.getImageData(0, 0, wide, tall).data.filter((_, i) => i % 4 === 0)
        return Math.max(...reds) - Math.min(...reds)
    }, live)

/** Where a thumb that landed at LEFT has to go to steer this much: the other way round of `steerCurve`. */
function thumbForSteer(steer: number): number {
    return LEFT.x - Math.sign(steer) * steerPart(steer) * steerWay(LEFT.x)
}

async function finger(cdp: CDPSession, type: 'touchStart' | 'touchMove', id: number, x: number, y: number) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id, x, y }] })
}

const root = fileURLToPath(new URL('..', import.meta.url))
assert.ok(options.at !== undefined || existsSync(`${root}/dist/index.html`), 'no page in dist/: run npm run build')
const server = options.at === undefined ? await preview({ root, logLevel: 'error' }) : null
const address = options.at ?? server?.resolvedUrls?.local[0] ?? ''
const { shots } = options
if (shots !== undefined) {
    mkdirSync(shots, { recursive: true })
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const wrong: string[] = []

try {
    const context = await browser.newContext({
        viewport: PHONE,
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        userAgent: IPHONE,
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => wrong.push(error.message))
    page.on('console', (message) => {
        // The driver's own remarks are about this tool reading the picture back.
        if (['error', 'warning'].includes(message.type()) && !message.text().includes('GL Driver Message')) {
            wrong.push(message.text())
        }
    })
    page.on('response', (response) => {
        if (response.status() >= 400) {
            wrong.push(`${response.status()} ${response.url()}`)
        }
    })
    const shot = async (name: string): Promise<void> => {
        if (shots !== undefined) {
            await page.screenshot({ path: `${shots}/${name}.png` })
        }
    }

    // As a person opens it: the better driver laps by itself, until a touch.
    await page.goto(address)
    await page.waitForFunction(() => (globalThis.oneCorner?.s ?? 0) > 5, null, { timeout: 30_000 })
    assert.equal(await page.evaluate(() => globalThis.oneCorner?.mode), 'show')
    assert.equal(await page.evaluate(() => globalThis.oneCorner?.backend), 'webgl2', 'an iPhone gets WebGL 2')
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex')
    await page.evaluate(async (frames) => {
        for (let i = 0; i < frames; i++) {
            // oxlint-disable-next-line no-await-in-loop -- frames come one after the other
            await new Promise((resolve) => {
                requestAnimationFrame(resolve)
            })
        }
    }, FRAMES)
    assert.equal(await page.locator('.no-picture').count(), 0, 'the page says that it cannot draw')
    assert.ok((await contrast(page, true)) > 30, 'the page that runs by itself is blank')

    // The same page with its clock in our hands.
    await page.goto(new URL('?step=1', address).href)
    await page.waitForFunction(() => globalThis.oneCorner !== undefined, null, { timeout: 30_000 })
    let seen = await run(page, 1500)
    assert.equal(seen.mode, 'show')
    const picked = page.locator('.oc-cars .is-here')
    assert.equal(await picked.textContent(), FIRST.name, 'without a choice it is the first car')
    if (kind !== FIRST) {
        await page.locator('.oc-cars').getByRole('button', { name: kind.name }).tap()
        await page.waitForFunction(
            (name) => document.querySelector('.oc-cars .is-here')?.textContent === name,
            kind.name,
        )
        seen = await run(page, 1500)
        assert.equal(seen.mode, 'show', 'taking a car is not yet driving it')
    }
    assert.ok((await contrast(page)) > 30, 'the start screen is blank')
    await shot('start')

    const bar = await page.locator('.oc-long').boundingBox()
    assert.ok(bar !== null, 'a phone gets the long pedal')
    const pedalX = bar.x + bar.width / 2
    const pedalY = (pedal: number): number => bar.y + bar.height * (1 - longPedalHeight(pedal))
    const cdp = await context.newCDPSession(page)
    await finger(cdp, 'touchStart', 1, LEFT.x, LEFT.y)
    await finger(cdp, 'touchStart', 2, pedalX, pedalY(1))
    seen = await run(page, 16)
    assert.equal(seen.mode, 'drive', 'a touch starts the drive')

    /** Both thumbs go where the better driver's would be, and the game runs on. */
    const follow = async ({ steer, pedal }: Seen): Promise<Seen> => {
        await finger(cdp, 'touchMove', 1, thumbForSteer(steer), LEFT.y)
        await finger(cdp, 'touchMove', 2, pedalX, pedalY(pedal))
        return run(page, LOOK_MS)
    }
    let [mostGas, mostBrake] = [0, 0]
    const driveUntil = async (timeS: number): Promise<void> => {
        while (seen.mode === 'drive' && seen.timeS < timeS) {
            // oxlint-disable-next-line no-await-in-loop -- one look after the other is what driving is
            seen = await follow(seen)
            mostGas = Math.max(mostGas, seen.filled)
            mostBrake = Math.max(mostBrake, -seen.filled)
        }
    }
    await driveUntil(4)
    assert.ok((await contrast(page)) > 30, 'the drive is blank')
    assert.equal(await page.locator('.oc-driven').textContent(), kind.name, 'the drive does not say which car it is')
    await shot('drive')
    await driveUntil(LONGEST_S)
    assert.equal(seen.mode, 'review', `still driving after ${seen.timeS} s`)

    await run(page, 3500)
    const time = (await page.locator('.oc-result b').textContent()) ?? ''
    assert.match(time, /^\d+\.\d\d$/u, `the car left the road: ${time}`)
    // The pedal was the thumb's: the game counts no time for which it worked the pedal itself.
    assert.ok(mostGas > 40 && mostBrake > 10, `the pedal does not follow: gas ${mostGas} %, brake ${mostBrake} %`)
    const kept = await page.evaluate(() => localStorage.getItem('one-corner-1') ?? '')
    const name = kind === FIRST ? 'elbow+' : `${kind.id}/elbow+`
    assert.ok(name in JSON.parse(kept || '{}'), 'the time does not count: did the pedal ever feel the thumb?')
    const said = (await page.locator('.oc-say.is-in p').textContent()) ?? ''
    assert.ok(said.length > 10, 'the coach says nothing')
    assert.ok((await contrast(page)) > 30, 'the review is blank')
    await shot('review')

    // The next touch is the next try.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await finger(cdp, 'touchStart', 3, LEFT.x, LEFT.y)
    assert.equal((await run(page, 16)).mode, 'drive', 'a touch after the review starts again')

    // Whoever comes back gets the car they took.
    await page.reload()
    await page.waitForFunction(() => globalThis.oneCorner !== undefined, null, { timeout: 30_000 })
    assert.equal(await picked.textContent(), kind.name, 'the page forgot the car')

    assert.deepEqual(wrong, [])
    console.log(`Drove ${kind.name} round the corner at ${address} in ${time} s. The coach: ${said}`)
} catch (error) {
    console.error(['What the page said before it failed:', ...wrong].join('\n  '))
    throw error
} finally {
    await browser.close()
    await server?.close()
}
