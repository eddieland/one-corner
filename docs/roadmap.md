# Roadmap

What comes next, in this order. The feel of the controls comes before everything: what a player says about it goes ahead
of the list.

## 1. Watch

A button on each corner that lets you watch a driver. None of it is built yet.

### The alien

The first driver to watch has perfect timing. It exists: it is the better driver, whose line and pedal are in
`src/core/better.json` and which already laps behind the start screen. New is what surrounds it:

- slow motion, pause, and a scrubber to any place on the road
- its two thumbs, shown as the player's own are
- marks on the road where it brakes and where it goes on the gas
- the player's own best try beside it, as the car made of dots
- taking over at any point: a touch, and the player drives on from there

The core is deterministic, so the scrubber can drive the stored plan again up to any moment, and taking over can start
from the car exactly as it is there. A try that was taken over in the middle must not count as a time.

### The drifter

Only there for show, and it says so: this is not the fast way round. It comes out of the same search (`tools/solve.ts`)
with another goal: the largest slide that it can hold smoothly, close to the edges, without leaving the road. It gets a
camera of its own.

First to find out: whether this car can hold a long slide at all. If it cannot, the drifter waits. The car is not
changed for it.

### Perhaps: a smooth driver

One that a beginner can copy: calm thumbs, an easy line, a little slower than the alien. The same search once more, with
a much higher price on every movement of a thumb.

## 2. How it feels

From playing the prototype on a phone:

- Gas and brake were too hard to control with the short pads, and the steering was twitchy. The tall pedal, the calmer
  steering and the help are meant to solve that. **Nobody has said yet how they feel.** The bots say they are steadier,
  and bots have no hands.
- The slides and the coach were reasonable.
- More rounds of this are expected.

## Open

- **WebGPU on iPhones** stays off until it has been seen drawing on a real one (`?webgpu=1` tries it).
- **iPads** are meant to get WebGL 2 as well, and most of them do not: their browser calls itself a Mac by default, so
  `openGfx` in `src/app/begin.ts` asks for WebGPU there. If that draws nothing, the page starts again on WebGL 2.
- **`noindex`**, and no link to the page from anywhere, until the owner says otherwise.
- **Frame rate and sound** have not been checked on a real phone since the tall pedal came in.
