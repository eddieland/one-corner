# The car

How the car works, put through the tests a real one goes through (`npm run track`), beside numbers of real cars.

The car is 860 kg with 210 kW at the rear wheels, a 2.6 m wheelbase and sticky tires: a small open sports car. It has
two axles and not four wheels.

## Beside real cars

Numbers marked ¹ come from what a web search quoted. **The pages themselves could not be opened from where this was
written**, so check them before you build on one. What only a maker claims is left out.

| Test                       | This car    | Real ones                                                                                           |
| -------------------------- | ----------- | --------------------------------------------------------------------------------------------------- |
| 0 to 100 km/h              | 4.42 s      | KTM X-Bow 4.7 s ¹ ᵃ, Caterham 620 R 4.5 s ¹ ᵇ, Lotus Exige S V6 4.1 s ¹ ᶜ                           |
| 100 km/h to 0              | 35.3 m      | X-Bow 34.4 and 37.7 m ¹ ᵃ, Caterham 33.6 and 38.9 m ¹ ᵇ, Porsche 911 GT3 31.0 and 42.4 m ¹ ᵈ        |
| Circle at 80 km/h          | 1.23 g      | Lotus Elise of 1998 0.87 g ¹ ᵉ, Mazda MX-5 0.90 g ¹ ᶠ, 911 GT3 Touring 1.10 g ¹ ᵍ, at about 75 km/h |
| The same at 180 km/h       | 1.35 g      | No measured curve found. A lap's peak is higher than a circle: X-Bow 1.50 g ¹ ᵃ, GT3 1.65 g ¹ ᵈ     |
| Best slip angle            | 6.6 degrees | 5.6 to 6.7 by load ¹ ʰ; 8.5 from one road tire's published numbers ⁱ                                |
| Grip lost for twice a load | 14 %        | 12 % ¹ ʰ                                                                                            |
| Understeer                 | 0.3 deg/g   | Sports cars 1 to 2, others 3 to 5 ¹ ʲ                                                               |
| Sudden thumb, 90 % of pull | 0.17 s      | 0.26 and 0.31 s in two ordinary cars, from half of the steering ¹ ᵏ                                 |
| Rain against dry           | 70 %, 46 %  | About 70 % from a rubber model; the best slip is smaller in the wet ¹ ˡ                             |

No typical number was found for what lifting off, or braking, does to a car in a bend: the standards (ISO 9816,
ISO 7975) say how to measure it and not what comes out. There the comparison is with what the forces must do.

## Where it is wrong, and whether a player feels it

Most felt first.

1. **It says too late that the grip is running out.** The tires are first heard with 97 % of the grip in use, and take
   on color just as late. A thumb that goes over in half a second is at the best slip a tenth of a second later. No
   cliff follows: with the thumb all the way over 97 % of the pull is left. But there is nothing left for a pedal, or
   for a road that tightens, and that is where the car runs wide or comes round. _Felt: yes, as a car that is fine and
   then is not._
2. **Gas does not bring the tail round.** In the hardest steady circle the rear tires are at 60 % of their best slip,
   and the car holds back any turn that is faster than its path (5200 Nm for each rad/s, which no real car has). Full
   gas at 60 km/h makes a slide of 8 degrees close to the limit and 18 with the thumb all the way over, with 330 hp for
   each ton at the rear wheels. The brake does bring it round: a third of it, close to the limit, makes 47 degrees.
   Lifting off changes little; whether too little is not known. _Felt: yes, on the way out of every slow corner._
3. **Wheels have no speed of their own.** A pedal is a force, and nothing has to spin up or lock first. Once it asks for
   more than the grip, side grip drops to a quarter, and it is back as soon as the pedal asks for less. _Felt: yes, in a
   bend with the brake on, and on the gas on the way out._
4. **Small slides are caught for you.** The front wheels turn into the slide at once, however fast it comes. A tail that
   is 30 degrees out swings back over by nothing with the thumb let go, by 3 degrees with half a thumb against it and by
   29 with a whole one. At 45 degrees it spins, whatever the thumb does. (All at 80 km/h and off the pedals.) Part of
   this is meant, see below. _Felt: yes, a slide up to there asks for no skill._
5. **The bank does not press.** The Bowl holds the car across but does not push it down: 1.66 g at 100 km/h. Worked out
   by hand with these tires it should be about 2.6 g. _Felt: only there, as a wall that helps less than it looks._
6. **Rain is a dry road with less of everything.** The thumb lets go at the same place. A wet tire is as stiff as a dry
   one and has less to give, so it should let go sooner. _Felt: a little._
7. **No engine braking.** Letting go of the gas is only rolling. _Felt: a little._

The crest is right: over a crest of 300 m radius at 100 km/h, 22 % of the grip is gone. So are braking, the nose that
dives, the weight that arrives late and bounces, and the tail that comes round when the brake is held into the bend.

## Three cars to choose from

`src/core/kinds.ts` holds them, every change as an entry of its own. **As before** is the car above, to the last bit.
The other two have the same weight, power, size and tire curve, and differ in what happens near the limit. Which one
stays is open ([roadmap](roadmap.md#which-car-stays)), and the first one is what everybody drives until they tap
another.

One change after the other, each on top of the ones before it:

| What changes                                                           | What it moves                                        | before | after  |
| ---------------------------------------------------------------------- | ---------------------------------------------------- | ------ | ------ |
| Wheels have a speed of their own; one grip for every direction         | Largest slide, full gas in a bend at 60 km/h         | 8 deg  | 22 deg |
|                                                                        | 0 to 100 km/h                                        | 4.42 s | 4.87 s |
|                                                                        | 100 km/h to 0                                        | 35.3 m | 39.4 m |
| The engine holds back with no gas (400 N)                              | 100 km/h to 0                                        | 39.4 m | 37.8 m |
|                                                                        | Turning after a lift at 80 km/h                      | 106 %  | 109 %  |
| A bank presses the car down                                            | The Bowl's bank at 100 km/h                          | 1.66 g | 2.40 g |
| A wet tire gives its most at a smaller slip                            | Thumb at which it lets go in the rain                | 0.64   | 0.55   |
| Front wheels turn no faster than hands; a tire answers after 0.2 m     | Tail out 30 degrees, thumb let go: back in           | 0.85 s | 0.99 s |
|                                                                        | The same from 45 degrees                             | 2.62 s | spins  |
| **Steady**: a little less held back, a wing at the rear, softer brakes | Swing back from 30 degrees, a whole thumb against it | 37 deg | 53 deg |
|                                                                        | From 45 degrees, thumb let go                        | spins  | 1.93 s |
| **Lively**: hardly anything held back, the rear nearer its limit       | Swing back from 30 degrees, a whole thumb against it | 53 deg | 78 deg |
|                                                                        | Largest slide, a third of the brake in a bend        | 9 deg  | 39 deg |
|                                                                        | Largest slide, full gas in a bend at 60 km/h         | 22 deg | 28 deg |

What got no better, or worse: understeer is 0.4 degrees for each g, where the first car has 0.3; lifting off still does
little; the bank gives 2.4 g and not 2.6; and 0 to 100 is now a little slow beside the real ones, because wheels and
engine have to be spun up as well.

Tried and thrown away: a rear with only 2 % more grip than the front spins by itself at 180 km/h, so the wing came in. A
help that took pedal away when the car turned too fast let a newcomer off the road far more often. What works is what
real cars have: with the help on, one front wheel is braked while the car turns faster than its path.

Not everything is harder: from 45 degrees, where the first car spins, Steady comes back in 1.93 s and Lively in 1.40 s
if the thumb lets go. What they punish is a thumb that holds on.

A newcomer with a late, shaking thumb (`npm run newcomer`, 60 people, three tries each) stays on the road this often:

|               | As before, help on | Steady | Lively | As before, no help | Steady | Lively |
| ------------- | ------------------ | ------ | ------ | ------------------ | ------ | ------ |
| The Elbow     | 100 %              | 100 %  | 100 %  | 42 %               | 43 %   | 43 %   |
| Goat Turn     | 96 %               | 97 %   | 97 %   | 26 %               | 30 %   | 24 %   |
| Long Wheat    | 99 %               | 100 %  | 99 %   | 50 %               | 48 %   | 43 %   |
| The Shell     | 98 %               | 99 %   | 100 %  | 69 %               | 58 %   | 53 %   |
| Two Sisters   | 100 %              | 100 %  | 100 %  | 20 %               | 29 %   | 31 %   |
| Leap of Faith | 100 %              | 100 %  | 100 %  | 52 %               | 61 %   | 60 %   |
| Lantern Rain  | 100 %              | 100 %  | 100 %  | 50 %               | 37 %   | 41 %   |
| The Bowl      | 100 %              | 99 %   | 99 %   | 69 %               | 95 %   | 93 %   |

It takes two things more from the help than the first car does: the one braked wheel, and less gas while the car points
at the edge of the road. Without help, Lively in the rain is hard: the clumsy bot, which corrects itself, swings off in
35 tries of 80 (ten people, eight tries each).

The coach is as right as before. Of 945 drives that left the road with no help (60 people, seeds 500 to 559; a test
repeats it with 20), all 88 that were told the tail came round had a tail that did. "The tires had grip left" was wrong
for 17 of 97 in the first car, 8 of 66 in Steady and 13 of 75 in Lively.

### Telling before it goes

Steady and Lively also say sooner that the grip is running out (`src/app/feel.ts`). `?tell=1` gives that to the first
car as well and `?tell=0` takes it from the others, so that the car and the telling can be judged apart.

|                                                            | before | after  |
| ---------------------------------------------------------- | ------ | ------ |
| Grip in use when the tires are first heard                 | 97 %   | 69 %   |
| From there to the best slip, thumb over in 0.5 s           | 0.10 s | 0.24 s |
| Tires against engine on full gas, at 80 % of the best slip | −14 dB | −4 dB  |
| The same at the best slip                                  | −9 dB  | +5 dB  |

The decibels come from the sound code rendered without a phone, above 450 Hz, where a phone's speaker can play, and
leave out that the engine steps back.

- **Sound.** A hiss that grows with the work, then a voice for each end: the front groans and flutters, the rear howls
  and falls in pitch. The engine steps back a little.
- **Tires** take on color from the same moment, front and rear apart.
- **The steering ring** has a mark on each side where the front tires give their most. In a bend the two differ. In
  Steady and Lively braking moves them in. Lively's front wheels follow the thumb a little late, so there they can slide
  for a moment inside the mark.
- **The camera** follows where the car goes and not where it points, so a slide is seen as an angle. The horizon tips by
  a degree and a half for each g, and the picture trembles a little before the tires let go.

No phone shakes: a page on an iPhone cannot do it, and one car should feel the same on all of them.

## Not real, and meant to be

- **The thumb asks for grip, not for an angle.** Full thumb is a little more slip than the best, at every speed. Driving
  games that are played with a thumbstick do something like it: one [open add-on][agta] aims the stick at 90 to 100 % of
  the front tires' best slip, and an [article on racing games][approaches] says almost all of them turn the wheels less
  at speed.
- **The wheels point where the car goes,** so letting go straightens a slide. The same add-on does it and warns that too
  much damping makes a car "feel numb".
- **Hands that hold back a swing.** The car resists a turn that is faster than its path: 5200 Nm for each rad/s in the
  first car, 3500 in Steady, 1200 in Lively. A real car has nothing like it; a real driver does.
- **Two axles.** Weight that moves from side to side is not there; its effect is in the grip of each axle.

## What the reading says

Read in full, unless marked ¹.

- **Tires.** Small models give one force for one slip that has a direction, sideways and along together: the [open
  simulator TORCS][torcs] does it in a few lines. Where a pedal is a force and not a wheel speed, side grip is lost
  smoothly up to the limit and wrongly past it. A wheel's speed is fast and stiff, so its step has to be solved for its
  end and not its beginning. The [Fiala tire in Chrono][fiala] shows the brush model: the pull at the steering wheel
  fades before the grip does, which is how a real driver knows. A phone has no such pull; something else has to say it.
- **Delay.** A tire answers after it has rolled 0.12 to 0.45 m ¹: 5 to 20 ms at 80 km/h. Small beside a thumb.
- **What games do on purpose.** Forza's director speaks of "a buffer between the controller and the physics layer", and
  without such things "even I have trouble playing Forza like this with a thumbstick" ([PC Gamer][forza]).
- **A warning that grows.** Triggers that shake on the way to the limit let drivers "feel a loss of traction coming
  early and can respond" ([GamesRadar][triggers]). An iPhone does not let a web page shake it, so here it has to be
  sound and picture. No study was found that tests this on a phone.
- **Thumbs.** Someone who tilts a phone and sees what that does only in the game sees it "far too late in the feedback
  loop", so [the input itself is drawn][marble]. A thumb on glass has the same trouble.

[agta]: https://github.com/adam10603/AC-Advanced-Gamepad-Assist
[approaches]:
    https://www.gamedeveloper.com/design/implementing-racing-games-an-intro-to-different-approaches-and-their-game-design-trade-offs
[torcs]: https://github.com/fmirus/torcs-1.3.7/blob/HEAD/src/modules/simu/simuv2/wheel.cpp
[fiala]: https://github.com/projectchrono/chrono/blob/main/src/chrono_vehicle/wheeled_vehicle/tire/ChFialaTire.cpp
[forza]: https://www.pcgamer.com/uk/the-secrets-behind-the-exquisite-handling-of-forza-motorsport/
[triggers]: https://www.gamesradar.com/whats-next-why-you-should-give-damn-about-xbox-ones-impulse-triggers/
[marble]: https://www.gamedeveloper.com/design/designer-postmortem-porting-marble-blast-from-xbla-to-iphone

## Sources of the table

- ᵃ
  [auto motor und sport, X-Bow](https://www.auto-motor-und-sport.de/test/ktm-x-bow-radikales-konzept-faehrt-im-rennstrecken-test-auf-porsche-911-gt3-niveau/technische-daten/),
  ᵇ [Caterham 620 R](https://www.auto-motor-und-sport.de/test/caterham-seven-620-r/technische-daten/), ᵈ
  [911 GT3](https://www.auto-motor-und-sport.de/test/porsche-911-gt3-992-nordschleife-supertest/technische-daten/). It
  lists two braking distances for each car; probably cold and warm brakes.
- ᶜ
  [sport auto, copied in a forum](https://germancarforum.com/threads/sport-auto-lotus-exige-s-exclusive-mini-supertest.49629/latest),
  ᵉ [Car and Driver, Elise](https://sandsmuseum.com/cars/elise/information/press/magazine/magazine1999/candd.html), ᶠ
  [MX-5](https://autos.yahoo.com/2024-mazda-miata-rf-club-141100304.html), ᵍ
  [GT3 Touring](https://www.stuttcars.com/porsche-911-gt3-touring-992/)
- ʰ [Milliken's tire, in Wikipedia](https://en.wikipedia.org/wiki/Tire_load_sensitivity), ⁱ
  [CommonRoad's tire numbers](https://pypi.org/project/commonroad-vehicle-models/): read, and the angle worked out from
  them, ʲ [Gillespie](https://rohva.org/wp-content/uploads/2019/02/ROHVA_-_Exhibit_2_-_Dr_Thomas_Gillespie.pdf)
- ᵏ [Step steer](https://download.atlantis-press.com/article/23449.pdf) and
  [another](https://arrow.tudublin.ie/cgi/viewcontent.cgi?article=1049&context=engmas), ˡ
  [Transportation Research Record 621](https://onlinepubs.trb.org/Onlinepubs/trr/1976/621/621-002.pdf) for the slip
