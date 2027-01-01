# Booth handoff

[Play the booth edition](https://last-ones-luggage-streamlined.vercel.app/) · [Spectator leaderboard](https://last-ones-luggage-streamlined.vercel.app/?display) · [Cloud9 submission and videos](CLOUD9.md)

Start with **Quick Race** for the default track and setup, or use **Standard Race** to choose a track, driver and buggy. **Race Again** keeps the same setup. Use **Next Player / Main Menu** to hand off to the next player. Keep the game and spectator window on the same origin and in the same browser profile. The spectator shows the local day’s committed winning times.

For an offline booth, use the [localhost setup](../README.md#booth-setup). The [independent playtest plan](CLOUD9.md#independent-playtest-plan) covers this edition.

## Historical full-game handoff plan

The following demo, workflow and participant worksheet were drafted for the separate full-game edition that used `youx3.vercel.app`. See its [archived release record](RACE_RELEASE.md).

Four drivers race across Mount Mayday International for the last seat on Barely Air Flight 009. In Standard Race, the last driver through each elimination gate becomes a suitcase. Every driver has their own rechargeable Special. Collect cases on the course to use power-ups such as Personal Space, which pushes rivals away from you.

### Full-game demo plan (2:35)

Use a real run for each shot. Keep the live positions and gate distances visible. Record a new attempt if the intended event doesn't happen.

| Time | Show |
| --- | --- |
| 0–18 s | Start with a rival folding into luggage at the gate. Show the driver’s Special activate, then show the pass or escape it sets up. |
| 18–40 s | Show a near miss. Read the rival and margin from the claim tag. Hit Race again. |
| 40–90 s | Rematch on Gate Expectations. Let the lamps, optional rear view and last dash to the plane tell the story. |
| 90–120 s | Switch driver and buggy in Garage. On Carousel 6, show the inside line beside the moving belt. |
| 120–145 s | Cut to the departures board as a rival gets packed. Hand off with Next player and show the fresh grid. |
| 145–155 s | End on the race URL. Leave time for the next player to press Race. |

### Proposed full-game workflow story

Show the failing mirror check first. Freeze the debugger on ticks 106 and 128. Cut to the corrected prompt, then show the successful shield. End on the lap-two comparison in the [development notes](INTELLIJ_WORKFLOW.md). Keep the bonus story separate from the main 155-second game demo. Review usernames and local paths before sharing any recording.

### Proposed first-time player worksheet

Ask each person to try the game and leave it ready for the next person. Give no instructions about the controls. Observe through the first result before prompting. Ask who was hit, who got cut and what the bag does. Leave a cell blank if the situation didn't happen. Record no names.

| Player | Found own kart | First steer (s) | Explained hit | Understood cut | Understood bag | Retried unprompted |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |
| 7 | | | | | | |
| 8 | | | | | | |
| 9 | | | | | | |
| 10 | | | | | | |

Internal targets are eight of ten understanding both cut and bag and six of ten choosing to retry. No human observations have been recorded for this build.

### Pre-entry review checklist

The historical checklist called for reviewing eligibility, registration, category, deadlines, media, licensing, visibility, attribution and the IDE work available to demonstrate. Its [IDE evidence](INTELLIJ_WORKFLOW.md) concerns the full game. [Event brief](https://cloud9.devpost.com/details/submission-specifics) · [Rules](https://cloud9.devpost.com/rules)
