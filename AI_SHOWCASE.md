# Last One’s Luggage! · Development notes

Codex worked on the TypeScript race simulation, Three.js scenes, controller paths and browser checks. The [release record](docs/RACE_RELEASE.md) separates deterministic races from timed browser runs. The [IntelliJ workflow](docs/INTELLIJ_WORKFLOW.md) records a failing lesson test, the event timeline in the debugger and a separate recovery check. Codex operated the editor and debugger, edited source outside the IDE and ran Playwright. No independent human playtest or JetBrains AI product use is claimed.

## The late mirror check

The brief asked for a shield raised before looking back to earn no lesson credit. Codex wrote a counterexample in IntelliJ IDEA. It fired the shield at tick 4 and waited until tick 128 to use Rear. The old test of a block count plus a mirror flag accepted it. In the debugger, the first shot had already struck the shield at tick 106. That put the glance 22 ticks after impact.

The fix was to keep the shot identity and check the order of the actions. The coach now waits while the bag is still in flight, reads Rear, waits for a fresh Item press and checks for a block of that same shot. When the new bend changed the projectile’s path, the exercise moved to a part of the road where a block can happen. The negative case still requires an actual block.

Run `npx vitest run tests/flight.test.ts` for the failure condition, wait states and recovery comparison. See [the event timeline](docs/INTELLIJ_WORKFLOW.md) and [the coach](src/race/school.ts). The original captures, including the failed run and the successful lesson recording, are private. The release commit and a public story URL are unavailable while qualification is incomplete.

## Earlier formation game · Giving a player a reason to fly again

The account below and its screenshots describe historical work on the formation game. Verify the original tools and dates before using it in a competition entry.

[Play the current race](https://youx3.vercel.app/) · [See the development screenshots](https://youx3.vercel.app/proof.html)

The first version told a pilot how many gates they covered. After steering through six gates three times, could they remember which gate cost them a trio? I wanted the score screen to give them one decision to try on their next flight.

## A repeatable example

I ran the same no-steering flight twice. The [old build](public/proof/before.png) showed 500 points from five solos and one miss. The [new result](public/proof/result.png) identifies gate one. A second craft on a separate pad there would turn 100 points into 300. On [Play again](public/proof/approach.png), the guide marks that gate on each approach. It leaves the choice of pad to the pilot. Next player clears the reminder.

## What I used

I used OpenAI Codex to implement the TypeScript simulation, generate steering traces and automate browser checks. Codex also operated IntelliJ IDEA 2026.3.2 on this project. In the IDE I used the TypeScript editor, code analysis, npm run configurations and the JavaScript debugger. The Air CLI login failed, so this workflow used Codex separately from Air.

- **Inspection.** The [first inspection](docs/BUILD.md#tool-use-and-reproducible-inspection) flagged repeated lookups. I checked the source because the inspection mistook a small DOM helper for jQuery. It still pointed to work worth moving out of the rendering loop. Commit `3309440` caches the controls and skips redundant drawing.
- **Implementation.** In [the editor](docs/evidence/idea-goal.jpg) I used the same tier values as the scoring engine. A pair is the first upgrade to try because a trio adds 300. A solo can improve by 200 and a missed gate by 100. Ties go to the earlier gate. This reads completed tiers without changing paths, scores or leaderboard rules.
- **Debugging.** IntelliJ [flagged TS18048](docs/evidence/idea-before.jpg) while I wired the reminder into the display. The compiler also rejected that intermediate edit. A replay goal can be absent. [The corrected code](docs/evidence/idea-after.jpg) checks the current gate before turning it into a one-based label.
- **Verification.** In the [debugger](docs/evidence/idea-breakpoint.jpg) I stopped at the return in `Run.replayGoal`. In the recovery test, gate zero was a pair. The recorded tiers were `[2,3,3,3,3,3]`, score 3,300, with two 720-sample recordings. The debugger showed the subtraction operands 600 and 300. This test missed gate one. The separate demo flight missed gate four.

The deliberate debugger pause exceeded Vitest’s five-second timeout. I removed the breakpoint and reran under the debugger without changing the timeout. All 15 tests passed, as they did in the [normal IntelliJ run](public/proof/tests.jpg). These include the [recovery and perfect-flight assertions](docs/evidence/idea-recovery.jpg), [handoff tests for the simulation](docs/evidence/idea-tests.jpg) and board checks. Browser automation separately verifies the prompt clears on exit and handoff. Player interest in another flight still needs human testing.

## Reproduce

The original game is tagged `v0.1.0`. Commit `fd31c43` adds the reminder, the engine assertions and the browser regression. In IntelliJ, open the repository, install dependencies with `npm ci`, then use the gutter beside `test` in `package.json` to run or debug Vitest. For a paused inspection, set a breakpoint at [the tier upgrade](src/core.ts#L122), then rerun without pauses for the timed suite. Use the gutter beside `build` for TypeScript and Vite.

On the historical checkout, run `node scripts/retry.mjs http://127.0.0.1:4174/` against that build with Playwright Chromium installed. It drives the keyboard and buttons with a virtual browser clock. [Normal-speed checks and offline setup](README.md) are separate.
