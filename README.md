# Last One’s Luggage! — Streamlined

The player-facing title is **Last One’s Luggage!**. Choose Play, pick a driver, buggy and track, then race three local rivals. Each of the first two gates packs the last racer through. First onto the plane wins. Race Again keeps the setup. Main Menu resets the setup, race and initials for the next player.

The starting point was original commit c02006be4d92cd0979e54e4ac202f70183f922cf and tree 58822a7b2d1764a934cdb8b8db8998d1e1795e4e. The game uses the existing 3D scene, handling, AI, timing and six tracks. The standalone build has one static entry with local records. The original repository, production deployment and Firebase are managed separately. [Pinned source](https://github.com/ChimdumebiNebolisa/last-ones-luggage/tree/c02006be4d92cd0979e54e4ac202f70183f922cf)

## Build and verify

Use Node 24 and npm. Run these commands from the repository root.

~~~powershell
npm ci
npm test -- --maxWorkers=2
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
~~~

The build type-checks the project and writes the complete static game to dist. With the HTTP server running and Playwright Chromium installed, run the browser check in a second terminal.

~~~powershell
node scripts/booth-race.mjs
~~~

The browser check drives the real game with deterministic keyboard and touch inputs, blocks off-origin requests and writes evidence under output/booth. The smoke script defaults to the Canvas fallback for portability. To verify the 3D renderer, run the same check with its graphics argument set to balanced. For a comparison against a separately served pinned snapshot, pass its URL after the game URL and graphics preset.

~~~powershell
node scripts/booth-race.mjs http://127.0.0.1:4173/ balanced
~~~

The shipped Auto graphics setting starts in Balanced 3D on supported hardware. The original Canvas fallback remains available when WebGL 2 is unavailable.

## Booth setup

1. Build while online. Keep the entire dist directory together on the booth computer.
2. Run the Python HTTP server above from the project directory. Open <http://127.0.0.1:4173/> in the playing window.
3. Open **Booth Display** from the main menu, or open <http://127.0.0.1:4173/?display> in a separate window in the same browser profile. Move it to the other monitor, select the track to show, and focus the playing window before starting. Leave it focused during the race.

Both localhost windows work with Wi-Fi disconnected. Use the same hostname and port each time. The hosted site and localhost keep independent scores. The monitor reads this browser profile’s local scores, so another device or profile has its own board.

## Controls

| Device | Steer | Item | Special | Rear view | Pause |
| --- | --- | --- | --- | --- | --- |
| Keyboard | Left / Right or A / D | Space | Shift | Hold C | P |
| Touch | Hold either side of the road | Item | Special | Hold Rear | Pause button |
| Controller | Left stick or D-pad | South | West | Hold right bumper | Start |

Esc goes back and M toggles mute. The race accelerates automatically. The HUD shows which item is held and when the special is ready.

Pickup rows have four cases. Each case respawns 1.5 seconds after collection. When racers reach the same case in one simulation tick, the first crossing gets it. Skidney’s Sleet Feet freezes a rival for half a second. The updated pickup rules and effects come from the fuller game. [Upstream revision](https://github.com/ChimdumebiNebolisa/last-ones-luggage/tree/00d8a78184570e6a2a86cc887ca9e9b7fea27532)

## Daily winning times

Only a valid first-place result qualifies. A focus loss, pause, graphics interruption or live frame gap above 250 ms makes the current attempt unranked. Restart for a fresh attempt. All six tracks use the existing competitive Open Race seed 9. The selected driver and buggy affect race time.

The current board uses race rules 12.0. Times earned under earlier rules are kept in their original local storage.

The game saves a qualifying win immediately as GUEST. A winner in the top 20 can add up to three letters or digits on the result screen. The leaderboard ranks each track separately for the booth device’s local calendar day. It uses exact crossing time, then completion timestamp and run ID for ties. Displayed times have three decimals. IndexedDB keeps the board across reloads and main-menu resets. A localStorage mirror provides the last committed copy. If IndexedDB is unavailable, new scores are held in the playing tab for that session and the display shows when shared storage is unavailable. Clearing the browser’s site data removes saved times.

## Release and attribution

The private repository’s main branch is connected to Vercel project **last-ones-luggage-streamlined** (prj_GHdP2ss8kIglanruShKKHsh7jH8O, Hobby team team_Hbamk0DrxWvUVBm3MGmRW9T0). Its production build uses Node 24, Vite and dist. [Private GitHub repository](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined) · [Production game](https://last-ones-luggage-streamlined.vercel.app/)

Keep [third-party notices](public/NOTICES.md) and the accompanying licenses with the game. The radio’s 21 CC0 recordings are included locally. The original project had no root open-source license. Publishing the source requires owner approval and an appropriate license. Historic evidence from the original game is retained for reference. It does not establish JetBrains usage for this project or contest eligibility. [Event brief](https://cloud9.devpost.com/details/submission-specifics) · [Official rules](https://cloud9.devpost.com/rules)

## Verification

- On the initial standalone release, Node 24 and npm built the static dist and all 213 tests passed across 17 suites. The Firebase emulator, retired cloud and Relay entry suites were omitted. The pickup update replaces the relevant race simulation, renderer, course, item and driver code with the fuller game’s rules 12.0 implementation.
- Under rules 12.0, all 217 tests passed with one worker and a 12-second per-test limit. Simulation checks covered all 96 setups and produced valid wins on each track. Chromium verified the offline loop with off-origin requests blocked, including 49.460 s and 49.319 s wins, a 16.955 s survival result, an interrupted attempt, cleanup between players, keyboard and emulated touch, initials, persistence, live monitor updates and local-day rollover. The full static build is about 62 MB with all radio tracks.
- Chromium started Balanced WebGL 2 on Intel Iris Xe through Direct3D 11. The portable smoke test also exercised the existing Canvas fallback. A physical controller was unavailable for verification.
- IntelliJ IDEA 2026.3.2 ran its command-line inspections against this project’s race source. An inspection flagged a redundant Boolean conversion in the rear-view input check, which was simplified. The inspection report is saved with the local booth evidence. This records actual JetBrains usage without making a contest eligibility determination. [IntelliJ inspection workflow](https://www.jetbrains.com/help/idea/command-line-code-inspector.html)
