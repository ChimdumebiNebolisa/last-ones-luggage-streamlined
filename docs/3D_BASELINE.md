# Archived formation-game 3D baseline

This reference predates the booth racer. It records the YOUx3 formation build served at the time of capture. [Current booth build instructions](../README.md#build-and-verify)

At the time, the clean local checkout, origin/main and the Vercel deployment at `youx3.vercel.app` all identified **533faef6897bd80e09ac7e28bf85e9ef47f6372a**, v0.3.0. Production was READY, deployment `dpl_H68VkG3dQ36c8bf57SyhbAa4hosS` ([immutable deployment](https://youx3-a68dfwz2z-chimdumebinebolisagmailcoms-projects.vercel.app)). The notes retained this deployment for rollback. A detached worktree at that SHA supplied the control build. The feature branch was `upgrade/alpine-3d`.

## Source inventory

| Area | Control |
| --- | --- |
| Simulation | [Course registry and scoring](CIRCUITS.md), fixed 60 Hz. Echo 3,600, Interlock 4,200 and Convergence 4,800 in 2,208 ticks. First Contact 1,800 in 1,128 ticks. Development B 5,400 in 3,432 ticks. |
| Controls | Enter, arrows, A/D, touch, Esc, Academy P/resume, sound preference and system motion. Hidden tab, rotation, navigation or a gap over 250 ms invalidates ranked play. |
| Graphics | Phaser Canvas lifecycle, 1280×720 drawing buffer, track and airfield art, real recorded home demo. Samples use tick − 1. |
| Results and persistence | Paths, medals, session PB, recommendation, replay goal, guest initials, separate device top 20, simulated benchmarks and confirmed clear. |
| Distribution | Static Vite, local fonts, offline Node server, /proof.html, /?display with 150 ms broadcasts. Global unavailable in production. Firebase only in the loopback emulator build. |

## Fresh observations

Node 24.14.1, npm 11.11.0, Windows 11 Home, i7-1355U, 16 GB system memory, Chromium 161.0.8219.4, headless full Chromium channel, ANGLE Intel Iris Xe D3D11. No controlled power profile or dedicated booth. `npm ci --no-audit --no-fund`, `npm test` (31/31), `npm run build` passed. The game chunk was 1,228.86 kB / 331.93 kB gzip. No live sign-in tested.

With `node scripts/offline.mjs`, the first `node scripts/flights.mjs http://127.0.0.1:4174/ before A` interrupted at 300 points (1,006 ms gap). A separate capture in `isolated/A` completed at 3,600 in 37,925 ms including automation overhead. See the verification archive for raw observations, actual three-pass images, and the unsuccessful attempt. `scripts/performance.mjs` at 1920×1080, DPR 1 recorded cold ready 1,052 ms, p50/95/99 16.7/16.9/17.3 ms, max observer interval 300 ms, score 500. Warm reload interrupted (controller gap 1,732 ms). These measurements include other workloads. The frame observer excludes the transition to interruption. An observer maximum cannot replace the controller's interruption check.

## Sample archive

[snapshots.ts](../scripts/snapshots.ts) serializer v1 ran against the original engine. [Gzipped fixture](evidence/3d-samples.json.gz) contains compact UTF-8 JSON, insertion order, exact JS numbers, no trailing newline. SHA-256 of decompressed bytes is `60369af9be926762785c9520e1bd41a793986502086f0840f964714e32795c74`. Each route has witness, recovery, overlap, short-hold and fixed policies. For each tick the row records input, elapsed, sector, pass, tick, rest, x, velocity, appended sample, replay samples, approaching gate, dwell, event, score, tiers and feedback. Final ledgers include formations, retry goals and medals. The x column retains the last sample on transition ticks. Private assignment streaks are covered by the existing GateWindow tests. No private state is exported at runtime.

The checked-out historical v3-routes.json SHA-256 was `cf41b1fee81125b0a346bba5921bd9a31dad26c49d77317027255fd9cea09f1d` and src/benchmarks.ts was `f86bb0b0e295be87a9424ca689f027c94566e0e35bccb30d927d07bb1e51b9ee`. The original A/B preservation archive and serializer remain in place.
