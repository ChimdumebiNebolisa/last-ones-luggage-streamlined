# Last One’s Luggage! · Streamlined

Four racers, two elimination gates and one seat. **Quick Race** starts Gate Expectations with Carrie On and Excess Baggage. **Standard Race** opens the six-track picker. Choose a track, then press **Race**. The Driver and Vehicle tabs offer four choices each. **Race Again** keeps your setup. **Next Player / Main Menu** clears the setup, inputs and initials and keeps device preferences and committed times.

Every race and retry opens with a 3.6-second boarding screen. The first tip covers steering. Later tips cover power-ups, your driver’s special, elimination gates, rear view and the selected track. The race clock starts at **Go**.

## Build and verify

Use Node 24 and npm. Run from the repository root.

~~~powershell
npm ci
npm test -- --maxWorkers=1 --testTimeout=60000
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
~~~

The build type-checks and writes a self-contained `dist` directory. With the server running and Playwright Chromium installed, run the two browser checks from a second terminal.

~~~powershell
node scripts/booth-race.mjs
node scripts/booth-mobile.mjs
node scripts/booth-race.mjs http://127.0.0.1:4173/ balanced
~~~

The first two checks exercise the static build with off-origin requests blocked. The first uses Legacy Canvas for portability. The third requests Balanced WebGL 2. The tests drive the actual simulation and use a controlled frame clock. Evidence is written under `output/`.

## Booth setup

1. Build while online and keep the entire `dist` directory. Start the HTTP server above.
2. Open [the playing window](http://127.0.0.1:4173/) and the [booth display](http://127.0.0.1:4173/?display) in the same browser profile. Move the display to the other monitor and select the track.
3. Focus the playing window before a race. The display shares committed local winning times, shows the local day and uses no 3D renderer.

Both localhost windows work without Wi-Fi. Keep the same hostname, port and profile to retain results. The hosted URL, localhost, other profiles and other devices have independent boards.

An unattended setup or result returns to the menu after two minutes plus a visible 20-second countdown. Tap or press a key to stay. There is no inactivity timer during the race. A valid record is saved when the race ends.

## Controls

The buggy accelerates automatically.

| Device | Steer | Item | Special | Rear view | Pause |
| --- | --- | --- | --- | --- | --- |
| Keyboard | Left / Right or A / D | Space | Shift | Hold C | P |
| Touch | Hold either side of the road | Item | Special | Hold Rear | Pause button |
| Controller | Left stick or D-pad | South | West | Hold right bumper | Start |

On touch, slide across to switch directions and lift to straighten. Opposite steering touches cancel while both are held. Item, Special, Rear and Pause have their own targets. Esc goes back and M toggles mute.

Touch is the default. In Settings → Mobile Controls, select Tilt, hold the device comfortably and enable it. The browser may prompt for sensor permission. Recalibrate in the same panel and choose Low, Normal or High tilt sensitivity. The browser stores those preferences and the calibrated neutral angle for the current screen orientation. After reload, enable Tilt when you want it. It requires sensor support on a secure connection such as HTTPS or localhost. Touch works after denial, missing readings or rotation. Losing an active tilt sensor pauses the race and leaves it unranked.

## Daily winning times

Only valid first place qualifies. The board uses race rules 13.1 and the fixed Open Race seed 9. A pause, focus loss, graphics interruption or live frame gap above 250 ms invalidates ranking for that attempt. Restart for a ranked time. The game logs measured frame gaps in the browser console.

The local day's top 20 for each track are ordered by exact crossing time, then completion timestamp and run ID. Displayed times have three decimals. A qualifying run commits as GUEST and a top-20 finisher can enter up to three letters or digits. Results show the daily best and space to the next faster time when one exists. IndexedDB persists scores, with a localStorage mirror of the last committed copy. If IndexedDB is unavailable, new scores stay in the playing tab and the display reports when it cannot access shared storage.

## Release and attribution

Auto starts in Balanced WebGL 2 on supported hardware. Graphics settings and the Canvas fallback remain available. [Cloud9 release evidence and submission draft](docs/CLOUD9.md) · [Build methodology](AI_SHOWCASE.md)

The original game code is available under the [MIT License](LICENSE). Bundled libraries, fonts and radio tracks retain their own terms. Keep the [third-party notices and CC0 credits](public/NOTICES.md) with the build. [Source code](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined) · [Production game](https://last-ones-luggage-streamlined.vercel.app/)

On Windows 11 with Intel Iris Xe and Balanced WebGL 2, eight of ten real-time sessions finished, including a 49.607 s win shown on the second display. Two frame gaps triggered unranked pauses. See the [release evidence](docs/CLOUD9.md#release-qualification) for the baseline comparison and remaining hardware checks.
