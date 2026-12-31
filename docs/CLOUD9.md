# Cloud9 Category 3 · Submission draft

## Devpost description

Last One’s Luggage! is an airport kart race for an event queue. Four racers chase the last seat on Flight 009. The last racer through each gate gets packed into a suitcase. Pick up items, use your driver’s rechargeable special and get to the plane first.

Quick Race starts the default race from the home screen. Standard Race opens the six airport courses, with tabs for four drivers and four buggies. The kart accelerates automatically, with keyboard, controller and touch steering plus optional calibrated tilt. The results screen explains where you were eliminated or how fast you boarded. A qualifying win appears immediately as GUEST on the daily leaderboard. The booth can run offline and keep a separate read-only leaderboard window open for spectators.

The single deterministic simulation is shared by races and tests. Exact winning times are kept per track and local day, and an interrupted race can resume unranked. IntelliJ IDEA inspections found redundant rear-view input logic in the standalone source. Codex helped implement the game changes, replay the browser inputs and qualify the release. [Methodology and IntelliJ evidence](../AI_SHOWCASE.md)

[Working game](https://last-ones-luggage-streamlined.vercel.app/)

## Demo shot list · 2:35

| Time | Show |
| --- | --- |
| 0:00–0:15 | The home screen and Quick Race. Open Standard Race to show the track choices, then start Gate Expectations. |
| 0:15–1:20 | Show one genuine, uninterrupted winning race from countdown to finish. Keep both gates, a collectible and the special in view. Allow the full run if it ends sooner than the budget. |
| 1:20–1:45 | Show the result, quip, rank and daily best. Show the GUEST row appearing on the separate display, then optionally enter demo initials and show the committed update. Keep the playing window focused until the race has ended. |
| 1:45–2:05 | Show Race Again and hand off via Next Player / Main Menu. In Settings, show default Touch and the explicit Tilt calibration control. Label any emulated mobile footage. |
| 2:05–2:20 | Show both windows using the same fixed localhost address, with the booth running offline. |
| 2:20–2:35 | Show the actual IntelliJ inspection and rear-view change for this build. Keep personal paths, browser profiles and unrelated project details out of frame. |

Record your own genuine win or label any browser-driven run. Use the supplied audio with verified attribution or mute the recording. Review the footage for third-party names and assets before uploading.

## Unfamiliar-player check

Give 3–5 consenting players the home screen and observe without coaching. Note whether they start, discover auto-acceleration and steering, use Item and Special, understand a gate cut, interpret the result and hand off. Record elapsed session time and any pauses, without names. Repeat on the actual booth computer with the second display, and try one landscape iPhone Safari and Android Chrome session with touch and tilt. Include combined steer/action, sensor denial, rotation, restart and a physical controller if available.

## Public-release review

GitHub currently lists this repository as private and there is no root project license. The owner must approve publication, license choice and rights clearance, then provide a public YouTube demo and submit through Devpost. The default branch and hosted demo are independent of the original game. A repo-history Gitleaks scan flagged two `campaignPrefix+id` assignments in dormant Relay code. Both construct local preference keys. The repo also carries historical evidence and original-project references that need review before public sharing. The static build retains [third-party dependency, font and 21 CC0 recording notices](../public/NOTICES.md). Review first-party art provenance, dormant assets and historical evidence before declaring public-source rights cleared.

[Official rules](https://cloud9.devpost.com/rules) · [Category 3 submission specifics](https://cloud9.devpost.com/details/submission-specifics)

## Release qualification

The baseline was GitHub main and Vercel production at `30fd66c`. Timed browser runs used Chrome 159 on Windows 11, Intel Iris Xe via ANGLE/Direct3D 11, Auto → Balanced WebGL 2 and 1280 × 720 at DPR 1. The play window stayed focused and no screen recording ran during the timed races.

| Run | Results | Real frame intervals |
| --- | --- | --- |
| Before polish | 2/2 finished. One with the display. Cold page to result took 21.4–26.5 s. | Live p50 16.7 ms, p95 16.8–17.0 ms, p99 17.0–17.1 ms, max 116.9 ms. |
| Final desktop polish | 8/10 finished, seven with the display. Includes a 49.607 s win on Race Again, committed to the display during that session. Finished sessions took 19.8–52.6 s. | For completed races, live p50 16.7 ms, p95 16.8–17.0 ms, p99 16.9–17.2 ms, highest max 100.2 ms. |
| Final interruptions | Two paired sessions paused and became unranked. No launch stalled. | 1,068 and 1,285 ms gaps with no overlapping JavaScript long-task samples. |

The pre-GO path had the largest observed main-thread tasks, including a 2,194 ms baseline startup task and 846–865 ms startup tasks in some final runs. The current renderer already compiles and uploads the chosen scene before play. The gaps did not establish a specific cause. The fixed-step timing guard and graphics presets were kept. Quick Race bypasses the garage preview when using the default track. Handoff and retry reused the same renderer and resource counts stabilized during consecutive sessions. Balanced visual checks retained the original models, track and lighting. Only the existing Personal Space reaction was sharpened.

Controlled-clock tests separately exercise real simulation outcomes, records, pause/restart and all six tracks. Mobile browser emulation exercises Touch, optional tilt and no-permission fallback. This run did not reach ten consecutive completions. Physical iOS, Android and controller sessions, independent first-time human trials and event-hardware qualification remain conditional.
