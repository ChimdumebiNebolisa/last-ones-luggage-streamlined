# Archived formation A/B playtest protocol

This worksheet applies to the two layouts in the [formation prototype comparison](PROTOTYPE_DECISION.md). Its local commands and URLs assume the historical A/B checkout.

**Facilitator copy.** Use at least five new players with varied gaming experience. Test one person at a time on the same keyboard, display, zoom and sound setting. Keep the decision memo and the other players’ results out of view.

## Before each session

From the repository root, run `npm ci` once, then `npm run dev -- --port 5173 --strictPort`. Use [A](http://127.0.0.1:5173/?variant=A) and [B](http://127.0.0.1:5173/?variant=B) on this computer. Alternate A-first and B-first. Open only the assigned version for each round. Practice flights do not save scores.

Start a fresh row for each attempt. Use a participant number and broad experience level only. Keep interruptions and restarts as separate attempts. Mark an event **never** if it did not happen or **unobserved** if you missed it.

## During the ten minutes

| Time | What to do |
|---|---|
| 0–1 min | Show the first start screen. Say “Please play one round, then leave the game ready for the next person.” Give no hints or demonstration. |
| 1–3 min | Watch quietly. Time first action from the ready screen. From Start, time the first steering input, first pair, first trio, result and return to the ready screen. Record the score, tier counts and any hesitation at transitions. |
| 3–4 min | Hide the screen. Ask “What did the other craft do? What made a trio count? What would you do differently on a particular gate next time?” Write down the player’s explanation without correcting it. |
| 4–7 min | Repeat the same prompt, timing and questions with the other version. Record any difference in how they handled the transitions. Both rounds are required. |
| 7–9 min | Make both starts equally accessible. Say “The task is finished. You can leave whenever you like.” Wait up to two minutes without suggesting another round. Record whether they independently start A, start B or leave. |
| 9–10 min | Only after observing their choice, ask “Which version, if either, would you choose again? What made that easier or harder?” Record stated preference separately from behavior. |

**One row per attempt**

| Player / experience | Order / version | First action / steering | Pair / trio | Result / ready again | Score and tier counts | Confusion, interruption or help |
|---|---|---|---|---|---|---|
| | | | | | | |

Add the explanation, intended next move, transition feedback, voluntary replay and stated preference below each player’s rows. Compare first exposures separately from second rounds. Report raw counts, missing events, order, device and sample limits. Look for unaided action within about five seconds, most players explaining cooperation, a reachable pair and a clear chance at a trio.

## Separate final check

Use a clean browser profile and the production build with at least three different, previously unexposed players. Run `npm run build`, then `npm run preview -- --port 4173 --strictPort`. Open the [game](http://127.0.0.1:4173/) and [display](http://127.0.0.1:4173/?display) in the same browser on the same device. Keep the game visible and focused while playing.

Repeat the uncoached timing on the selected game only. Include optional guest or initials entry, saving and **Next player** in the handoff. Keep names out of the notes. Record any voluntary replay separately. Check whether the full cycle stays under 90 seconds. Report median cycle time and `3600 / median seconds` as theoretical capacity.

Ask at least two new observers at booth distance to identify the objective, live craft, meaning of a trio and score change. Separately show the draft video muted to a fresh viewer and ask them to describe the teamwork, event use and start-to-reset sequence. Retest any cue that changes after these checks.
