/**
 * Opens the built page as a phone does, drives one corner with two thumbs on the glass and reads what the coach says.
 *
 *   npm run build && npm run drive                      the page in dist/
 *   npm run drive -- --at https://example.com/          a page somewhere else, at its real address
 *   npm run drive -- --shots <folder>                   keeps a picture of the start, the drive and the review
 *
 * It draws in software on WebGL 2: it proves what is drawn and how the game answers, never how fast or how it feels.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { chromium } from 'playwright'
import type { CDPSession, Page } from 'playwright'
import { preview } from 'vite'

import { longPedalHeight, steerWay } from '../src/core/controls.ts'

const { values: options } = parseArgs({ options: { at: { type: 'string' }, shots: { type: 'string' } } })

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

interface Seen {
    mode: string
    timeS: number
    s: number
    steer: number
    pedal: number
}

/** Let the game's clock run on by this much, then look. */
const run = (page: Page, ms: number): Promise<Seen> =>
    page.evaluate(async (forMs) => {
        const game = globalThis.oneCorner
        if (game === undefined) {
            throw new Error('the game is not there')
        }
        await game.advance(forMs)
        return { mode: game.mode, timeS: game.timeS, s: game.s, ...game.wish() }
    }, ms)

/** Darkest and brightest of what is on the canvas, 0 to 255. Read in the same task as the drawing, or it is empty. */
const contrast = (page: Page): Promise<number> =>
    page.evaluate(() => {
        void globalThis.oneCorner?.advance(16)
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
    })

/** Where a thumb that landed at LEFT has to go to steer this much: the other way round of `steerCurve`. */
function thumbForSteer(steer: number): number {
    const part = (Math.sqrt(0.35 ** 2 + 4 * 0.65 * Math.min(1, Math.abs(steer))) - 0.35) / (2 * 0.65)
    return LEFT.x - Math.sign(steer) * part * steerWay(LEFT.x)
}

async function finger(cdp: CDPSession, type: 'touchStart' | 'touchMove', id: number, x: number, y: number) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id, x, y }] })
}

const server =
    options.at === undefined
        ? await preview({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error' })
        : null
const address = options.at ?? server?.resolvedUrls?.local[0] ?? ''
const { shots } = options
if (shots !== undefined) {
    mkdirSync(shots, { recursive: true })
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

try {
    const context = await browser.newContext({
        viewport: PHONE,
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        userAgent: IPHONE,
    })
    const page = await context.newPage()
    const wrong: string[] = []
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
    await page.waitForFunction(() => (globalThis.oneCorner?.s ?? 0) > 5, null, { timeout: 60_000 })
    assert.equal(await page.evaluate(() => globalThis.oneCorner?.mode), 'show')
    assert.equal(await page.evaluate(() => globalThis.oneCorner?.backend), 'webgl2', 'an iPhone gets WebGL 2')
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex')

    // The same page with its clock in our hands.
    await page.goto(new URL('?step=1', address).href)
    await page.waitForFunction(() => globalThis.oneCorner !== undefined, null, { timeout: 60_000 })
    let seen = await run(page, 1500)
    assert.equal(seen.mode, 'show')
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
    const driveUntil = async (timeS: number): Promise<void> => {
        while (seen.mode === 'drive' && seen.timeS < timeS) {
            // oxlint-disable-next-line no-await-in-loop -- one look after the other is what driving is
            seen = await follow(seen)
        }
    }
    await driveUntil(4)
    assert.ok((await contrast(page)) > 30, 'the drive is blank')
    await shot('drive')
    await driveUntil(LONGEST_S)
    assert.equal(seen.mode, 'review', `still driving after ${seen.timeS} s`)

    await run(page, 3500)
    const time = (await page.locator('.oc-result b').textContent()) ?? ''
    assert.match(time, /^\d+\.\d\d$/u, `the car left the road: ${time}`)
    const said = (await page.locator('.oc-say.is-in p').textContent()) ?? ''
    assert.ok(said.length > 10, 'the coach says nothing')
    assert.ok((await contrast(page)) > 30, 'the review is blank')
    await shot('review')

    // The next touch is the next try.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await finger(cdp, 'touchStart', 3, LEFT.x, LEFT.y)
    assert.equal((await run(page, 16)).mode, 'drive', 'a touch after the review starts again')

    assert.deepEqual(wrong, [])
    console.log(`Drove the corner at ${address} in ${time} s. The coach: ${said}`)
} finally {
    await browser.close()
    await server?.close()
}
