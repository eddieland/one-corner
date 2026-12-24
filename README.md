# One Corner

A driving game for the phone about one corner at a time. A try takes about ten seconds, the next touch starts another,
and a coach that knows what cost you the time says the one thing that would win the most.

It began as a prototype in [eddieland/cutaway](https://github.com/eddieland/cutaway/pull/64), which also gave it the
renderer setup, the resolution governor, the seeded random numbers and the noise it uses.

## Run it

```sh
npm install
npm run dev
```

Open the address it prints, best at the size of a phone held upright. The left thumb steers. The right thumb stands on a
long pedal at the edge: gas above the coasting mark, brake below it, and a red mark where the tires let go. The short
pad is one tap away on the start screen. On a computer: the arrow keys or W A S D, with Space to brake, or a gamepad
(left stick, triggers).

| In the address | Does                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------- |
| `?corner=goat` | Opens on another corner: the ids are in `src/core/corners.ts`                             |
| `?car=lively`  | Another car: `first`, `steady` or `lively`                                                |
| `?tell=1`      | The tires tell early, whatever the car; `?tell=0` as late as they did at first            |
| `?step=1`      | Time stands still until `oneCorner.advance(ms)` is called: for a script that plays        |
| `?gl=1`        | WebGL 2, which iPhones get anyway                                                         |
| `?webgpu=1`    | WebGPU on an iPhone too                                                                   |
| `?offscreen=1` | Draws without showing it: how to check WebGPU on a machine with no GPU (`gfx.readPixels`) |

## What is in it

- **Eight corners, one idea each:** The Elbow, Goat Turn (hairpin), Long Wheat (fast), The Shell (tightening), Two
  Sisters (two that belong together), Leap of Faith (crest), Lantern Rain (wet), The Bowl (banked).
- **The better driver is not a script.** A search (`tools/solve.ts`) finds its line and pedal on the same physics the
  player drives, and `src/core/better.json` keeps them.
- **The coach asks the physics.** After a finished drive it drives your try again with one piece changed, and names the
  change worth most. If the car left the road, it says what the thumbs did in the seconds before.
- **Three cars,** to choose on the start screen until a player has said which one stays: the one from before, and two
  whose wheels lock and spin, and whose tires are heard and seen before they let go. The page remembers the one tapped
  last, and best times are kept for each.
- **Help, on at first:** the car eases off when it is too fast for the road, and does not let the thumb spin or lock the
  wheels. It never steers and never gives gas. Times driven with it say so, are kept apart and earn hollow stars.
- **All of it is made in code**, picture and sound: there are no model, texture or audio files. Best times stay in the
  browser, and nothing is sent anywhere.

`src/core` is the driving: car, road, coach, help and better driver, without a screen. `src/app` is the page around it.
`tools` holds the bots, the search, the test track and the browser check. [docs/car.md](docs/car.md) says how the car
works, how it does beside real ones, and what in it is not real.

## Measured

By two bots, not by people. `npm run bot` is a clumsy driver that only listens to the coach, and gets faster on all
eight corners. `npm run newcomer` has never played: its thumb shakes and is a third of a second late. Its tries that
stay on the road (60 people, three tries each), with the short pad and the first steering, and with what is there now:

|               | before | long pedal, calmer steering | and help |
| ------------- | ------ | --------------------------- | -------- |
| The Elbow     | 44 %   | 42 %                        | 100 %    |
| Goat Turn     | 21 %   | 26 %                        | 96 %     |
| Long Wheat    | 45 %   | 50 %                        | 99 %     |
| The Shell     | 69 %   | 69 %                        | 98 %     |
| Two Sisters   | 14 %   | 20 %                        | 100 %    |
| Leap of Faith | 53 %   | 52 %                        | 100 %    |
| Lantern Rain  | 48 %   | 50 %                        | 100 %    |
| The Bowl      | 75 %   | 69 %                        | 100 %    |

How far that thumb strays from what it means to hold, as a share of full travel:

|                           | before | now   |
| ------------------------- | ------ | ----- |
| half gas                  | 4.7 %  | 1.6 % |
| half brake                | 4.7 %  | 3.0 % |
| steering straight on      | 2.4 %  | 1.3 % |
| steering in a gentle bend | 3.6 %  | 3.0 % |
| steering in a hard bend   | 4.9 %  | 4.4 % |

## Not checked

Frame rate, sound, and the feel of the pedal and the steering on a real iPhone since the long pedal came in. WebGPU has
run only in software, off screen.

MIT, see [LICENSE](LICENSE).
