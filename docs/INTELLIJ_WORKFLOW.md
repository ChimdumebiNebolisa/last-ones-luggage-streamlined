# Archived IntelliJ IDEA work on the full game

These Flight 009 debugger, test and Firebase notes cover the separate full-game line, including work based on `70c68a4`. Test counts describe the individual checkpoints below. The submitted booth edition’s IntelliJ IDEA and read-only Codex-in-Air work is documented in the [workflow story](../AI_SHOWCASE.md).

## A glance after the block

In the old mirror exercise, a player could block a suitcase and look behind afterwards. The test in `tests/flight.test.ts` presses Item at tick 4 and waits until tick 128 to use Rear. Codex entered this case in the IntelliJ editor and stopped at line 7 in the Node debugger. At tick 132 the player had one block. Evaluating the event history against the last command showed what happened.

| Tick | Observation |
| ---: | --- |
| 0 | A suitcase fired with activation 1. |
| 4 | The player triggered the shield. |
| 106 | The shield stopped activation 1. |
| 128 | Rear became active. The suitcase had already been gone for 22 ticks. |

The failing assertion expected false and got true. In the updated coach, Rear identifies a live shot. A fresh Item press must block that same shot. Repositioning the demonstration after the bend changed kept the projectile on course. The browser test waits for each prompt and supplies keyboard events. The simulation tests also withhold input for 1,800 updates at required presses.

## A checkpoint after the last command

The lap-two test compares all four drivers and item state before and after recovery. IntelliJ showed the last changed input at tick 3,281 and the saved and restored states at 3,882. The difference was 601 ticks. Replaying until the last command would lose ten seconds. The test submits the finish twice and requires one result with 10, 7, 5 and 2 points.

## Tools and limits

Codex operated IntelliJ for the regression example, item helper edits, debugger evaluations and npm actions. The agent also edited files outside the IDE, ran the deterministic checks and drove Chromium with Playwright. The recorded IntelliJ run passed 294 tests in 14 files and the production build finished with a bundle-size warning. Subsequent test counts belong to later revisions. No JetBrains AI Assistant, Junie or unaided human session is claimed. Original recordings and debugger images remain private.

## Local checks and Firebase boundaries

The full-game checkout ran `npm test`, `npm run build` and `npm run test:firebase` separately. The emulator project is demo-youx3-test. It uses loopback Auth and Firestore. A local Google chooser simulation covered cancellation, profile sync, an interrupted race, sign-out, a second identity and deletion. This does not validate production Google login.

The historical configuration used the dedicated Firebase project lol-last-ones-luggage on Spark. The Google provider is enabled. Firestore uses us-east1 and denies all direct client reads and writes. The production API uses a Google workload identity pool bound to the youx3 production subject, project ID and team ID. The server reads the public web configuration on demand. Opening the passport starts the sign-in setup. Guest play has no cloud dependency. No service account key is required. The VITE_RACE_FIREBASE override is reserved for the isolated browser harness. The local preview serves the guest game.

The historical handoff kept the production API separate from the Relay emulator and its rules. It recorded the need for an end-to-end identity check with test identities, covering the support name, Google consent, profile isolation, saved progress, read-only score views, sign-out and handoff. Test scores were to stay private.

Each verified attempt records its board, rules and setup, uses server time bounds and verifies input through the race simulation. Championship rounds advance transactionally. A server identity and replay constrain submissions but cannot prove the absence of all interruptions or automation. The handoff called for isolated-identity verification before enabling public results.

## Course and podium checkpoint

IntelliJ IDEA ran 353 tests and built the intermediate version. Inspect Code covered uncommitted files. Its 349 findings included a CSS error for `--ready`, which JavaScript filled only on the first HUD update. The special meter now starts at zero degrees. The remaining count included JavaScript and TypeScript warnings, weak warnings, HTML, spelling and style suggestions. This was not a clean inspection. Separate command-line tests cover the later camera, control and results changes. The local gallery keeps the debugger, test, build and inspection records separate from production evidence.

## Exchange boundary and browser handoff

On the local branch based on 70c68a4, IntelliJ IDEA 2026.3.2 ran the npm build, test and dev configurations. The build exited 0 with a chunk size warning. The suite passed 367 tests across 17 files. Vite served the local game on 127.0.0.1 port 5173. Playwright drove four consecutive handoffs through that server and saved the grid, pickups, both gates, jump, landing, results and spectator board. The stop button ended the server after the check.

The debugger stopped in tests/boarding.test.ts at the collection assertion. The stack and variables show the missed row, jump, cancellation, ten-tick hold and eleven-tick hold. Stepping over collection showed the original item at ten ticks and an exchange at eleven. The blocked counter returned to zero. The paused run exceeded Vitest’s five-second timeout. Running the same 367 tests in the debugger without pausing passed. These screenshots document logic only.

A later command-line test exposed a steering error on the first input from zero lateral speed. Correcting that input made the guide’s seven-metre dodge fail. The demonstration now gives both drivers nine metres. All 368 tests passed with three workers, including the original hit and miss assertions. Two tests had exceeded five seconds in the earlier concurrent run. The time limit was unchanged.

## Release build

IntelliJ Find Usages on the item list led to Powers.activate and its fired event. I compared the feed changes to 70c68a44 in the IDE and checked the cue names against the recorded events in both renderers. The latest IDE run passed 375 tests across 17 files in 20.58 s. The npm build produced game-BYP7N8c5.js and the 563.94 kB deck chunk, with a size warning. The separate command-line build produced the same filenames. The offline server returned all 65 files byte for byte, along with the requested media ranges. The private gallery contains the screenshots, both practice displays and the new Grand Prix and shield clips.
