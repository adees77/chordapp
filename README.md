# chordapp

Mobile app (iOS + Android, Expo) that turns any song into playable guitar chords.

- `CLAUDE.md`: current status, next steps and working rules (start here)
- `PLAN.md`: product and development plan
- `docs/CHORD_ENGINE.md`: how chords are extracted from audio (pipeline, licences, quality metrics)
- `docs/MUSIC_THEORY.md`: theory rules the app implements (spelling, transposition, capo, difficulty levels)
- `app/`: Expo mobile app (SDK 58, expo-router)
  - `app/src/music/`: music theory engine, fully unit-tested
  - `app/src/app/`: screens (routes)

## Run on your iPhone (Expo Go)

Works from any computer, including a cloud environment:

```bash
cd app
npm install
npx expo start --tunnel
```

Install **Expo Go** from the App Store and scan the QR code with the iPhone camera.

## Checks

```bash
cd app
npm test
npm run typecheck
```

### Web preview tip
Some embedded browsers cannot play the YouTube player. Open a song with `?clock=1`
(for example `http://localhost:8090/song/wonderwall?clock=1`) to drive the chart with a
simulated clock instead (dev builds only).
