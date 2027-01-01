# Archived Alpine formation-game preview

This protected preview and its verification archive cover the earlier YOUx3 formation game. The setup and checks below belong to the preview checkout. [Current booth build instructions](../README.md#build-and-verify)

This document records the formation preview. Follow the [campaign instructions](../README.md) for the current game, production policy and recovery.

## Historical build

Private branch `upgrade/alpine-3d`, playable commit `071263593ff8ed2592116c443d0ca2801ce6f168`. GitHub triggered Vercel preview `dpl_NwrvTYMYJ5jEtcdA9UHkAhMNUDvr`. It requires Vercel sign-in. Vercel’s authenticated fetch tool can create a temporary access link internally. None was distributed. The game, display, proof, CSS, entry point, game chunk, renderer and notices returned 200. Build logs showed 41 tests passing and matching renderer asset names. Browser flights and screenshots used the local build.

## Rendering contract

One requestAnimationFrame loop replaces Phaser scheduling around the native Canvas path. It keeps the controller’s fixed 60 Hz accumulator and interruption rules. One canvas is attached at a time. Three.js 0.188.0 loads on request. Cancelled or failed preparation releases WebGL resources. Starting during loading flies in 2D. Context loss invalidates ranked play or freezes Academy until explicit resume on Canvas.

- Both renderers read the [same arrays](../src/presentation.ts) at tick − 1. The last confirmed formation drives one effect for up to 34 ticks. The six-step meter reads dwell. Numerals mark eligible flights. Dashed forecasts give way to the current recorded sample at contact.
- X = (lane − 2) × 4 m. Gate Z = (sample − gate.at) × 0.335 m. Craft Z = 0. The illuminated rim’s lateral extent is ±1.44 m, exactly ±0.36 lane. The hinged indicator stays flat during the scoring window. The wings and bezel do not score.
- Camera at (0, 9.12, 20.65), pitch −0.234 radians, 42° vertical field at 16:9. Menu projection shifts horizontally. Portrait shows a taller slice. Labels use projected percentages. The buffer respects device pixel ratio with 960, 1,440 or 2,160 pixel width caps and equivalent portrait pixel budgets. Projection tests use 10–12 decimal places. Scoring requires exact equality.
- A seeded 1,024² deck texture, three gate rows, three aircraft and 24 instanced sparks bound the main assets. The warm alpine site gives way to cold industrial trusses in Interlock and twilight radio dishes in Convergence. Lighting uses linear working colour, sRGB textures, direct and sky lights, contact shading and local emission. Low removes multisampling and sparks. Reduced motion also freezes scenery and banking. Existing sound and mute logic remains.
- [Geometry source](../src/three/). Only the distant panorama uses built-in image generation. The local JPEG is 257,880 bytes, SHA-256 `b907b0e396fa11094ee8239a8ffaac17c0505d7601314ce942316b252ab477a3`. The generation prompt and supplied concept (SHA-256 `4180165165d99d3cfb152cb92c57f12dff1c14aa2835901c6e6dabe25f3d2624`) stay in the evidence archive. [Notices](../public/NOTICES.md) include Three’s MIT license.

## Verification

Node 24.14.1, npm 11.11.0. A clean worktree passed `npm ci --prefer-offline --no-audit --no-fund`, `npm test` (41/41, eight files) and `npm run build`. Earlier runs timed out on the combined parity test and one existing benchmark test. The four cadence cases now run separately at the unchanged five-second limit. Hashed JS, CSS, fonts and images matched across builds. Windows line endings differed in HTML and notices.

The [fixture](3D_BASELINE.md) matched byte for byte for 25 recorded simulations under four tick groupings, including alternating zero and one, paired and variable updates. Those tests consume the engine and presentation data. Separate Playwright keyboard flights use the real UI. A driver timing correction removed a double clock advance on Convergence. No gameplay code or assertion was relaxed.

| Controlled clock | Echo | Academy | Interlock | Convergence | Echo after opening miss |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balanced 3D | 3,600 | 1,800 | 4,200 | 4,800 | 3,300 |

- Forced chunk failure, missing panorama, cancellation, absent WebGL, real context loss, ranked restart, practice freeze/resume and preference persistence passed. A first practice attempt timed out. Twelve course handoffs kept one canvas, 44 geometries, 4 textures and 16 programs. The demo trio used 67 draw calls and 30,378 triangles.
- Seven viewports from 320 × 568 to 1920 × 1080 passed outer-lane checks. A live second tab received 100 points. Local save, replay, reload and proof passed. Booth, spectator and retry scripts covered storage denial, malformed records, stale feeds, circuit isolation and hint reset. Ten virtual-clock Legacy handoffs kept 60 listeners and ten saved rows on the pre-final build.
- Balanced started, steered and returned home in Playwright Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 on Windows. No page errors. Installed the matching Firefox after the first launch lacked its executable. Backend recorded for Chromium only. The comparison decoded all 17 images, switched between three views and fit 360 px width.
- `npm run test:firebase` passed five rules tests plus emulator popup cancellation, private save, publish, pending retry, account isolation and deletion. No live OAuth, real scores or billing changes. Global stays offline. Future live setup requires separate authorization and Spark.
- Offline ZIP, 28 entries, SHA-256 `569beae7d6cfc2db6731d79754e086cc8f79a04e666a59787d873f4dd212798d`. Every extracted dist file matched. The game, both chunks, proof and spectator returned 200.

## Performance and coverage

Windows 11 Home, 16 GB, i7-1355U, Intel Iris Xe via ANGLE D3D11, **headless** full Chromium 161.0.8219.4. The browser reported hardware WebGL. This is a shared computer with variable load and memory pressure. Browser instrumentation does not establish booth or phone performance.

**Five neutral Echo starts per build.** Fresh 1280 × 720 contexts, DPR 1, four solo and one with display. Enter, no steering or recording. Per-run medians and ranges in ms. Original used the offline server, Balanced used compressed Vite preview at a different time. See paired test below for matched transport.

| Measurement | Original Canvas | Balanced 3D |
| --- | ---: | ---: |
| Home detected | 1,618 (757–2,334) | 1,320 (463–4,493) |
| Renderer detected | 1,619 (757–2,334) | 1,832 (1,383–4,623) |
| Enter to first active observer | 16 (16–42) | 38 (34–51) |
| rAF p50 | 16.7 | 16.7 |
| rAF p95 | 16.8 (16.8–17.0) | 16.9 (16.8–16.9) |
| rAF p99 | 17.2 (16.8–83.4) | 17.1 (16.9–17.2) |
| Worst observed active interval | 633.3 | 266.6 |
| Intervals over 33 / 50 / 250 ms | 8 / 5 / 1 of 4,171 | 22 / 10 / 1 of 10,991 |
| Observed long tasks / longest | 6 / 615 | 5 / 358 |
| Completions | 0/5 | 5/5 at 500 points |
| Full phase time | All interrupted | 36,875 (36,861–36,952) |

The observer samples rAF timestamps while state is play. The actual controller checks elapsed `performance.now()` between updates. The interval that ends in interruption disappears from the observer series. Original controller gaps were 1,264, 1,851, 621, 1,102 and 1,326 ms. The 266.6 ms observation in 3D did not trigger a controller interruption. The later steered tests did trigger interruptions. No threshold or simulation ticks were relaxed. The first observation was slower in 3D. One startup exceeded the 3 s goal. Median p95 increased by about 0.6%, but the incomplete control runs preclude a sustained-performance comparison. Fresh-context heap readings at the end of the five 3D trials varied from 10.16 to 12.97 MB. Heap readings are noisy and do not measure GPU allocations.

**Payload.** Vite output, decimal kB. The original game chunk was 1,228.86 raw / 331.93 gzip. The new shared game is 37.52 / 15.00. Entry is 8.04 / 3.58. CSS is 33.13 / 8.42, up from 23.32 / 6.68. Choosing 3D adds 573.13 / 145.06 for renderer and 257.88 for JPEG, about 403 kB together after JS compression. Vite warns about the optional chunk exceeding 500 kB. The first 3D run transferred 500,375 resource bytes by the time of observation including fonts and per-resource overhead, excluding the document. The offline server uses uncompressed files. The 8 s preparation guard returns to Legacy on a timeout. Auto stays on Canvas. Forced Low, Balanced or High requires hardware WebGL 2. Identifiable software renderers fall back.

**Scripted flights at normal speed.** The earlier Echo slice produced a 3,600-point normal-speed recording in 37,485 ms including automation. A separate slice trial with the display completed in 36,873 ms. Another interrupted at a 1,334 ms gap. On a later candidate the screenshot-heavy script saw five stops, ranging from 304 to 1,898 ms, including a practice pause. The following offline trials ran with scripted DOM arrow events, no screenshots and one browser for all circuits.

| Offline steering trial | Real elapsed (ms) | Outcome |
| --- | ---: | --- |
| Echo | 36,835 | 3,600 |
| Academy | 15,483 | Paused at 900 after a 1,389 ms gap |
| Interlock | 36,793 | 4,200 |
| Convergence | 22,792 | Interrupted at 2,200 after a 269 ms gap |
| Echo recovery | 36,764 | 3,300 |

The in-page observer began just after the start action. This explains why the elapsed time can read slightly under 36.8 s. Controlled-clock scores above are separate. A paused or interrupted score is never counted as a completed run.

**Separate real-time rechecks.** A fresh Academy attempt completed on Balanced at 1,800 in 18,787 ms. Convergence on Balanced interrupted at 800 after a 1,213 ms gap, then at 2,400 after 3,388 ms in a separate cold run. The same isolated test on Low completed all eight trios at 4,800 in 36,795 ms and passed all 12 anchor guidance checks. Every shipped course therefore has a normal-speed 3D completion across these profiles. Neither profile is qualified as the default.

**Mobile interface.** Chromium’s touch emulation passed mute persistence, practice pause/resume, hold, opposite-direction cancellation, release, touch cancel, ranked rotation, course filtering, offline Global and ten viewport checks with Balanced selected. The normal-speed portrait completion test then failed. A 1,698 ms gap interrupted Echo. The original and migrated Canvas runs also stopped before that check completed. This leaves the real-time portrait results and next-circuit sequence unverified in that run. There is no physical handset or full browser zoom coverage.

**Paired steering check.** Both builds ran on the same Vite preview setup and viewport with the Echo witness targets. The initial test completed the original flight at 3,600, then the harness waited specifically for an idle display even though it could already have received the result. The corrected harness waited for a feed state. It recorded both a solo start and an immediate second attempt with the spectator open. All four attempts in that series stopped. Results below are partial, including the spikes.

| Build | Controls / prepared | Start / retry to first observer | Controller gaps, solo / display | Key to changed HUD position, median (range) |
| --- | ---: | ---: | ---: | ---: |
| Original | 648 / 648 | 176 / 7 | 1,536 / 394 | 16.6 (3.9–19.9) · 17 changes |
| Balanced | 727 / 3,321 | 57 / 8 | 890 / 1,722 | 16.4 (9.1–40.2) · 4 changes |

This is delay from scripted key dispatch to the next changed position seen in a browser callback. It excludes hardware input and panel latency. The sample is too small to rule out degradation. The longest initial main-thread task was 147 ms for the original and 2,073 ms during 3D startup. Delays also occurred with Canvas, and the data cannot isolate how much came from shader compilation, texture setup, JavaScript or host scheduling. The fallback can be selected without loading Three. A synchronous startup task can delay interaction during explicit 3D preparation. Do not enable that path by default on this evidence.

**Recording.** The first final-build video driver timed out waiting for the renderer, though its failure screenshot showed the 3D menu. A separate Playwright capture without concurrent stills finished at 3,600 in 37,013 ms. The silent 1280 × 720, 25 fps clip shows the three real passes and six trios. The MP4 omits five seconds of startup only. The archive retains the full WebM and action log under `output/movie/`. The recording frame rate does not measure GPU throughput.

## Release gates

| Gate | Decision |
| --- | --- |
| G1 · Preservation | Pass for deterministic sample parity, fixture, ledgers, historical tests and exercised storage paths. |
| G2 · Visual | Playable Echo, three passes, moving craft, targets and original reference comparison available. Owner review pending. Some rock faces are visibly faceted and distant peaks share one panorama. |
| G3 · Full game | Course, local, spectator, fallback and emulator checks passed in automated coverage. Physical mobile and live Google sign-in are untested. |
| G4 · Performance | Insufficient for a default change. Real interruptions occurred on both versions. Intended booth hardware and a real phone are unavailable. No GPU timer, precise shader/decode split, input-to-photon measurement, guaranteed memory bound or complete hardware/profile matrix. |
| G5 · Release | Clean build and protected preview smoke passed. Public promotion withheld. No live deployment rollback performed. |

### Recheck and decide

The recorded setup ran the preview build on loopback, with supplemental scripts from the verification ZIP in `output/`. The paired check used separate control and preview build directories.

```sh
node scripts/graphics-layouts.mjs "http://127.0.0.1:4174/?graphics=balanced" mobile-final
node scripts/clocked-flights.mjs "http://127.0.0.1:4174/?graphics=balanced" gold
node scripts/render-profile.mjs "http://127.0.0.1:4174/?graphics=balanced" balanced 5
node scripts/flights.mjs "http://127.0.0.1:4174/?graphics=balanced" final-record A video
node output/real-flights.mjs "http://127.0.0.1:4174/?graphics=balanced"
node output/active.mjs ../control/dist dist
node output/capture.mjs "http://127.0.0.1:4174/?graphics=balanced" movie
node output/capture.mjs "http://127.0.0.1:4174/?graphics=balanced" repeat
node output/anchors.mjs "http://127.0.0.1:4174/?graphics=balanced"
node output/anchors.mjs "http://127.0.0.1:4174/?graphics=low"
node output/cross.mjs "http://127.0.0.1:4174/?graphics=balanced" YOUx3-Comparison.html
```

For the control, serve the original build, run the same profiler with a bare root URL and name the output `original`. Use the same device, power state, viewport, server and browser. Keep captures separate from timing. Record every interruption. Require p95 near or below 20 ms on the 60 Hz target, controls within 3 s where the control qualifies, no ordinary-play gap over 250 ms, no scoring drift and stable starts, retries and memory through repeated handoffs. Test the physical touch controls in both orientations. Keep Auto on Legacy until a profile qualifies.

**Uncoached test card · not run.** Give a new player the start screen. Time their first action, first pair, first trio and completion. Ask them to identify their craft without colour, explain a hold and find the marked lane at a Convergence anchor. Observe whether they choose another flight on their own. Check the same signals at spectator distance. Compare with Legacy and the supplied concept before approving the art. Use the [existing playtest sheet](PLAYTEST.md) to record results.

Three.js [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html), [colour management](https://threejs.org/manual/pages/color-management.html) and [resource disposal](https://threejs.org/manual/pages/how-to-dispose-of-objects.html) informed the implementation. The locked package and observed builds are the version-specific checks.
