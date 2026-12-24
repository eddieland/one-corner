# Roadmap

What comes next. Watch is first; what a player says about the feel of the controls can go ahead of it.

## 1. Watch

A button on each corner that lets you watch a driver. None of it is built yet.

### The alien

The first driver to watch has perfect timing. It exists: it is the better driver, whose line and pedal are in
`src/core/better.json`, and it already laps behind the start screen with its two thumbs shown. That stays, and around it
comes what is new:

- slow motion, pause, and a scrubber to any place on the road
- marks on the road where it brakes and where it goes on the gas
- the player's own best try beside it, as the car made of dots
- taking over at any point: a touch, and the player drives on from there

The core is deterministic, so the scrubber can drive the stored plan again up to any moment, and taking over can start
from the car exactly as it is there. A try that was taken over in the middle must not count as a time.

The player's best try is only kept until the page is loaded again: the browser stores its time, not the drive. To show
it beside the alien on another day, the drive has to be stored too.

### The drifter

Only there for show, and it says so: this is not the fast way round. It comes out of the same search (`tools/solve.ts`)
with another goal: the largest slide that it can hold smoothly, close to the edges, without leaving the road. It gets a
camera of its own.

First to find out: whether this car can hold a long slide at all. If it cannot, the drifter waits. The car is not
changed for it. The search now knows only a line and a pedal, and the steering that follows the line stays short of a
slide, so it needs a way to ask for one, and a measure of how far the car slides.

### Perhaps: a smooth driver

One that a beginner can copy: calm thumbs, an easy line, a little slower than the alien. The same search once more, with
a much higher price on every movement of a thumb.

## 2. How it feels

From playing the prototype on a phone:

- Gas and brake were too hard to control with the short pads, and the steering was twitchy. The tall pedal, the calmer
  steering and the help are meant to solve that.
- The slides and the coach were reasonable.
- With the tall pedal and the calmer steering: a big improvement. The car itself still needs work, so there are now
  three to choose from ([car.md](car.md)). Which one stays is open: see below.
- More rounds of this are expected.

### Which car stays

**Open.** It takes a lot of driving to find out, so _As before_, _Steady_ and _Lively_ all stay in the game, with their
buttons, until the player who judges them has chosen. Nothing is removed before that. Three questions to ask:

1. The Elbow, help off, the thumb slowly all the way over: which car says soonest that it is about to let go?
2. Goat Turn, help off, full gas while still turning: in which car does the tail come out, and come back, as in a real
   one?
3. Which one do you want to drive again, and what still feels wrong in it?

Once there is an answer, a cleanup of its own:

- In `src/core/kinds.ts` only the chosen car stays. Lively is written as a change to Steady, so copy the values over
  first.
- Everything that asks for `kind.wheels` loses the half that no longer runs (`car.ts`, `help.ts`, `tools/solve.ts`,
  `tools/bot.ts`). If As before stays, that is all of the wheels, the hold of the help and what only they use.
- **The telling:** tires heard and seen early, marks on the steering ring, the camera. It hangs on "not the first car"
  (`tells` in `src/app/main.ts`, `heardAt` in `tools/track.ts`), so it would go silent when Steady or Lively becomes the
  only one. It stays on for those two. For As before it is off, unless the player wants it.
- The chosen car's better drivers become `src/core/better.json`, and the other `better*.json` files go. They are moved,
  not searched again.
- On the page the row of cars, the name beside the speed, `?car=` and `?tell=` go (`src/app/front.ts`, `main.ts`,
  `style.css`), and the kept choice of a car is ignored. `tools/drive.ts` looks for the row and the name, and CI needs
  it: change it in the same pull request.
- Best times are kept as `lively/elbow+`, and those of the first car as plain `elbow+`. Keep reading the chosen car's
  times under their old names, or give the store a new name: another car's time must never turn up as the best.
- The tools lose their car argument. Some tests hold numbers or drives of one certain car and fail with another: find
  such a drive again for the chosen car, and do not loosen the limit.
- The README, `AGENTS.md` and `car.md` say that there is one car.

## Open

- **WebGPU on iPhones** stays off until it has been seen drawing on a real one (`?webgpu=1` tries it).
- **iPads** are meant to get WebGL 2 as well, and most of them do not: their browser calls itself a Mac by default, so
  `openGfx` in `src/app/begin.ts` asks for WebGPU there. If that draws nothing, the page starts again on WebGL 2.
- **`noindex`**, and no link to the page from anywhere, until the owner says otherwise.
- **Frame rate and sound** have not been checked on a real phone since the tall pedal came in.
