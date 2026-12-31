# Last One’s Luggage! · Build methodology

This standalone entry keeps one 3D elimination race. Four racers start, the last racer through each gate is packed, and the first to reach the plane wins. Quick Race starts a fixed loadout. Standard Race opens the six-track picker and offers four drivers and four vehicles. A separate browser window shows the local daily winning times. The booth can run from a fixed localhost address with its network disconnected.

The final polish added first-use race cues and device-specific controls without changing the simulation. We tested the normal race through browser inputs and checked winner records against exact crossing times. Controlled playback checks cover win/loss, input, resets and persistence. Separate runs use real browser frame intervals to check launch and race pacing during regular play.

## JetBrains work

IntelliJ IDEA 2026.3.2 inspected the standalone race source. Its `PointlessBooleanExpressionJS` inspection flagged a redundant conversion on the held rear-view input. The one-line correction landed in the standalone rear-view commit. The browser checks cover holding and releasing Rear. [Standalone rear-view commit](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined/commit/a24e8560bd18c942554fc643e7b5402c0d6bdb0a)

For the final pass, IntelliJ ran the checked-in `inspections.xml` profile against a snapshot of the standalone race code. The XML reports are in the local release evidence. Existing rendering and simulation cleanup suggestions were left outside the polish scope.

Codex assisted with implementation, Playwright checks and the release. The [submission draft and demo outline](docs/CLOUD9.md) give the evidence and production demo to show. No JetBrains AI tooling is claimed.
