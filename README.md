# Last One’s Luggage!

<sub>Carry-On Edition</sub>

- [**Play the game**](https://last-ones-luggage-streamlined.vercel.app/)
- [**Official Gameplay Trailer**](https://youtu.be/AvOZ16Hl8_U)
- [**Implementation Showcase**](https://youtu.be/6DVlhxzbgXQ)
- [**Devpost submission**](https://devpost.com/software/last-one-s-luggage)

A single-player airport kart mini-game built for quick turns at a Cloud9 event booth. Race three autonomous opponents for the last seat on Flight 009. The last racer through each of two elimination gates gets packed into a suitcase. Use track pickups and your driver’s rechargeable special to reach the plane first. No account is required.

## Race modes

**Quick Race** starts Gate Expectations with Carrie On and Excess Baggage. **Standard Race** opens the six-track picker. Choose a track, then press **Race**. The Driver and Vehicle tabs offer four choices each. **Race Again** keeps your setup. **Next Player / Main Menu** clears the setup, inputs and initials and keeps device preferences and committed times.

Choose Carrie On, Captain Crumbs, Hugh Turn or Skidney, and pair them with Excess Baggage, Frequent Flyer, Ram Van or Cold Feet. The six tracks are Gate Expectations, Carousel 6, Last Connection, Terminal Rush, Frozen Freight and Duty Free-for-All.

Every race and retry opens with a 3.6-second boarding screen. The initial race after loading teaches steering with the active controls. Subsequent races rotate tips about power-ups, your driver’s special, elimination gates, rear view and the selected track. The race clock starts at **Go**.

## Build and verify

Use Node.js 24 with npm and Python 3 for the static server. Run from the repository root. Install Playwright’s Chromium before running the browser checks.

~~~powershell
npm ci
npx playwright install chromium
npm test -- --maxWorkers=1 --testTimeout=60000
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
~~~

The build type-checks and writes a self-contained `dist` directory. With the static server running, run the three browser checks from a second terminal. The Balanced check requires a browser environment that can initialize WebGL 2.

~~~powershell
node scripts/booth-race.mjs
node scripts/booth-mobile.mjs
node scripts/booth-race.mjs http://127.0.0.1:4173/ balanced
~~~

All three checks block off-origin requests. The first runs the race suite in Legacy Canvas, the second exercises emulated mobile controls and layout, and the third runs the race suite in Balanced WebGL 2. These functional checks drive the actual simulation with a controlled frame clock. They measure behavior under scripted input. Evidence is written under `output/`.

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

Auto starts in Balanced WebGL 2 on supported hardware. Graphics settings and the Canvas fallback remain available. [Cloud9 submission and test evidence](docs/CLOUD9.md) · [JetBrains workflow story](AI_SHOWCASE.md)

The original game code is available under the [MIT License](LICENSE). Bundled libraries, fonts and radio tracks retain their own terms. Keep the [third-party notices and CC0 credits](public/NOTICES.md) with the build. [Source code](https://github.com/ChimdumebiNebolisa/last-ones-luggage-streamlined)

On December 31, 2026, a desktop-polish candidate completed eight of ten real-time browser sessions on a Windows 11 PC with Intel Iris Xe. Two sessions triggered protective pauses. The [release evidence](docs/CLOUD9.md#release-qualification) records the baseline, setup and limits.
