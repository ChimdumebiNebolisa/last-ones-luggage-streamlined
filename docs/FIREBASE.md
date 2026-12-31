# Racing accounts

Flight 009 uses the dedicated `lol-last-ones-luggage` project. Google sign-in is optional. The default database is in us-east1. Guest races use device storage and can start offline. Firebase Auth uses in-memory persistence. Signing out, reloading or handing off clears the active identity. Pick the same Google account to resume sync. Only the races and championship saves checked in the import preview are copied. A verified run also requires a public racing name and a live attempt from the server.

The production build bundles the server and Firebase Admin into `server/race.cjs` for the function in `api/race.js`. The generated file stays outside the static game. This avoids a CommonJS import of the ESM-only jose package at runtime. The production API uses a production-scoped Vercel OIDC identity and the runtime service account. Do not put a service account key or any player's token in the build. Personal progress and verified results are separate. A merge never creates a ranking. Select **Stop publishing** for future races, or **Delete racing account** to remove synced progress and public entries. Original guest history stays on the device.

Run `npm run test:firebase` for isolated emulator checks. The separate `scripts/race-private.mjs` localhost check requires the project owner's authorized Google Cloud credentials. It scopes test data to the private test namespace and disables public attempts. This exercise cannot validate the production host identity.

## Alpine Relay rehearsal

The archived Relay test panel uses [Firebase's Google provider simulator](https://firebase.google.com/docs/emulator-suite/connect_auth) and loopback services. The following setup applies to that panel.

## Run the checks

Use Node 24.12 or newer, npm, a compatible Java 21 runtime on PATH and Playwright Chromium. The [Firebase CLI release notes](https://firebase.google.com/support/release-notes/cli) explain the Java 25 requirement for CLI 16. This project pins CLI 15.40.0 for Java 21. From the repository root run the following.

```sh
npm ci
npx playwright install chromium
npm test
npm run test:firebase
```

The first emulator launch downloads Firestore to the ignored `output/emulators/` directory. Tests use `demo-youx3-test` only, with Auth on 127.0.0.1:19093, Firestore on 127.0.0.1:18083 and a temporary Vite panel on 127.0.0.1:5175. Leave these ports free. The rules suite clears only this temporary emulator database.

The Firebase SDK loads its public iframe JavaScript from `apis.google.com` even for simulated sign-in. The popup needs that static library. The browser test allows only those external script GETs and blocks optional external styles on the simulated account chooser. Authentication, test account data and Firestore reads and writes stay on loopback. The ordinary game and offline package do not use this popup.

The campaign stores scores on the device. Only the [browser test](../tests/firebase.browser.mjs) mounts the historical formation panel, using synthetic results. Run `npm run test:firebase` to check that panel. Starting `npm run dev:firebase` alone opens the ordinary game.

The SDK requires development mode, `VITE_FIREBASE_EMULATORS=1` and a loopback hostname. The harness selects `demo-youx3-test`. No production parameter or environment variable enables this panel.

## Data and limits

- Each Google test account can publish one best per ranked version under `leaderboards/{course}/entries/{uid}`. The public record contains the chosen callsign (2–8 uppercase letters or digits), score and four gate counts. Readers can inspect the opaque account key. The panel shows no UID, name, email or photo. Changing a callsign requires a higher score or removing the existing entry.
- Separate private bests live at `profiles/{uid}/progress/{course}`. Saving one does not publish it. These documents contain just the score and gate counts. No general profile, replay, history or analytics collection exists. No local best is uploaded automatically.
- The [rules](../firestore.rules) check Google provider, owner, exact fields, integer counts, gate total, score arithmetic and strict improvements. [Transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) leave equal or lower scores unchanged. These are client-reported, unverified results. The service cannot establish who played or whether a trajectory occurred.
- One query fetches at most 20 entries by decreasing score. The built-in single-field index orders tied documents by descending key. Equal scores share competition rank (1, 1, 3). Personal bests show separately, without a rank outside that list. A 15-second cache covers repeat opens. Manual refresh bypasses it. Failed reads mark old results. No continuous score listener runs.
- Retry copies hold only aggregate counts and score, scoped by course and test account in the current tab. A guest copy can survive a canceled popup until sign-in or discard. Storage denial limits recovery to memory. Closing the tab can lose pending copies. A private save leaves public sharing optional. Public acknowledgement or explicit discard clears the retry copy. Sign-out leaves the device board intact.
- Removing an entry affects only its public course record. Deleting the test account first removes all six known public and private documents as a batch, then deletes the Auth identity. If only the second step fails, sign in again and retry. Device scores and data outside those six paths are unaffected.

## Relay remains local to the emulator

Any live Relay work requires separate owner approval, a dedicated project on [Spark without a linked billing account](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), the approved web app configuration, Google provider consent settings, an exact domain review for `youx3.vercel.app`, and review of existing rules, data and indexes. Never reuse another game’s configuration. The local-only gate would need a separate reviewed code change. Actual [Google popup authentication](https://firebase.google.com/docs/auth/web/google-signin), rules deployment and cross-device reads would require their own checks. There is no redirect fallback.

The [Firestore Standard free allowance](https://firebase.google.com/docs/firestore/pricing) covers one qualifying database with 1 GiB storage, 50,000 daily reads, 20,000 daily writes, 20,000 daily deletes and 10 GiB monthly outbound transfer. Real queries can incur minimum and index reads. Signed-in views also read two personal documents. A limit on one query cannot cap total traffic. If quota or connectivity fails, keep playing locally and retry later.
