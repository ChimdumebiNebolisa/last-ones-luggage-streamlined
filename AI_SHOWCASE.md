# Last One’s Luggage! · What a first-time racer sees

At a busy Cloud9 booth, someone might play this game exactly once. Four drivers leave the grid, the last one through each gate becomes luggage, and only one gets a seat on the plane. The kart accelerates on its own. The player’s first job is to steer.

## The countdown we couldn’t see

We opened the project in IntelliJ IDEA and asked Codex through the JetBrains Air plugin to review a copy of the game in read-only mode.

> We're putting Last One's Luggage on a busy Cloud9 booth. Someone walks up cold and gets one race. Looking at the code, what's the one small change you'd make to give them a better first race? Pick the biggest payoff for the least work. Show me where the problem is, what you'd change and how we'd know it helped. Just give me your take here and leave the files alone.

The reply began **“Put the steering cue on the starting grid.”** It pointed to the 2.5-second countdown and a line in the HUD that cleared the cue during the grid phase.

We checked that diagnosis in Chromium. The cue was already there. The game populated the HUD **before** it entered the grid phase. On a 390 × 844 screen, the steering tip and starting lights both started 177 pixels from the top. The tip covered the entire countdown.

| Original grid | After the countdown and marker fixes |
| --- | --- |
| ![The tip covers the red light and part of the YOU marker is off screen](docs/evidence/grid-before.jpg) | ![The tip and Ready light are visible, with YOU above the orange kart](docs/evidence/grid-after.jpg) |

Both images show the same moment in Quick Race using a 390 × 844 emulated touch screen.

For the first fix we stacked the steering tip and starting lights with a six-pixel gap, keeping the original countdown timing. [Countdown fix](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/4dfd478bba3155e276df3e80a6d03da3dc0326ed)

The screenshots also showed a second problem. The orange **YOU** marker pointed off the left edge of the phone. The Canvas camera centers the player, while the 3D camera starts with a view of all four lanes. The marker now follows the camera in use and stays clear of the lights. [Marker fix](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/17936c486f1dd1c47d86acdf4ce444548fdb79f8)

The [mobile browser test](scripts/booth-mobile.mjs) failed on the overlap before the fix and passed afterward. The [marker checkpoint](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/blob/17936c486f1dd1c47d86acdf4ce444548fdb79f8/AI_SHOWCASE.md#the-countdown-we-couldnt-see) records checks in Canvas and WebGL at ten viewport sizes, from 320 × 568 to 1920 × 1080.

## Giving the tip its own moment

Even with the spacing fixed, a new player had to read the tip, find their kart and watch the lights at the same time. We moved the [tips](src/race/game.ts) to a 3.6-second boarding screen. The initial race after loading explains steering using the active controls. Subsequent races rotate tips. During the race, the warning area stays clear for incoming attacks.

![The Flight 009 boarding screen showing Carrie On and the steering tip at Gate Expectations](docs/evidence/boarding.jpg)

The next question needs real players. Can more people steer through the first bend without clipping a rail or asking for help?

## Why a faster race failed a test

A replay finished in **49.391 seconds**. Our leaderboard check expected **49.460**. We paused in the IntelliJ IDEA debugger and evaluated `time(firstRun.time)`. The clock was right. We changed the [browser assertion](scripts/booth-race.mjs) to compare the daily best with the replay’s own finish time, then checked the result ticket and the spectator display. [Assertion change](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/4dfd478bba3155e276df3e80a6d03da3dc0326ed)

We later gave Codex in Air the earlier test and asked, “I just ran a 49.391. Why is the leaderboard test still failing?” It reproduced both times and identified the stale expectation. The Air review confirmed a fix that was already in place.

## Keeping overtakes in the race

The bots used to squeeze into the same opening. In a read-only review of the earlier steering code, Codex in Air recommended following the kart ahead until a gap opened. The [release change](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/4dfd478bba3155e276df3e80a6d03da3dc0326ed) changed how bots follow and choose a gap.

The January 1, 2027 workflow run paired 50 seeded races on each of six tracks, with automated drivers on both sides of each pair. The harness loaded baseline [simulation code at `95ee839`](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/blob/95ee8392963c02a059f64faf51238d2ae3a1c3f0/src/race/sim.ts) and compared it with the updated working simulation. The logs omit the exact candidate tree. The 300 matched pairs yielded these totals from the local `work/before.json`, `work/now.json` and `traffic.json` records.

| Scripted measure | Baseline | Updated |
| --- | ---: | ---: |
| Contacts in the first five seconds | 927 | 379 |
| Changes in relative kart order over the full race | 975 | 1,046 |

The harness counted pairwise changes in longitudinal order once the karts were more than 2.65 metres apart at a sampled tick. This is the workflow’s passing metric. The figures describe a scripted simulation comparison. [Published workflow showcase](https://youtu.be/6DVlhxzbgXQ) · [Devpost workflow account](https://devpost.com/software/last-one-s-luggage)

## Who did what

- **IntelliJ IDEA** provided the editor, debugger and inspections. Its JavaScript inspection also caught a [redundant conversion in the rear-view input](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/a24e8560bd18c942554fc643e7b5402c0d6bdb0a).
- **JetBrains Air** hosted the read-only Codex reviews. The agent suggested the first-race improvement and reviewed the bot and timing examples. It made no edits in Air.
- **Codex outside Air** helped implement the game, write tests, operate the IDE and drive browser replays. We verified suggestions against the running game before adopting them.

[Play the game](https://last-ones-luggage-streamlined.vercel.app/) · [Run the checks locally](README.md#build-and-verify)
