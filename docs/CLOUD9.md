# Cloud9 Category 3 submission

[Play the submitted booth edition](https://last-ones-luggage-streamlined.vercel.app/)

## Published submission titles

- [Devpost project](https://devpost.com/software/last-one-s-luggage) — `Last One’s Luggage!: Carry-On Edition`
- [YouTube gameplay video (1:39)](https://youtu.be/AvOZ16Hl8_U) — `Last One’s Luggage!: Carry-On Edition | Official Gameplay Trailer`
- [YouTube implementation video (1:52)](https://youtu.be/6DVlhxzbgXQ) — `Last One’s Luggage!: Carry-On Edition | Implementation Showcase`

## Submitted game

**Last One’s Luggage!: Carry-On Edition** is an airport kart race for an event queue. One player races three autonomous opponents for the last seat on Flight 009, with no account required. The last racer through each of two elimination gates gets packed into a suitcase. Pick up items, use your driver’s rechargeable special and get to the plane first.

Quick Race starts the default race from the home screen. Standard Race opens the six airport courses, with tabs for four drivers and four buggies. The kart accelerates automatically, with keyboard, controller and touch steering plus optional calibrated tilt. The results screen explains where you were eliminated or how fast you boarded. A qualifying win appears immediately as GUEST on the daily leaderboard. The booth can run offline and keep a separate read-only leaderboard window open for spectators.

Races and tests use the same simulation. Each track has a daily leaderboard, and interrupted races can resume unranked. We used IntelliJ IDEA for editing, debugging and inspections. Standalone Codex helped implement the game and run browser checks. Codex in the JetBrains Air plugin performed read-only reviews, including a stale leaderboard expectation that differed by 69 ms. [Read the workflow story](../AI_SHOWCASE.md).

## Historical production plan (2:35)

This shot list was drafted before the two published videos above.

| Time | Show |
| --- | --- |
| 0:00–0:15 | The home screen and Quick Race. Open Standard Race to show the track choices, then start Gate Expectations. |
| 0:15–1:20 | Show one genuine, uninterrupted winning race from countdown to finish. Keep both gates, a collectible and the special in view. Allow the full run if it ends sooner than the budget. |
| 1:20–1:45 | Show the result, quip, rank and daily best. Show the GUEST row appearing on the separate display, then optionally enter demo initials and show the committed update. Keep the playing window focused until the race has ended. |
| 1:45–2:05 | Show Race Again and hand off via Next Player / Main Menu. In Settings, show default Touch and the explicit Tilt calibration control. Label any emulated mobile footage. |
| 2:05–2:20 | Show both windows using the same fixed localhost address, with the booth running offline. |
| 2:20–2:35 | Show the actual IntelliJ inspection and rear-view change for this build. Keep personal paths, browser profiles and unrelated project details out of frame. |

The plan called for labelling browser-driven runs, using audio with verified attribution or muting the recording, and reviewing third-party names and assets before upload.

## Independent playtest plan

No independent first-time player observations are recorded for this edition. The proposed protocol was to give 3–5 consenting players the home screen and observe without coaching. For each session, note whether they start, discover auto-acceleration and steering, use Item and Special, understand a gate cut, interpret the result and hand off. Record elapsed session time and any pauses, without names. Repeat on the actual booth computer with the second display, and try one landscape iPhone Safari and Android Chrome session with touch and tilt. Include combined steer/action, sensor denial, rotation, restart and a physical controller if available.

## Public-release review

The [source repository](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined) includes the [MIT license](../LICENSE) for our original code. The static build retains the [third-party notices for dependencies, fonts and 21 CC0 recordings](../public/NOTICES.md).

[Official rules](https://cloud9.devpost.com/rules) · [Category 3 submission specifics](https://cloud9.devpost.com/details/submission-specifics)

## Release qualification

The December 31, 2026 timing comparison used [baseline commit `30fd66c`](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/30fd66ceb1049493b311bf5e706d63c9f9c52d97), then on GitHub main and Vercel production, and a local desktop-polish candidate from the work recorded in [`b4ca981`](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/b4ca9810f41b96dfff5d8cfad390ff60fec93ebc). The local logs (`output/final-polish/baseline.json` and `output/final-polish/final.json`) omit the candidate’s exact commit and build hash. These results apply to the builds tested that day. The track-picker and January 1 boarding-screen changes landed later.

The real-time Playwright runs used headed Chrome 159.0.8154.59 on Windows 11 with Intel Iris Xe via ANGLE/Direct3D 11. Auto selected Balanced WebGL 2 at 1280 × 720 and DPR 1. The play window stayed focused, and no screen recording ran during the timed races. Paired sessions opened the spectator page in a second browser window.

| Run | Results | Real frame intervals |
| --- | --- | --- |
| Baseline | 2/2 finished. One with the display. Cold page to result took 21.4–26.5 s. | Live p50 16.7 ms, p95 16.8–17.0 ms, p99 17.0–17.1 ms, max 116.9 ms. |
| Local desktop-polish candidate | 8/10 finished, seven with the display. Includes a 49.607 s win on Race Again, committed to the display during that session. Finished sessions took 19.8–52.6 s. | For completed races, live p50 16.7 ms, p95 16.8–17.0 ms, p99 16.9–17.2 ms, highest max 100.2 ms. |
| Candidate interruptions | Two paired sessions paused and became unranked. No launch stalled. | 1,068 and 1,285 ms gaps with no overlapping JavaScript long-task samples. |

The largest observed main-thread tasks occurred before Go, including a 2,194 ms baseline startup task and 846–865 ms startup tasks in some candidate runs. The race interruptions had no established cause. The candidate kept the timing guard and graphics presets, compiled and uploaded the scene before play, and bypassed the garage preview for default Quick Race. Handoff and retry reused the renderer, with stable resource counts across consecutive sessions. Balanced visual checks kept the same models, track and lighting while sharpening the Personal Space reaction.

| Evidence | Scope |
| --- | --- |
| Controlled-clock automation | The [browser checks](../README.md#build-and-verify) exercise race outcomes, all six tracks, records, and pause/restart. Mobile browser emulation covers touch, tilt and permission fallback. |
| Real-time browser performance | The scripted desktop batch above ran against the browser’s real clock and completed eight of ten candidate sessions. |
| Physical-device testing | The desktop batch ran on the Windows 11 computer described above. Physical iOS, Android and controller tests and event-hardware qualification remain unverified. |
| Independent human playtesting | The protocol above has no recorded observations. |
