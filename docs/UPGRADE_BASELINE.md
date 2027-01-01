# Archived formation upgrade baseline

This record covers the YOUx3 formation upgrade before the booth racer. The historical starting point was the formation repository’s private main at df7e990, tag v0.2.0 and production deployment dpl_F5iXJSTinb6JMaPTv827XmfQxSDd. The two served JavaScript files matched local dist by SHA-256. Vercel retained this build while we worked on upgrade/v3. The original test suite passed 15/15. See [the trace comparison](CIRCUITS.md) for the exact canonical representation and [the original study](PROTOTYPE_DECISION.md) for historical evidence.

| Before | Release check |
|---|---|
| Echo, 2,208 ticks with two 24-tick breaks | Compare the exact serialized paths, inputs, ledger, timers and result at four render schedules |
| Opening miss, greedy, perfect and idle runs on A and developer-only B | Reproduce the eight traces without editing the historical evidence |
| One device board and one read-only display | Preserve the A-v1 key, IDs, first-save ties, limit, corrupt/blocked storage fallback, session and sequence checks |
| Desktop steering and an instruction to rotate and use a keyboard | Verify held touch, opposing inputs, cancel, focus loss, orientation, keyboard steering and practice pause |
| A hidden page or gap over 250 ms invalidates scoring | Preserve that threshold. Show the specific reason and only let practice resume |
| No network needed during flights | Test the extracted ZIP with off-origin requests blocked. Keep the Firebase experiment local |
| No evidence of player adoption | Keep simulated benchmarks labeled, track attempts and human feedback separately |

## Browser baseline

On Windows 11 Home, i7-1355U and Intel Iris Xe at 60 Hz, Playwright Chromium 161.0.8219.4 ran a foreground 1920×1080 viewport at DPR 1 without CPU throttling. The previous build was copied before editing and served on loopback. The run with screenshots and a late-joining spectator reached 3,300 in 37,637 ms, saved and reloaded. Its p95 frame interval was 16.8 ms. Its observer reported a 766.7 ms outlier. Screenshots, process stalls and observer timing can differ from the simulation's own clock.

The independent no-capture script used a fixed neutral-input trace for both builds. The first baseline attempt stopped on a 941 ms gap. A second returned no frame sample, exposing an empty-array bug in the measurement script. Another stopped on a 312 ms gap. After adding empty-sample reporting the completed pair scored 500 each.

| Local baseline | Ready ms | p50 / p95 / p99 ms | Maximum ms | Observer gaps >250 ms | End heap bytes |
|---|---:|---|---:|---:|---:|
| Fresh context | 1,426 | 16.7 / 16.8 / 17.2 | 416.7 | 1 | 11,454,787 |
| Same context, reloaded | 1,033 | 16.7 / 16.8 / 17.1 | 116.7 | 0 | 10,168,364 |

The heap sample is browser-reported JS memory, not a peak. The local server requests revalidation on reload. These measurements describe this machine under variable background load. Never count interrupted attempts as completed sessions. Production and offline results are in the versioned verification bundle.
