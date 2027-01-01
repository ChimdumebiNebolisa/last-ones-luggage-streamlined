# Archived Flight 009 full-game release checks

These records cover the separate full-game line at `youx3.vercel.app`, including championships, practice, accounts and Alpine Relay. They describe the cited revisions and working builds. The commands below use that environment and its scripts. Some referenced evidence is local or private. See the [Cloud9 booth edition’s release evidence](CLOUD9.md#release-qualification) for the submitted game.

## Full-game rules 4.0 local qualification

Base `70c68a44cdd8e4bf4d49914c8cdb5db18afd6969`. The release handoff records the final Git tree, the serving commit and the production checks separately. See [IntelliJ and account evidence](INTELLIJ_WORKFLOW.md) and the private Flight 009 gallery. Earlier results below are dated checkpoints.

The revised steering model and opponent lines reduced observed rail contact from 2,962 to 319 ticks in matched traffic. With pickups enabled, clean steering won 247 of 1,000 Gate races and rapid use won 805. With pickups off those counts were 630 and 991. These two drivers choose different lines. All 6,000 idle and fixed-direction controls lost. In the separate fixed-input timing study, immediate and timed use won three and four of the 384 reserved starts respectively. A fixed recording cannot react to a hit. Treat the six-course data as comparative evidence, not a prediction of human win rates.

| Track | Timed use | Immediate use | Delayed use | Steering only | Alternate line |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gate Expectations | 244 | 248 | 276 | 144 | 244 |
| Carousel 6 | 311 | 298 | 306 | 242 | 182 |
| Last Connection | 119 | 141 | 115 | 13 | 119 |
| Terminal Rush | 184 | 188 | 209 | 73 | 184 |
| Frozen Freight | 225 | 191 | 211 | 87 | 225 |
| Duty Free-for-All | 295 | 305 | 316 | 212 | 295 |

Each entry is wins per 384 starts. Each policy used 16 pairings, 20 tuning seeds and four held-out seeds. The inner line and outside conveyor differ on Carousel. Last Connection remains the hardest to win on steering alone. The matrix precedes the change clearing residual push after 30 ticks. The flight04 evidence folder includes `balance23.csv`, `strategy23.csv`, `sweep23` and `proof26b.json`. The championship verifier reproduced 195 rounds across 48 full schedules, including tiebreaks and saved races.

The owner ended the optional spectator test after 2,638.8 seconds on an intermediate build. Of 54 attempts, 46 finished and eight correctly paused after gaps over 250 ms. The last 16 finished consecutively. Several gaps overlapped capture or host delays. The cause of every gap is unresolved. See `scheduling19.csv`. No threshold changed. The shorter hardware check below and controlled handoffs remain separate measurements.

The local Firebase rehearsal validated a 48.664 s result, tied names, rank 55, cancelled deletion, account isolation and reconnect after a handoff. All fixtures used a loopback emulator. The spectator now receives a clean lobby snapshot during practice. The display cannot recover practice eliminations from hidden packet fields.

The release build passed 375 tests, npm run test:firebase, npm run build and the four offline routes. Both renderers verified the direct effect strip, frozen lesson, prompted and independent repeat, and a real race after the lesson. See `suite27.log`, `firebase27.log`, `build28.log`, `cues28-*.log`, `repeat29-*.log` and `release30.log` under `output/upgrade/flight04`. Hardware and first-time player observations apply only where explicitly recorded.

One controlled 100-race run produced 49 wins and 17 each of second, third and fourth. It used the earlier local candidate on Intel Iris Xe through ANGLE. The six-lesson browser pass also exercised 16 pairings and 19 guide entries. All 150 controlled Relay flights passed. During separate real-time checks a solo Standard race finished in 48.455 seconds. The paired run paused for a 1,067 ms gap. A later isolated spectator run finished in 48.483 seconds with p95 16.8 ms, p99 17 ms and a maximum gap of 83.3 ms. Relay paused twice before its real-time production test passed with 3,000 points. A later local race smoke test still hit a 918 ms gap. No timing threshold was waived. These observations span multiple working builds and do not qualify a final release.

### Gate, guide and handoff retests

The browser completed 100 controlled handoffs with one canvas and the same 252 geometries, 8 textures and 11 shader programs at each finish. All six tracks kept their resource counts stable during each race. Returning to Gate Expectations retained two service-bay geometries. The telemetry now refreshes on a new race even when both scenes report tick zero.

Two earlier Standard batches each finished seven of eight races, with interruptions of 1,600 and 1,817 ms. A replay of the first cut exposed a font fallback and repeated card construction. The game now prepares the cards before GO and uploads selected-course geometry before racing. The next 1280 × 720 Balanced batch on Intel Iris Xe finished five solo and three paired races. Worst p95 was 17.0 ms, p99 was 17.3 ms, maximum was 116.6 ms and keyboard input to submitted frame was at most 34.3 ms. This batch preceded later guide changes. A successful batch cannot rule out intermittent host stalls. The pause threshold remains 250 ms.

The 84-tick Espresso trial gained 6.52 m after two seconds across 36 setups, against 6.27 m at 78 ticks and 6.77 m with a stronger experimental launch. The stronger launch added one sustained pass, so the 84-tick tuning stays. Using Espresso during Priority Boarding adds 18 ticks. The event now reports all 102 ticks. Waiting until Priority Boarding ends gave the longest mean distance over 3.5 seconds with the retained tuning.

The complete Lost & Found sequences exposed a crash after the protected-gate example, a dodge that still hit and a barrier without a trailing target. Each corrected setup now runs through the end of the effect. The keyboard checks cover focus across variants and the paused tick on return. The browser checks also confirm manual replay, automatic restart and unchanged device storage. The eight exact finish patterns include three drivers tied for second. The Firebase emulator accepted the verified 48.948 s race and recovered a pending win only for its owner after a handoff.

Run from the checkout after the build. Restart the offline server in a separate terminal after each build. The commands below use PowerShell and keep evidence outside the bundle. Use a fresh output directory for each test series.

```powershell
$run = 'output/upgrade/qualification'
$race = 'http://127.0.0.1:4174/'
New-Item -ItemType Directory -Path $run
node scripts/race-decisions.ts "$run/decisions.json"
node scripts/race-boost.ts "$run/boost.csv"
node scripts/race-ties.mjs "$run/ties"
node scripts/race-resources.mjs "${race}?graphics=balanced" "$run/resources"
foreach ($tier in 'balanced','legacy') {
  node scripts/race-guide.mjs "${race}?graphics=$tier" "$run/guide-$tier"
  node scripts/race-demos.mjs "${race}?graphics=$tier" "$run/demos-$tier"
}
```

### December 30 follow-up

The earlier balance sample here used the overpass revision before the opponent update. Each branch advances by its sampled arc length. Both branches use the same progress coordinate at the merge. The outer conveyor took 7.003 s and the inside line 6.713 s on the first comparison. On the second belt the outside took 6.102 s and the inside 7.480 s. Both routes produced wins. The delayed strategy won 364 Carousel races against 351 for immediate use. On Gate Expectations the immediate strategy led by seven wins over timed use. The alternate policy differs only on the two-belt road.

The first three roads account for the original 48 cells. Every pairing uses seeds 9–28 for tuning and 1020–1023 for the separate comparison. The diagnostic seed 9 row overlaps the tuning sample. Run `node scripts/race-stats.ts output/upgrade/<run>/matrix` after `race-matrix.ts` to reconstruct the 16 controlled physical probes and the 1,440 strategy summaries. The winner column now comes from a settled field after an early player loss.

`race-grid.mjs` selects the driver, buggy and road in a real browser. It exercises Rear, compares the finish tick and place to the input replay and hands off after every race. The Balanced pass yielded 67 firsts, 21 seconds and four each in third and fourth. The accelerated clock provides no performance evidence.

The 346 checks include three historical Cup entry points, duplicate settlement, sprint recovery, same-tick defenses, a new missed-shot comparison and item protection at the exact 52 m boundary. The emulator rehearsal used two independent browser profiles, selected one guest result from two, finished offline and checked for duplicates after reconnecting. A private localhost Google sign-in reached the dedicated Firestore project. No public time was submitted. Production workload identity remains unverified.

The reduced-motion walkthrough found a Garage that changed the ratings without changing the vehicle. The test now compares pixels after the selection changes. A camera focused on the midpoint could also lose the incoming bag and driver. Both now stay in the practice view during the approach. The [W3C guidance on motion from interaction](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) informed the manual stepping and redraw behavior. The [game accessibility language guidance](https://gameaccessibilityguidelines.com/use-simple-clear-language/) informed the action prompts. Three sizes passed on Balanced and Legacy with 19 demonstrations, six practice selections and all ten offline board selectors.

The initial real-time 1280 × 720 timing set completed six of eight with pickups and four of eight without. Among completed trials, the median p95, p99 and input-to-submitted-frame estimates were 16.8, 17.1 and 16.45 ms with pickups and 16.85, 17.05 and 16.25 ms without. The two baseline samples also paused. These measurements cannot establish a pre/post performance gain. Retain failures and check the private run ledger before using any numbers as release evidence.

### Follow-up checks on the working branch

On Windows, Chromium 161.0.8219.4 reported ANGLE using Intel Iris Xe and Direct3D 11. This series uses base `70c68a44cdd8e4bf4d49914c8cdb5db18afd6969`. The local patch and private manifest identify the edits. Measurements span successive builds.

| Check | Result | Evidence under `output/upgrade/flight02` |
| --- | --- | --- |
| 96 browser races per renderer | Finish times and places matched the input replay. Legacy yielded 70 firsts, 18 seconds, seven thirds and one fourth. | `fork-grid-{balanced,legacy}/grid.json` |
| Repeated handoffs | Another 100 cycles completed on Balanced. | `handoff-final/checks.json` |
| Live runs at 1280 × 720 | One of eight finished with pickups and two of eight without. The worst gaps were 1,536 and 1,935 ms. | `timing-final.log`, `timing-disabled.log` |
| No steering | Fourth place with no steering latency sample. | `idle-current.log` |
| Spectator | Over 181.62 s, one launch stopped, two races paused and two finished. A second 138.18 s run had six starts, five pauses and one finish. No stale snapshots. One callback, one audio context and two observers remained. | `soak-current.log`, `soak-recheck.log` |
| Four simultaneous effects | Peak gap of 1,450.1 ms, then 18.9 ms on retry. The last sample in each had 136 calls and 80,654 triangles. A separate blank page stalled too. Its delays did not coincide with most rendering stalls. | `effects-current.log`, `effects-again.log`, `paired-diagnostic.json` |
| Owner separation | The emulator accepted a Standard win. The passport upload failed deliberately. The next guest and a second account each saw zero races. After a reload and two retries the owner saw four races on both profiles. | `twodev2.log` |
| Flight School | A 30.5 s wait used to trigger Pause. Both renderers now retain the six prompts until input, including after a short Item hold. The live race cutoff remains 250 ms. | `hold-before.log`, `hold-balanced.log`, `hold-legacy.log` |
| Current checks | Build passed. Five timeouts while testing concurrently. All 352 tests passed with two workers and again with default concurrency. Both games and displays, four reloads, 62 static files and launch recovery passed. | `hold-build.log`, `hold-tests.log`, `retest.log`, `plain.log`, `hold-routes.log`, `hold-guards.log` |

The spectator harness now counts sessions only after GO. It resets the sample count for each session and fails a stopped launch separately. Run `node scripts/race-touch-school.mjs "http://127.0.0.1:4174/?graphics=balanced" output/upgrade/<run>/school` against the offline build and repeat with Legacy in a fresh folder. The timing follow-up specified profiling with a visible display on an idle 60 Hz machine. The owner later cancelled the full-hour check. Physical phone review remains unverified. No production release or rollback occurred.

### Flight 009 course and ceremony review

The third series lives in `output/upgrade/flight03/`. The earlier candidate numbers above remain for comparison. Each command writes to a fresh directory. For the browser checks below, `$url` ends in a slash and `$balanced` adds the Balanced query to that URL.

| Check | Command | Evidence and scope |
| --- | --- | --- |
| Countdown and display | `node scripts/race-start.mjs $url "$e/start"` | The original board missed Go and reported Grand Prix finishers as packed. Both windows now agree. The controlled 120 Hz run holds tick zero through the lights. After 90 slow frames Auto changes from 1280 to 960 pixels on retry. No manual tier change. |
| Tied places | `node scripts/race-ties.mjs "$e/ties"` | Six isolated finish fixtures compare time, points, rank, spacing and spectator labels. The first assert caught separated steps. Reviewing the images also exposed the cargo door blocking the camera. A pixel check now covers it. |
| Standard results | `node scripts/race-ceremony.mjs $balanced "$e/results"` | Four real simulated finishes through browser controls. Skip, details and three viewport sizes. Clock controlled. Repeat with Legacy. |
| Switching controls | `node scripts/race-hybrid.mjs $balanced "$e/devices"` | A wrong shield press, paused guide, emulated controller, touch, rotation and reconnect all use the same incoming suitcase. Repeat with Legacy. |
| Route choices | `node scripts/race-lines.ts "$e/lines"` | Two Carousel wins, two service road wins, a comeback and a case replacement. Signed elevation and bank are in each road CSV. |
| Browser matrix | `node scripts/race-grid.mjs $balanced "$e/grid"` | 16 combinations on each of six courses. Compare the exact finish tick and place. The menu draws a new seed for each Open race. Keep the logged seed. |
| Profiling | `node scripts/race-profile.mjs $balanced 5 3 1280x720` | Real RAF on a 60 Hz display. Keep the machine idle and run without screen capture. Repeat with NO_PICKUPS=1 and use IDLE=1 separately for the negative input check. |

For a single open course set ROAD to 1 through 5, then use one solo and one paired run. The scripted line uses Carrie On and buggy indices 0, 2, 0, 2 and 1 in course order. Standard retains driver and body zero. The browser and the Node process independently record delayed timers. A delay in either does not excuse a failed frame. Input latency measures the interval from a synthetic keyboard edge to submission of the first frame with the steering change. Real display latency is unknown. The two browser pages report their visibility and sequence numbers. These runs do not certify two physical monitors.

### Timing review on the final local HUD build

The 357-test suite passed. The four-driver fixture reached 17.5 ms on retry after an earlier 1986.4 ms stall. All eight Standard trials finished on Balanced. The worst p95 was 17.0 ms, p99 17.2 ms, maximum 83.4 ms and keyboard-to-frame estimate 34.7 ms. High, Low, Auto, Legacy and both alternate sizes finished. The idle driver placed fourth without a steering sample.

The paired runs on Frozen Freight and Duty Free-for-All paused after 1684 and 416 ms. The no-pickup batch finished 5 of eight with a worst interval of 1233.3 ms. Another spectator run completed 6 races in 317.79 s with a maximum interval of 100.0 ms. The cause of the intermittent stops remains unresolved. Preserve the threshold and the full series in the private evidence directory. No release occurred.

## Historical results before rules 4.0


[Separate full-game deployment](https://youx3.vercel.app/) · [Full-game departures](https://youx3.vercel.app/?display) · [Alpine Relay](https://youx3.vercel.app/relay/) · [Relay display](https://youx3.vercel.app/relay/?display) · [Historical demo plan](ENTRY.md#historical-full-game-handoff-plan)

## Scope and reproduction

The production reference was `629e9b85bc936e49b28004cdc67ca7ed0918c512`, deployment `dpl_H2ZwkMkhPTnwSNsq6RR2iajd82JT`. The single-course checkpoint is `f7b8ff8`. The application tested for release is `c5ae0b5a54c5a50ecd3b80a4e62d1a3b0f9099a2`. Later evidence and documentation commits can be compared with `git diff c5ae0b5 -- index.html relay public src package.json package-lock.json`. The production SHA, alias and smoke results belong to the post-deployment handoff.

Windows, Core i7-1355U, 16 GB RAM, Node 24.14.1, npm 11, Playwright Chromium 161.0.8219.4. WebGL 2 reported ANGLE, Intel Iris Xe and Direct3D 11. The reference ran from an isolated checkout on port 4274. Candidate servers used 4174, 4176–4180 and finally 4181, each restarted after building. The comparison used a fresh offline server per build, with timing in isolation and capture off. Raw evidence lives under ignored `output/` on the test machine. Paths below omit that prefix. Keep real races, controlled browser clocks, lab probes and the four-car graphics stress fixture separate.

| Requirement | Reproducible check | Evidence |
| --- | --- | --- |
| Fixed ticks, quantized replay, contact, safety, gate marker and dead heats | Vitest race and boarding suites, including 30, 60, 144 Hz and irregular intervals | `tests/boarding.test.ts`, `tests/race.test.ts` |
| Instant items, 10/11 ticks, missed rows, new target, last-instant shield, traps, multiple victims, cooldowns and inherited moves | Live simulation tests including 56 rejected presses across four rows and every legal driver/case combination | Same suites, `v21/lines/` and `v21/flight12/runs.json` |
| All roads, 16 pairs, six lessons, ten guide entries, paused guide, retry, Cup reload, idle demo and handoff | `race-modes.mjs` with Balanced and Legacy | `v21/desk12/`, `v21/desk12lite/`, `v21/check12/` |
| Direct touch on the race, slide, two fingers, rear view, cancel, loss of capture and pause on phone and laptop viewports | `race-touch.mjs` with Balanced and Legacy | `v21/touch12/`, `v21/touch12-lite/`, `v21/final12/` |
| Phone controls, keyboard, emulated pad, blur, held input, graphics loss, competing writes, old data and display expiry | `race-controls.mjs`, `race-guard.mjs`, `race-browser.mjs` | `controls-*/checks.json`, `v21/final12/` |
| 3,766 / 1,433 / 1,266 ms launch gaps, 249/250/251 ms boundary, double start and unranked resume | `race-launch.mjs`, `race-guard.mjs` and browser handoffs | `v21/start12.png`, `v21/final12/launch.log` |
| Art, inputs in rear view, item effects, packing sequence, result and spectator | `race-evidence.mjs`, `race-scenes.mjs`, gallery of controlled frames | `v21/visuals.html`, `v21/base/`, `v21/flight12/`, `v21/fallback12/`, `v21/ui12/` |
| Offline hashes, MIME, byte ranges, routes and independent channels | `race-routes.mjs` against offline, dev and preview | `v21/qa1/`, `v21/final12/` |
| Alpine Relay archive | Historical Relay runs for scoring, radio, controls, progression, display, graphics, storage and recovery | `v21/relay/`, `v21/relayRetry/`, `v21/relay-*/checks.json` |
| Public domain and retry | `node scripts/race-routes.mjs https://youx3.vercel.app/` and `node scripts/race-live.mjs https://youx3.vercel.app/ output/v21/production` in disposable profiles | Post-deployment smoke JSON and captures |

## Driving and balance · simulated

Dry grounded braking uses 0.141 slew, 0.167 gain and a 0.625 cap only at neutral or reversal. Full 7.8 m/s release went from 1.626 m and 383 ms to 1.090 m and 267 ms. Releases from 2 and 4 m/s took 83 and 167 ms. Turn-in, air, traction loss and hit states keep their own tuning. A 0.041 m/s headroom step keeps the top-speed rating modest. The push curve saturates smoothly. The same lab probes back Garage and the single-attribute tests.

Seed 9 steering sweep. Each row aggregates all three routes through the course across the specified periods and phases, or the separate 64 centre controllers. Passes here are changes of position in the historical harness. The results screen requires a sustained overtake. Contact counts include obstacle bump cues.

| Condition | First / second / third / fourth | Passes | Steering changes | Hits | Bump cues |
| --- | --- | ---: | ---: | ---: | ---: |
| Reference steer | 10 / 68 / 94 / 11 | 799 | 13,686 | 1,113 | 10,037 |
| Upgrade steer | 14 / 76 / 38 / 55 | 698 | 17,721 | 775 | 1,898 |
| Reference powers | 110 / 43 / 29 / 1 | 784 | 18,758 | 1,094 | 11,012 |
| Upgrade powers | 108 / 70 / 5 / 0 | 750 | 24,118 | 781 | 2,245 |
| Reference centre, steer | 0 / 0 / 37 / 27 | 51 | 944 | 325 | 851 |
| Upgrade centre, steer | 0 / 0 / 50 / 14 | 97 | 1,090 | 186 | 356 |
| Reference centre, powers | 4 / 18 / 41 / 1 | 144 | 1,452 | 376 | 2,464 |
| Upgrade centre, powers | 4 / 24 / 36 / 0 | 253 | 1,971 | 351 | 661 |

Of 183 steering comparisons, 118 places changed, including 13 wins gained and nine lost. In the two every-tick policy reversals, clean went from 75 to 14 bumps and inside from 72 to 11. Both now come second. The same historical input policy no longer gets periodic kicks from a continuing contact. With powers, 80 places changed, 29 wins gained and 31 lost. The faster release calls for more corrections with these fixed controllers. See `v21/{reference,final}-driving.json` for actual steering edges.

**Volume.** The 20,000 Gate Expectations races used ten policies, seeds 9–1008 and pickups on/off. Clean steering won 140/1,000 with pickups, including 134 comebacks, and 450/1,000 without. Repeated-button play won 883 and 998 respectively. Neither held direction won. Neutral won 5 and 31 on the wider diagnostic seeds. Standard and all 720 Open/Cup idle and held-direction checks across seeds 9–13 lost. No player is disqualified for low input. See `v21/shipping/`.

**Matched grid.** 48 road/driver/body cells × 24 seeds × five policies = 5,760 races, with 9–28 for comparison and 1020–1023 held out. Lane, bot policy and the six remaining-body assignments rotate. Counts below are wins out of 384 per policy, with the holdout subset out of 64 in parentheses. Inside omits outside carousels and is identical to the strategic line on the other two roads.

| Road | Strategic | Early | Delayed | Steer only | Inside | Winning times | Median winning margin |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| Gate Expectations | 268 (58) | 274 (52) | 294 (57) | 85 (8) | 268 (58) | 48.181–49.923 s | 7.93 m |
| Carousel 6 | 278 (42) | 258 (46) | 279 (50) | 133 (16) | 91 (16) | 49.284–51.564 s | 5.75 m |
| Last Connection | 47 (7) | 38 (5) | 45 (9) | 17 (2) | 47 (7) | 54.638–56.844 s | 9.90 m |

Driver order is Carrie / Crumbs / Hugh / Skidney. Counts cover all five policies. Early player elimination leaves the winner unknown.

| Road | First cut | Second cut | Known plane winner | Player first / second / third / fourth |
| --- | --- | --- | --- | --- |
| Gate | 161 / 283 / 685 / 791 | 468 / 346 / 500 / 454 | 595 / 527 / 238 / 258 | 1189 / 429 / 150 / 152 |
| Carousel | 372 / 408 / 557 / 583 | 460 / 248 / 485 / 527 | 462 / 615 / 273 / 255 | 1039 / 566 / 115 / 200 |
| Connection | 322 / 339 / 604 / 655 | 309 / 348 / 550 / 497 | 579 / 528 / 247 / 228 | 194 / 1388 / 122 / 216 |

Across strategic, early and delayed use, casts/opportunities were 3,288/3,288, 3,624/3,698 and 3,857/3,911. Helpful pushes per item fired were 392/5,592, 310/7,311 and 321/7,452. Rejected presses were 40,983, 40,647 and 67,464. The rapid controller retries every two ticks, so these counts include deliberate repeated rejection. No case was replaced under those three casting schedules. The late-cast trace in `v21/lines/case-replacement.json` shows an actual replacement.

Carrie/Frequent Flyer led Gate with 72/72 under those three policies. Crumbs/Frequent Flyer led Carousel and Connection with 62/72 and 12/72. Hugh did not dominate. Skidney was first out most often, 30–41% across roads, and still won with every body. Last Connection was difficult for these controllers, especially the last merge. Comparison seeds where strategic use won and early use lost numbered 34, 47 and 38 respectively. On Connection early beat delayed in 32 cases and the reverse in 39. The matched comparison changes both button schedules. It cannot isolate a single button as the cause.

Run `node scripts/race-lines.ts` for overhead and elevation samples, speed traces and replay commands. Equal approach speed with one kart on Carousel measured belt versus inside at 6.490 vs 6.765 s and 6.044 vs 6.421 s. The belt omits the inside curvature bonus. Crumbs took the conveyors and won in 49.976 s on seed 9. Hugh won inside in 51.122 s on seed 18. Seed 14 has a last-to-first Gate replay. See `v21/matched/road-{0,1}.json`, `v21/runway/road-2.json` after matching the raised ramp with takeoff, and `v21/numbers.json`.


## Art and writing review

The review looked for interchangeable shapes, inconsistent props, repeated punchlines, generic instructions and sentences assembled directly from system events. These are editing questions. Appearance or word choice alone cannot establish authorship. The [Steam review study](https://arxiv.org/abs/2608.11539) examines player perceptions. [GDC’s graphic design session](https://gdcvault.com/play/1022983/Art-Direction-Graphic-Design-is) discusses a consistent visual identity across the game, and the [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/use-simple-clear-language/) informed the short instructions.

The winged suitcase ties the Flight 009 sign to the actual kart body. The four silhouettes in Garage match its four bodies. Route diagrams plot the two real ticket gates. The winner gets a boarding pass and a packed driver gets an orange claim check. The departures feed names the attacker, counter, pass or assist. The rematch text gives the rival or the time to chase. The local typefaces, mountain panorama, driver colours, track sightlines, radios and full 3D vehicles stay in place. Inspect `v21/visuals.html` and the full-size images it links to.

## Release history and verification boundaries

The first rehearsal found an old wordmark split across HTML elements on the Relay display. It now says Barely Air. Public identifiers, links and the keys for existing records, settings and communications keep their original values. No user store was cleared. Browser tests used isolated contexts.

Reruns retained the original failures. Early clocked scripts assumed immediate launch. They now pump the real preparation frames first. The first multi-touch trial exposed a secondary tap on Pause that didn't fire a click. A second finger can now pause directly while steering. Cancel, loss of capture and retry clear direction. The first course-switch test sampled different angles in a rotating preview. The revised test starts at the same angle, rotates a full turn on every visit, checks for actual allocations and compares programs, textures and geometries after warm-up.

No external KIT was available. The archived flight checks used the repository's own fixtures. Touchscreen and gamepad events were emulated. No physical controller, tactile feedback, separate phone or second physical display was measured. Tests measure an input edge through the first submitted frame with changed steering. They cannot measure the time until light reaches the player.


## Browser results

The production build passed type checking. All 277 tests in 12 files passed. The offline server returned matching content for 60 files, including MIME checks and media byte ranges. Both games, both displays, reloads and the two settings links worked offline, in development and in preview. See `v21/build12.log`, `v21/check12/index.log`, `v21/final12/index.log` and `v21/recheck/`. The scripted runs used the normal game controls. The clocked tests control frame intervals. They do not establish frame rate.

| Course | WebGL win, seed | Legacy win, seed |
| --- | --- | --- |
| Gate Expectations | 48.970 s, 9 | 48.970 s, 9 |
| Carousel 6 | 50.154 s, 10 | 49.868 s, 11 |
| Last Connection | 55.672 s, 12 | 55.380 s, 9 |

Only Standard fixes the seed. `v21/{flight12,fallback12}/runs.json` holds the actual commands and event sequences. The lab compared all pairings from both sides and in motion. An earlier phone capture showed the floating Open button covering the buggy description. Separating the scrolling body from the action row fixed the overlap. See `v21/ui12/{garage360,map360,map844}.jpg`. The boarding pass and claim check keep the winner or eliminating rival visible. The Legacy checks cover all tracks, lessons, guides, cup and recovery. The gallery includes front and rear shots, active signatures, both cut sequences, finish frames, the gate approach, ice, belt, pickup, jump, landing and both displays.

**Controlled endurance.** All 100 races completed from grid to result and handoff with the expected crossing tick and a clean new start. The fixed test rotation produced 49 firsts and 17 each in the other three places. All 100 results kept one canvas, 224 geometries, 7 textures and 11 programs. Browser JS heap samples ranged from 21.66 to 39.81 MB with median 23.64 MB. Handoff wall times (including browser automation) ranged from 153 ms to 14.13 s, median 443 ms. Host contention was severe during part of this run. A separate one-second Node timer also took multiple seconds to advance. No data was removed. See `v21/handoff12/checks.json` and `v21/host.csv`. After warm-up the three full-turn Garage inspections repeated at 156/6/11, 156/6/11 and 159/5/11 geometries/textures/programs respectively.

**Relay.** The archive checks exercised 150 routes, all 30 levels with scores, imperfect inputs, progression with reload, 30 visual runs and 60 repeated flights, tutorial, board, radio, recovery, controls and separate display. Three early load-sensitive checks for layouts, feedback and controls passed on isolated retry with the same deadlines. No Firebase-facing code changed. No external comparison is claimed.

## Real-time measurements

These runs used the browser clock and an integrated Intel GPU. All ratings below are per-run frame-interval percentiles in milliseconds, followed by the maximum recorded interval. Keyboard values are one sample per race from the first real steering edge to the first changed submitted frame. The reference harness was instrumented in its own checkout. The no-input control ended third with no sample. Diagnostic builds with pickups removed had zero rows. Standard had seven.

| Balanced 1280 × 720 | Completed wins | Frame p50 / p95 / p99 / max (ms) | Response p50 / p95 / p99 (ms) |
| --- | ---: | --- | --- |
| Reference solo | 2 | 16.7 / 16.8 / 17.0 / 150 | 14.2 / 17.4 / 17.4 |
| Reference with display | 1 | 16.7 / 16.8 / 17.2 / 199.9 | 46.3 / 46.3 / 46.3 |
| Upgrade with display, short soak | 3 | 16.7 / 16.8 / 17.0 / 83.3 | 16.1 / 31.8 / 31.8 |

Frame columns show medians across the completed wins and their single worst frame. Response tails use the maximum in these small samples. The successful runs cannot describe reliability on their own. Five of eight reference attempts and all eight attempts in the initial release batch had interruptions. The initial reference stalled up to 3,717 ms. The release batch stalled up to 1,867 ms. Five solo and one paired no-pickup runs also stopped, with a worst gap of 3,567 ms. The two completed no-pickup wins with display had p95 16.8 ms and p99 at most 17.0 ms. These batches failed their uninterrupted timing checks. They are retained in `race-profiles/{1798654382768,1798662431811,1798662658365}/profile.json`.

**Soak.** In 184.82 s of real time the active spectator received 1,225 racing updates across five sessions, without stale snapshots. Three wins finished in 48.915, 48.904 and 48.908 s. Two trials interrupted at ticks 1,922 and 26 with gaps of 1,982 and 1,002 ms. The first click to visible grid took 219.1 ms and grid to GO 20.8 ms. Subsequent grids took 11–13.8 ms and then 32.5–38.8 ms to GO. One animation callback, one audio context and two observers remained. Listeners fell from 200 to 168, nodes from 3,740 to 1,185 and JS heap from 17.67 to 10.30 MB. Cumulative script time ended at 30.95 s. See `race-profiles/1798663360584/profile.json`. This does not establish uninterrupted hour-long stability.

**Effects load.** The artificial four-car fixture reached 122 draws and 70,732 triangles, up from 119 and 70,164. Reference and release p95 were both 16.8 ms, p99 16.8 and 17.9 ms. See `race-effects-{1798654135966,1798662971447}`. The normal reference sampled 24–86 draws and 16,548–53,082 triangles with 197 geometries, 4 textures and 10 programs. The flight signs and extra effects add resources. No graphics caps or ranking limits were relaxed.

**Other runs.** High finished first in 48.914 s with p95/p99 16.8/17.1 ms and a 63.6 ms response. Low, Auto, Legacy, 1920×1080, 390×844 and the solo and paired new-course samples all encountered interruptions. See `v21/timing12`, `v21/relayTiming` and the referenced `race-profiles` directories for unrounded per-run frame times, steering edges, long tasks, memory, resources and failures.


In the final rehearsal, Hugh's Ram & Cheese special and the Cold Feet body were inspected on Carousel 6. Standard returned to Carrie on Gate Expectations. Left, Rear, Special and Item were exercised through an elimination at 16.957 s and a clean retry. Both spectator feeds updated independently. The script now checks the actual live Architect phase, the first steering command and ready-to-spent transition. Its initial text assertion expected mixed case where the screen renders capitals. Later retries keep a diagnostic of the live screen if the race stops. See `v21/live0/smoke.json`. The real-time 1920×1080 Relay production test passed with 3,000 points, rank and display after earlier stalls. See `playwright/production/run-SVSQXi`.

In a separate control, two blank tabs ran without the game. A 550 ms gap was measured in one of them near startup. Both the original and the upgrade then finished early-loss routes with no such concurrent stall during that short comparison. This is evidence of jitter outside the game. It does not identify a cause for every gap. No consistent trigger at a particular race tick, collision or location was found. The live clock still detects and interrupts every gap above 250 ms.

The three completed spectator wins sampled 25–88 calls and 22,214–53,598 triangles with 221–224 geometries, seven textures and 11 programs. An interleaved retest on ports 4274 and 4181 produced two reference wins (solo, display) at p95 16.9 ms. The two release runs paused at ticks 982 and 1,940, with frame gaps of 1,334 and 1,501 ms. See `v21/recheck/index.log` for the commands and server identities. The baseline script in this pair was launched from the candidate directory, so its recorded working-directory revision is the candidate's. The server and test script were the reference. `v21/measurements.json` and `v21/timing-table.md` include the stopped trials.

No reliable solo winning comparison or across-the-board hardware pass is claimed. The successful spectator runs met the target of p95 ≤20 ms, p99 ≤33.4 ms and keyboard-to-submission ≤50 ms on Balanced at 1280×720. The test windows reported visible in Chromium. No second physical monitor or dedicated GPU was tested. The one-hour soak was not completed. The owner designated hardware timing and the full hour as best-effort checks. The archived retest plan called for an idle 60 Hz host with hardware WebGL 2, a visible spectator and one hour of uninterrupted races and feed updates without resource growth.

Relay's five-run echo hardware batch had three interruptions and two clean passes. Slip Joint passed with 3,600 points. Summit and emulated phone touch passed on retry with the original assertions. See `v21/relayTiming/` and `v21/recheck/{summit0,phone0}.log`. The host timing failures remain part of the evidence.
