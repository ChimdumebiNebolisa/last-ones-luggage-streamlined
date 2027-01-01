# Archived formation prototype decision

This decision record covers the continuous and sector-based YOUx3 formation layouts. [Current Cloud9 booth edition](../README.md)

**GO with A provisionally.** Its completed keyboard run returned to the start screen 20.4 seconds sooner, with two transitions instead of eight. Both courses supported full scores, meaningful route choices and recovery. A keeps one course and both recordings in play until the end.

**The strongest case for B** is that its first pair appeared 6.0 seconds sooner and its first trio 12.4 seconds sooner. New sectors also give players a fresh start after mistakes. Switch to B if [uncoached playtests](PLAYTEST.md) show that people understand the teamwork earlier or voluntarily replay it more often, without losing track of the resets or pushing full handoffs beyond 90 seconds.

No human results are available. The planned priorities are comprehension and first payoff (30%), enjoyment and voluntary replay (25%), strategy and recovery (20%), handoff (15%) and spectator readability (10%). Missing judgments remain open. No weighted score was assigned.

## Normal-speed keyboard runs

Playwright drove Enter and the arrow keys in Chromium 161.0.8219.4 at 1280 × 720. The script knew the course and aimed for the left, middle and right eligible pads on successive passes. Each column below describes **one completed attempt**. Times start at Enter and include browser polling. Practice mode skips initials and saving.

| Observation | [A · continuous](evidence/A.json) | [B · three sectors](evidence/B.json) |
|---|---:|---:|
| Active play + scheduled breaks | 36 + 0.8 s | 54 + 3.2 s |
| First solo / pair / trio | 1.90 / 14.30 / 27.16 s | 1.95 / 8.34 / 14.73 s |
| Result / next player ready | 37.03 / 37.42 s | 57.43 / 57.81 s |
| Score / ceiling | 3,600 / 3,600 | 5,400 / 5,400 |
| Trio gates | 6 / 6 | 9 / 9 |
| Frame gap p95 / maximum | 16.8 / 133.3 ms | 16.7 / 150 ms |

An [earlier A attempt](evidence/interrupted-A.json) reached a trio, then entered the interruption screen at 30.878 seconds. The log does not identify the cause. A completed 1 of 2 attempts and B completed 1 of 1. All three reached a pair and a trio. This sample cannot establish reliability. The [A capture](evidence/A-trio.png) shows the score cue after the crossing. The [B capture](evidence/B-trio.png) also catches the gold link across all three craft.

## What the simulation established

The [frozen courses](../src/courses.ts) and scoring rules date to `cf66155`. Both variants open at ticks 105, 239 and 299. A repeats six gates three times. B repeats three gates three times per sector and clears both recordings between sectors. At 60 Hz each gate accepts samples in `[at − 7, at + 8)`. A stable assignment must last six consecutive samples within ±0.36 lane. Each gate retains only its best tier worth 0, 100, 300 or 600 points.

| Policy | Trials per variant | A score, max 3,600 | A trios | B score, max 5,400 | B trios |
|---|---:|---:|---:|---:|---:|
| Fixed lane per pass | 60 | 1,650 (1,200–2,100) | 36/360 | 2,400 (1,700–3,000) | 54/540 |
| Noisy steering | 32 | 2,350 (1,400–3,000) | 87/192 | 3,750 (2,800–4,600) | 139/288 |
| Nearest open pad | 1 | 3,000 | 4/6 | 4,500 | 6/9 |
| Anticipate teammates | 1 | 3,600 | 6/6 | 5,400 | 9/9 |
| Privileged full-sector search | 1 | 3,600 | 6/6 | 5,400 | 9/9 |

Scores show medians and ranges. Trio fractions use all logical gates. Fixed trials cover every ordered choice of three different lanes. Noisy steering adds 5–26 ticks of delay and up to 0.42 lane of aim error, choosing a random free pad 25% of the time. All 32 noisy runs in each variant reached both tiers. Median first pair and trio times were 14.13 and 26.53 seconds in A, 8.13 and 15.65 in B. Fixed lanes produced no trio in 36/60 A and 18/60 B runs. See [all distributions and seeds](comparison.json).

Both online strategies saw the same 145-tick preview and recorded pad occupancy. The nearest policy scored 83.3% of the anticipatory score in both variants. Matching pads to minimize the longest move for any teammate paid off twice in A. In the following examples lanes run from 0 to 4. Each move has just 60 ticks.

- **Gates 2–3.** Staying in lane 2 on pass one leaves a later craft needing 0 → 4. Steering 2 → 4 early leaves 0 → 2 available on pass three.
- **Gates 5–6.** Staying in lane 2 leaves 4 → 0. Moving 2 → 0 early leaves 4 → 2. Planning only at gate six raised A from 3,000 to 3,300.

[Replay traces](witnesses.json) include both choices, the full-course solutions and an opening miss that still allowed every subsequent trio. A simpler strategy also solves both layouts. Take the leftmost eligible pad throughout pass one, the middle pad on pass two and the rightmost on pass three. Experienced players may discover that shortcut quickly.

After preserving one or two noisy passes per sector, a bounded search steered the remaining passes. A reached median trio counts of 4 and 3 respectively (10th percentiles 3 and 2). B reached 7 and 5 (10th percentiles 6 and 4). These are witnessed continuations, with no guarantee of optimality.

## Historical reproduction commands

Commit `2923401` preserves the comparison scripts and captures. Recording preceded an equivalent rewrite of the demo skip loop for TypeScript. The captures document the prototype UI. Later presentation changes need separate checks.

The comparison used the following commands from the prototype checkout, after `npm ci` and `npx playwright install chromium`.

```sh
npm run compare
npx vite build --mode comparison --outDir output/comparison
npm run preview -- --outDir output/comparison --port 4176 --strictPort
```

A second terminal ran `npm run browser -- http://127.0.0.1:4176 A` and repeated it with `B`. Captures went under `output/playwright/`.
