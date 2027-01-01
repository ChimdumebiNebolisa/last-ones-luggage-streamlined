# Build and development record

For the submitted booth edition, use the [build and verification commands](../README.md#build-and-verify), [booth handoff](ENTRY.md) and [Cloud9 test evidence](CLOUD9.md#release-qualification). The [JetBrains workflow story](../AI_SHOWCASE.md) covers the booth edition. The separate [full-game release records](RACE_RELEASE.md) and [IntelliJ notes](INTELLIJ_WORKFLOW.md) cover earlier racing work.

## Historical formation prototype

The remaining notes describe the earlier YOUx3 formation game, before the booth edition. The original revision IDs are retained for identification. Its former root deployment now serves the separate full game. The [first booth commit](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/tree/efe0f2d1286e21e56ff40bb1a6d0f5293a08822c) preserves the imported record.

## What makes the game work

A pilot's first choice can leave a gap two flights later. On the continuous course, gates two and three are one second apart. Starting in the center at gate two, a small move may seem safest. Taking the longer rightward route immediately can keep a feasible crossing for the third pilot. [The witnesses](witnesses.json) record steering inputs for both choices. All points come from simultaneous positions inside the same gate window.

The main display uses three silhouettes with redundant markers. The blue chevron invites the live craft. Roman numerals show projected echo occupancy. The line connecting a pair or trio is drawn from the receivers that satisfied the dwell, so an unrelated recording cannot light up the circuit. The display window receives live positions after the fact and has no commands for the scorer.

## Judging evidence

| Criterion | Evidence | Open question |
|---|---|---|
| Technology | [Fixed-step engine](../src/core.ts), [edge tests](../tests/core.test.ts) and [paired trajectories](witnesses.json) | How smoothly does the event machine run both screens? |
| Design | [Trio crossing](evidence/A-trio.png), one control axis and single-action restart | Can first-time players explain the link? |
| Impact | [Timed handoffs](PROTOTYPE_DECISION.md), offline package, same-browser spectator and persistent local scores | Human handoff speed and legibility at booth distance |
| Idea | [Matched alternatives](comparison.json) demonstrate that taking the nearest pad twice can strand a teammate | How quickly will players discover the ordered-pad solution? |
| Presentation | [Recorded run](evidence/capture.json) and [trio capture](evidence/A-trio.png) | Muted video comprehension and independent cold play |

The browser runs and policies are scripted. They establish reachability, reproducibility and measured behavior on one computer. They say nothing about actual voluntary replay or esports improvement. [The test card](PLAYTEST.md) keeps those questions open.

## References and authorship

The course, procedural scenery, jets, sound cues, user interface and game logic were created for this repository. [OVERRIDE at e534d10](https://github.com/ChimdumebiNebolisa/override-game/tree/e534d10b2c4b3495560681e7ecce4388f666d031) informed pure-rule separation, examples driven by the actual resolver, redundant symbols, focus visibility and the playtest protocol. The public landing page was reachable. Its deployed revision was not established. No code or artwork was copied. The [bundled notices](../public/NOTICES.md) retain historical component credits.

Self-cooperation predates this game. [The Last Clockwinder](https://www.playstation.com/en-us/games/the-last-clockwinder/) and [Chronotron](https://armorgames.com/play/1567/chronotron) are related precedents. The design here condenses three paths into one short, live coverage challenge.

The project descriptions for [Signal Sprint](https://devpost.com/software/signal-sprint-hg49n1), [Clutch Ghost](https://devpost.com/software/clutch-ghost), [Last Seen](https://devpost.com/software/last-seen-5xlwsr), [CurveShot](https://devpost.com/software/curveshot), [Cloudform](https://devpost.com/software/cloudform) and [Junie's Arcade](https://devpost.com/software/junie-s-arcade) were read. None was played. The [gallery](https://cloud9.devpost.com/project-gallery) was unpublished at review. These examples give context for quick comprehension and rapid resets. They provide no head-to-head performance data. [Cloud9's previous event](https://cloud9.gg/case-study/jetbrains-hackathon/) motivated the separate display and handoff tests.

## Historical entry planning

The December 28, 2026 planning notes recorded a January 12, 2027 deadline at 1 p.m. Central and the end of judging on February 3 at 5 p.m. Central. The plan called for keeping the submitted build freely accessible through judging. [Event rules](https://cloud9.devpost.com/rules) · [Category 3 guidance](https://cloud9.devpost.com/details/submission-specifics) · [Event overview](https://cloud9.devpost.com/)

At that prototype checkpoint, the source was private, the prototype had no game license, and the Category 3 draft had yet to be submitted. The booth edition now has public source under the [MIT license](../LICENSE) and a [completed submission](CLOUD9.md).

## Tool use and reproducible inspection

OpenAI Codex wrote the formation simulation and browser tests. During that prototype, Air CLI 3.3.0 could not authenticate an eligible JetBrains AI source. IntelliJ IDEA 2026.3.2, build IU-263.9005.84, supplied the command-line inspector. The booth edition later used the Air plugin for the [read-only Codex reviews](../AI_SHOWCASE.md).

At `f84da06` the first [inspection](evidence/idea-before.txt) analyzed all seven TypeScript and both CSS files. It found [three comma expressions](evidence/CommaExpressionJS.xml) in the tower and craft marking loops and [six duplicate selector diagnostics](evidence/JSJQueryEfficiency.xml). The latter heuristic mistook our dollar-sign helper for jQuery. Reading the actual code confirmed that the helper queried the DOM repeatedly. That mattered because the same pattern occurred in the frame loop.

In `3309440` I moved repeated element lookups out of that loop, restricted pass instructions to phase changes, and let Phaser retain the canvas when neither the run nor its tick had changed. I also moved the fill color out of each flagged loop. The [second inspection](evidence/idea-after.txt) no longer produced reports for either diagnostic. It still reported 30 CSS selectors and 17 global symbols as unused, compared with 38 and 17 before. These include elements created by the spectator page and Phaser lifecycle hooks. The inspection only covered src. No removals were justified solely by those warnings.

The recorded PowerShell command ran from the historical formation checkout with the IDE closed. The report directory is local. The inspection output here has the project path redacted.

```powershell
& "$env:LOCALAPPDATA\Programs\IntelliJ IDEA 2026.3.2\bin\inspect.bat" "$PWD" "$PWD\inspections.xml" "$PWD\output\inspection" -d "$PWD\src" -v2
```

The [ten-cycle soak](evidence/soak.json) used a virtual browser clock on the initial release build. Every idle flight scored 500, tie ranks advanced from 1 to 10 and listener count remained 46. The browser's node counter increased from 238 to 247, so this is not a claim of leak-free indefinite operation. The historical `scripts/booth.mjs` harness used the formation deployment and exercised malformed data, canceled and confirmed clearing, double save, denied storage, reload and stale messages in an isolated profile.

## Browser evidence and limits

The [recorded production flight](evidence/capture.json) used the formation application at `3309440` in Chromium, when it was served at `youx3.vercel.app`. Scripted arrow keys deliberately missed gate four on the first pass. Five trios and one pair produced 3,300 points. A blank save appeared as GUEST on the second screen, persisted on reload and survived Next player. The recording used real time and a fresh browser profile. The offline check launched an extracted copy with off-origin browser requests blocked. No machine-wide networking settings were changed.

On this Windows laptop, initial headless 1080p results at `6b35df8` included 50 ms p95 browser frame times. In separate local attempts an interruption occurred at 30.878 seconds and a later measured gap was 1,879 ms. Hidden pages and frame gaps over 250 ms end an attempt rather than awarding points through a stall. These measurements are workload-dependent. Retest on actual event hardware before making booth reliability claims.
