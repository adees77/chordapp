# CLAUDE.md

Read this first in every new session. It says what the project is, where it stands and how we work.
**`PLAN.md` is the source of truth** for goals, decisions and stages (in Russian, with checkboxes).
Keep "Status" and "Next" here current (rule at the bottom).

## The project

Mobile app (iOS + Android, React Native **Expo**): get synced guitar/ukulele chords for any song
(YouTube, a file on the phone, the microphone). **Goal: everything Chord ai does, better looking and
more accurate.** Global market, English UI. No piano. Freemium: 3 new songs per week free, Medium and
Hard levels and more are paid.

Direction since 2026-12-05 (owner's decision, see PLAN.md §1): **the phone does the work.** The phone
gets the audio (YouTube via an in-app YouTube browser or a link, files, microphone) and runs the
models itself, offline when it can. The server is a shared cache of finished analyses, limits and
subscriptions, plus a fallback worker. Reason: YouTube blocks server IPs ("confirm you're not a bot",
seen on Fly.io); a phone is an ordinary viewer. Chord ai works this way (owner checked: file songs
work in airplane mode; it has an in-app YouTube browser).

## Who and how we work

- The owner talks in **Russian**; answer in Russian. Code, comments, commits in English.
- Claude writes all the code. The owner decides, tests on the iPhone and handles accounts.
- The owner enters credentials and makes payments (Apple, Google, Expo, Fly, Supabase, GPU rental).
  Never paste or print secrets; secrets live in gitignored `.env` files and host secrets only.
- Estimates: give them in Claude working sessions, not human weeks. Say where real time goes
  (testing on the phone, YouTube's defences, model speed on the phone).
- The owner's MacBook goes away soon: everything must live in GitHub (`adees77/chordapp`), EAS and
  hosted services. Nothing may depend on this Mac. Native builds: **EAS Build** (cloud), no Xcode.
  The owner has an Apple Developer account.
- Testing: the owner uses the **EAS development build** installed on the iPhone (Expo project
  `@adis_shirinbek/chordapp`, bundle id `com.chordapp.app`, build profile `development`). JS changes arrive
  with `cd app && npx expo start --dev-client --tunnel` and a reload; a new build (`npx eas-cli build -p ios
  --profile development`, owner enters Apple login + 2FA code in the terminal) is needed only for new native
  modules. Claude checks everything non-native in the web preview first and hands the phone only what the
  browser cannot show (native YouTube player, sound, gestures, models, microphone).
- Never commit audio files, `.env`, `.venv*`, `ios/`, `android/`, model checkpoints over a few MB
  (ship models through a release step, not git).

## Rules

- **Licences.** Only commercial-friendly code **and** weights (MIT, BSD, ISC, Apache, CC BY/CC0 data).
  Check both before adding any model, library or dataset; record it in `docs/CHORD_ENGINE.md` §2.
  Rejected: BTC and madmom weights (non-commercial), Essentia (AGPL/NC).
- **Open source.** Ideas and architectures from papers: yes, written as our own code. Non-commercial
  weights, training on their outputs, "rewriting" someone's code line by line, decompiling other apps
  (Chord ai etc.): no. Observing other apps from outside (airplane mode, data use, timing) is fine.
- **YouTube.** Listening is always through the official embedded player (never covered, hidden or
  played in the background). Audio fetched for analysis is used once and deleted, never played or kept.
- **Quality gate.** A change to the chord engine or a new model ships only if it is at least as good on
  the evaluation set (`docs/CHORD_ENGINE.md` §5, §9, §10); a new model only if it beats CREMA.
- **Parity.** On-device code ported from `server/engine` must match the Python output (golden tests).
  Python stays the reference implementation and the training/evaluation home.

## Repo layout

- `PLAN.md`: product plan and stages (Russian). `docs/CHORD_ENGINE.md`: engine, licences, quality
  numbers, on-device plan. `docs/BACKEND.md`: Supabase, worker, Fly.io. `docs/MUSIC_THEORY.md`: theory rules.
- `app/`: Expo app (SDK 58, RN 0.88, React 19, TypeScript strict, expo-router)
  - `src/app/`: routes. `(tabs)/` = Browse, Listen, Saved, Chords, Tuner; `song/[id].tsx` = song screen
  - `src/music/`: theory engine (notes, keys, chords, transpose, simplify Easy/Medium/Hard, capo, roman
    numerals, guitar voicings, ukulele shape search, finger numbers). Fully unit-tested.
  - `src/song/`: `useChart`, `usePlayback` (play/pause, speed, seek, clock synced to the player),
    `clock.ts`, `chordSheet.ts`
  - `src/components/`: `ChordDiagram`, `InstrumentSwitch`, `SongRow`, `player/` (YouTube native + web),
    `song/` (Track, Toolbar, ChordStrip/ChordCards, PositionsSheet, MoreSheet, PlayerPanel, BeatGrid,
    RemoteStatus + AnalyzingGuitar)
  - `src/api/`: Supabase client (anonymous session), link parsing (`youtube.ts`), `useRemoteSong`,
    `analysisProgress.ts`
  - `src/library/`, `src/storage/`: Saved/Recent and prefs on the device (AsyncStorage)
  - `src/demo/songs/*.json`: 6 bundled songs analysed by the engine
  - `src/theme.ts`: design tokens (dark, amber accent `#FFB547`, font **Manrope**)
- `supabase/`: config + `migrations/` (schema, RLS, `request_analysis` and worker RPCs)
- `server/`: Python chord engine (`python -m engine <file> --json`) and `worker/` (`python -m worker`,
  Dockerfile, `fly.toml`)
  - CREMA (ISC) is the chord model, run in `.venv-crema` (Python 3.10, TF); our native
    HPSS+chroma+HMM recogniser is the fallback. Beats: Beat This! (MIT).
  - `engine/crema_decode.py` decodes CREMA's frame probabilities per beat (bar repetition, change cost,
    bar-pattern prior). Output: key, bpm, timeSignature, beats, downbeats, chords, loop, `wave`.

## Commands

```bash
cd app && npx expo start --dev-client --tunnel   # dev build on the phone
cd app && npx expo start --web    # web preview (port 8090 in .claude/launch.json)
cd app && npm test && npm run typecheck && npx expo lint
cd server && .venv/bin/python -m pytest -q tests
cd server && set -a && . ./.env && set +a && .venv/bin/python -m worker   # worker on this Mac (live project)
cd server && fly deploy --remote-only --ha=false                          # worker image to Fly.io
# stop a local worker: pkill -f "m worker" (macOS names the process "Python")
colima start && supabase start    # local backend (repo root); see docs/BACKEND.md
```

Web preview: add `?clock=1` to a song URL to fake playback when the browser cannot play YouTube.
Each anonymous browser session has the live limit of 3 new songs a week; clearing the `sb-*` keys in
localStorage starts a new anonymous user.

## Decisions already made (don't reopen without the owner)

All listed in PLAN.md §1. In short:
- On-device analysis is the target; the phone fetches YouTube audio for analysis only; the server is
  cache + limits + subscription + fallback worker. Store-review risk (Apple 5.2.3) accepted, with a
  server-side switch to move YouTube analysis back to the server if needed.
- Models: CREMA (chords) + Beat This! (beats) now; our own model later, trained on licence-clean data
  (synthetic MIDI renders, CC BY/CC0 music labelled by CREMA, user corrections).
- Backend: Supabase project `chordapp` (ref `mlfqjynpyzfxcilfpvoa`, us-west-2). Anonymous sign-in for
  everyone. Limit 3 new songs per ISO week (UTC) in `settings.free_weekly_limit`, reopening free,
  failed analyses refunded, one shared analysis per video. `request_analysis` is a Postgres function.
- Worker host: Fly.io app `chordapp-worker` (shared-cpu-1x, 1 GB + swap). No residential proxies:
  once the phone fetches audio, the server never talks to YouTube.
- Builds: EAS. Design: dark theme, amber accent, Manrope; song screen = track on top, chord cards,
  player at the bottom (canvas "Chord app: design concepts", v2 row:
  https://claude.ai/artifact/CtBF3J2mkZVJRNvTD5uMiy). Working name "Strumly" (not final).

## Status (update after every change)

Last updated: 2026-12-06 (stage A done: EAS dev build on the owner's iPhone)

Done:
- Theory engine in TS (transpose, capo, Easy/Medium/Hard, roman numerals, guitar voicings incl. E/A/D
  movable families, ukulele shape search, chord spelling by degree). App tests: 130.
- Chord engine (Python): CREMA + Beat This! + beat-level decoding; ~90 % on 6 real songs, Beatles
  majmin 0.897; one-beat chords in loops kept (`docs/CHORD_ENGINE.md` §9–10). Server tests: 31.
- Song screen v2: waveform track with bars/beats/chord names and a seconds ruler; chord strip that
  glides to the next chord on time, voicing swipe, Positions sheet; YouTube player panel (seek bar,
  -5/+5 s, speed, volume); Capo and Key sheets with chord previews; More menu (share chord sheet,
  open on YouTube, left-handed, guitar/ukulele). iPhone fixes from the owner's first test.
- Tabs: Browse (bundled songs + paste a YouTube link), Saved (saved + recent, on the device),
  Chords (dictionary: search, notes by degree, every shape for guitar and ukulele).
- Backend live on Supabase; anonymous sign-in → request_analysis → worker → song opens (~17 s).
  Analyzing screen: thumbnail, a guitar strumming chord shapes, rotating stage phrases, progress bar
  that eases out (fast first, never past 96 % or behind the worker); Reduce Motion drops the movement.
- Worker on Fly.io deployed and healthy, but YouTube blocks its IP: machine **stopped**; the worker
  on the owner's Mac serves the live app for now (analysis only while the Mac is on).
- Speed measured: ~17–24 s per new song; YouTube fetch ~9–10 s of it (page ~4 s + download ~2 s),
  analysis 7–13 s. Other yt-dlp clients are blocked (403 / "reload").

Not done yet / known gaps:
- Still to look at on the phone: Chords, Saved, More menu, ukulele, Capo/Key sheets (Play, Pause, speed
  and the analyzing screen work).
- The native YouTube player used `postMessage` for play/pause/mute/speed, which never reaches the page in
  our iOS build (speed was never handled at all). Fixed with a patch-package patch of
  react-native-youtube-iframe (`app/patches`, applied by `postinstall`): every command goes through
  `injectJavaScript`. Keep it in mind when upgrading that library.
- Video is 224x126, below YouTube's 200x200 minimum player size: revisit before store release.
- Share on the web preview does nothing in browsers without navigator.share.
- Saved/Recent live only on the device. Listen and Tuner tabs are placeholders.
- 11, m11, 13, m(maj7) not offered in the Chords tab (no shapes of their own).
- No YouTube search, RevenueCat, chart preloading, Realtime (app polls).

## Next (PLAN.md §4)

1. **Stage B:** in-app YouTube browser ("Get chords" on any opened video), share-from-YouTube, audio
   fetched on the phone; bridge: phone uploads audio → Fly worker analyses (Mac worker off).
2. **Stage C:** models on the phone (ONNX export of CREMA and Beat This!, CQT/log-mel features,
   TS port of the decoding with golden tests), files offline, results into the shared cache.
3. Then D (live microphone + tuner), E (own model, in parallel), F–H (accounts, paywall, polish, stores).

## Rule: keep this file current

At the end of every task that changes the app, the engine or a decision:
1. Update "Status", "Next" and the date above, tick the stage boxes in `PLAN.md`
   (and "Decisions" in both files if one was made).
2. Commit these files together with the change and push.
