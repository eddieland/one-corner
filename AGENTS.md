# Rules for agents

One Corner is a driving game for the phone: a deterministic core (`src/core`) that bots can drive without a screen, and
the page around it (`src/app`, three.js with TSL). The README says what is in it and what was measured,
`docs/roadmap.md` what comes next.

## Commands

pnpm, and the Node in `.nvmrc`.

```sh
pnpm install
pnpm dev                        # Vite's dev server; the README lists what the address takes
pnpm check                      # types, lint and format check, tests: seconds
pnpm verify                     # check, then the build: run it before every push
pnpm fmt                        # formats in place; do not arrange anything by hand
pnpm build && pnpm drive        # opens the built page as a phone and drives one corner; --shots <folder> keeps pictures
pnpm drive --at <address>       # the same on a page that is already up, at its real address
pnpm bot                        # a clumsy driver that listens to the coach, try by try
pnpm newcomer                   # a late, shaking thumb: the README's tables; add a corner's id for one row
pnpm track                      # the car through a real car's tests: docs/car.md
pnpm solve goat                 # searches the better driver of one corner again and rewrites src/core/better.json
```

You cannot see or feel the game. After a change to the picture, keep the pictures of `pnpm drive` and open them. It
needs Chromium once (`pnpm exec playwright install chromium`) and draws in software: never quote a speed from it.

## How to work

- Work on a branch and open a pull request; never push to `main`. One concern per pull request, kept small.
- Pull requests are squash-merged and the title becomes the commit on `main`: write one a player can read. Start one a
  player never sees with `chore:`, `ci:`, `docs:`, `test:`, `refactor:` or `build:`.
- Say in it what changed, how you checked it and what you could not check. At most four pictures.
- Open it as a draft. A fresh reviewer (an agent that did not write it) reads the diff, and its findings are settled,
  before it merges. Leave merging to the owner unless they say otherwise.
- **Vercel builds a preview only when a pull request asks for one**, with the label `preview`:
  `gh api repos/eddieland/one-corner/issues/<number>/labels -f 'labels[]=preview'`. Ask when the owner should look at or
  play something, not for a check that `pnpm drive` can do here. The address is on the pull request about a minute
  later. The same label again gives the newest commit. Open the address yourself before you give it to anyone. Nothing
  happens while there is a merge conflict: solve it, take the label off, put it on again.
- CI has one required job, `ci-passed`, which needs all the others. Add each new job to its `needs`.
- Record in the repository what a future session needs (a decision, a trap, a measurement): nothing else is kept.

## Never

- **iPhones get WebGL 2** until WebGPU has been seen working on a real one (`openGfx` in `src/app/begin.ts`). A software
  renderer or an emulated phone does not count as having seen it.
- **No empty screen.** A scene that does not draw falls back to WebGL 2, or says in plain words that it cannot draw
  (`Watch` in `src/app/begin.ts`). A GPU refuses late and quietly, so look at the picture, not only for errors.
- **Every address you give to a person, you have opened yourself first**, at its real place: the deployed page, not a
  local copy of it. A page that builds can still be missing where it is served.
- **The car's behavior is not made duller to make the game easier.** Ease comes from the controls, the coach and the
  help, which only takes pedal away or brakes, never steers, never gives gas, and can be switched off.
- **`noindex` stays, and nothing links to the page**, until the owner says otherwise. That includes the README.
- **This repository is public.** Nothing in it, in its pull requests or in the game about the owner, their devices or
  their accounts, and no names of other games. Only a page in `docs` may name one, as the source of something read.
- **The coach says only what is true.** Its hint is found by driving the same try again with one piece changed. A time
  it names is a time that was won there, and where the help worked the pedal, it does not blame the thumb.

## Traps

- **`src/core` is deterministic**: no three, no page, no clock, no `Math.random`. The better driver is a stored line and
  pedal driven again, so a change to the car, the road or a corner breaks its times. Then run `pnpm solve` for the
  corners it touches, run `pnpm bot` and `pnpm newcomer` before and after, and update the README's tables.
- `src/core/better.json` is the goal of every corner. A search with other settings is another driver: do not replace it
  in passing. `pnpm solve` overwrites the stored driver of a corner even with a slower one, takes about a minute a
  corner, and does not land on the stored time to the last thousandth even when nothing changed (The Elbow: 8.861 s
  found, 8.864 s stored). Compare first, then run `pnpm fmt`: it writes the file on one line.
- There are three cars (`src/core/kinds.ts`, `docs/car.md`). A corner is laid for one of them, and whoever steps, helps,
  follows or judges a car is handed that corner. The first car is the default, and its numbers must not move by a bit.
  The others keep their better drivers in `src/core/better-<car>.json`; `pnpm bot lively`, `pnpm newcomer all lively`
  and `pnpm solve goat 300 lively` take the car last.
- In the cars with wheels of their own, a wheel that has locked stays locked until the pedal comes well back. A search
  that starts on too much brake never finds its way out: `solve` starts gently, and from the first car's drive too.
- The bots correct themselves, so they hide flaws in what the game tells a player.
- A best time is kept by corner, with a `+` for help (`src/app/main.ts`). A change that makes a corner faster or slower
  makes the kept times wrong: give the store a new name.
- `?step=1` stops the clock but not the browser's: styles still move in real time, and a touch arrives when the browser
  sends it. For two runs that must be equal, switch transitions off and send the touches inside the page.
- Look up a three symbol in `node_modules/three` before you use it: older releases differ.
