# Archived formation flight records and circuit validation

This record covers the formation prototype’s circuit upgrade and its historical engine tests. The [current booth edition](../README.md) uses a separate racing simulation.

## What stayed the same

At `df7e990d167661d58586cd2e98d6ebfe1bb19a62`, the original 15 tests passed. Before changing the simulation, we replayed the archived search, recovery and greedy inputs and a neutral input on both A and B. [The eight records](evidence/v3-classic.json.gz) are compressed UTF-8 JSON. The [manifest](evidence/v3-classic.json) hashes the uncompressed values with SHA-256. The historical [comparison](comparison.json) and [input archive](witnesses.json) remain separate.

The [serializer](../scripts/baseline.ts) uses compact JSON in field insertion order, without a trailing newline or rounded coordinates. Each run includes the gates and constants, one normalized input per elapsed tick, every post-move path, transitions, events, final tiers, score and retry goal. Each frame row contains the next active tick, remaining rest, position, velocity, score and approaching gate. Each event includes elapsed tick before stepping, sector, pass, sample tick and the original event including formation. The archive omits draw calls, DOM state and wall time.

The [preservation test](../tests/preservation.test.ts) reproduced every byte at one and two simulation steps per render, alternating zero and one, and repeating 0, 1, 4, 2, 1, 3. These are step groupings, not measured display rates. The eight-record digest is `9836673c919ed7f2b85c05b05d4d2fe114beb122da9b184d9e87a147a3107f2b`.

| Layout | Elapsed ticks | Search | Opening miss | Greedy | Neutral |
|---|---:|---:|---:|---:|---:|
| A, preserved as Echo | 2,208 | 3,600 | 3,300 | 3,000 | 500 |
| B, development only | 3,432 | 5,400 | 5,100 | 4,500 | 700 |

## Routes and medals

The [registry](../src/courses.ts) defines each course version. Each flight starts in lane 2 of lanes 0–4. The game samples motion at 60 Hz and inserts two 24-tick breaks on each public course. Active flight time excludes results and any time paused in unranked practice.

| Course ID | Gates | Ticks per pass | Seconds with breaks | Bronze | Silver | Gold or maximum |
|---|---:|---:|---:|---:|---:|---:|
| academy-v1 | 3 | 360 | 18.8 | — | — | 1,800 unranked |
| A-v1 | 6 | 720 | 36.8 | 1,800 | 3,000 | 3,600 |
| interlock-v1 | 7 | 720 | 36.8 | 2,100 | 3,300 | 4,200 |
| convergence-v1 | 8 | 720 | 36.8 | 2,400 | 3,600 | 4,800 |

Bronze targets the score of a pair at every gate. Silver adds the value of four trio upgrades to that target. Gold requires every trio. All thresholds have actual engine witnesses on the [practice ladder](../src/benchmarks.ts). Medals compare scores only. Different mixes of tiers can earn the same total.

On Convergence, gates three and six assign marked pads to flights. A wrong identity contributes no points on that pad. A recording physically overlapping the live pilot still prevents a team upgrade. On all circuits the dwell indicator counts the current live pilot’s uninterrupted eligible contact up to six ticks. Team credit separately requires the same live and recorded craft on the same distinct receivers throughout those six ticks. A full live indicator alone cannot guarantee a pair.

## Reproduce the engine evidence

The historical formation checkout used Node 24 and locked dependencies for these commands. The first command compares committed data to fresh computation. The second rewrites only the new simulated ladder and route archive when regenerating them intentionally.

```sh
npm test -- tests/core.test.ts tests/preservation.test.ts tests/circuits.test.ts
node scripts/benchmarks.ts
```

[The generator](../scripts/study.ts) holds a digital direction until within 0.07 lanes of the target. The online pilots see the same 145-tick gate preview and forecast of occupied pads at gate center. Nearest picks the nearest unclaimed pad, following a flight marker at the current gate when required. Rank chooses left, middle and right on successive passes. Marked rank follows that order on free gates and honors only the current anchor. Lookahead also prepares the pad order of the next visible anchor. The full-course witness uses hand-planned routes. It establishes feasibility without proving that people will discover or enjoy a route.

| Policy | Echo | Interlock | Convergence |
|---|---:|---:|---:|
| Fixed lanes 1, 2 and 3 | 2,100 | 2,100 | 3,300 |
| Noisy pilot, median of 64 | 2,400 | 2,800 | 3,000 |
| Nearest | 3,000 | 3,600 | 3,900 |
| Rank | 3,600 | 4,200 | 3,600 |
| Marked rank | 3,600 | 4,200 | 4,200 |
| Lookahead | 3,600 | 4,200 | 4,800 |
| Full-course witness | 3,600 | 4,200 | 4,800 |
| Opening miss, then all later trios | 3,300 | 3,900 | 4,500 |

The noisy pilots use seeds 1–64, a 30% chance of choosing a random open target on a free gate, up to 0.42 lanes of aim error and a delay of 4–25 ticks per gate. The observed score ranges were 1,500–3,000, 1,600–3,600 and 2,100–3,700 respectively. These runs model input errors only. Each offline board keeps 14 distinct scores, retaining measured low, high and medal targets before filling the widest gaps. Duplicate scores use the first policy and seed in generation order. These fixtures never enter a player board.

### Where a short crossing matters

For gates 60 ticks apart, the earliest end of the first six-tick hold is two ticks before center. The latest start of the next hold is two ticks after its center. Even 64 ticks at peak speed cover only 2.24 lanes. Receivers three lanes apart require at least 2.28 lanes of movement between their nearest edges.

* On Interlock, the nearest pilot stays in the middle at gates two and three. The third flight then faces lane 0 to lane 4. The same issue appears in reverse at gates five and six. Order the three crossings as 0→2, 1→3 and 2→4 and all fit. Rank still solves Interlock. Its added challenge is the immediate reversal at gate four.
* On Convergence, choosing the nearest pads at gate two leaves flight III on lane 0 when it must reach lane 3. Choosing lane 1 prepares the crossing. Gate six requires flight III on lane 0. Nearest takes lane 4 at gate five, while lookahead takes lane 2. Preparing both permutations recovers two trios compared with waiting for the marked gates.

The [route archive](evidence/v3-routes.json) lists zero-based lanes by pass and gate. Each action is an elapsed tick before stepping and a new held direction, initially neutral. Each trace hashes the gates, pass length, actions, three paths, event ledger, tiers and score. [Circuit tests](../tests/circuits.test.ts) replay these actions, check six actual samples per successful assignment and exercise identity mismatches, opening misses, resets and simulated scores. Human comprehension and replay interest require separate observation.
