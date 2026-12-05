# CLAUDE.md

Read this first in every new session. It says what the project is, where it stands and
how we work. **Keep the "Status" and "Next" sections current** (rule at the bottom).

## The project

Mobile app (iOS + Android, React Native **Expo**) in the spirit of Chordify / Chord ai:
paste a song link (YouTube etc.), get synced guitar chords. Global market, English UI.
Guitar and ukulele only (no piano). Freemium: 3 new songs per week free, Medium and Hard
levels paid. Full product plan: `PLAN.md` (in Russian).

## Who and how we work

- The owner talks in **Russian**; answer in Russian. Code, comments, commits in English.
- Claude writes all the code. The owner decides, tests and handles accounts.
- The owner tests on an **iPhone in Expo Go** (`cd app && npx expo start`, signed in to Expo).
  The owner's MacBook goes away soon: work must live in GitHub (`adees77/chordapp`) and run
  from any machine. Native builds later via EAS / a friend's Mac with Xcode.
- Never commit audio files, `.env`, `.venv*`, `ios/`, `android/`.
- The owner enters credentials themselves (Expo login, Apple, Google, etc.).

## Repo layout

- `app/`: Expo app (SDK 58, RN 0.88, React 19, TypeScript strict, expo-router)
  - `src/app/`: routes. `(tabs)/` = Browse, Listen, Saved, Chords, Tuner; `song/[id].tsx` = song screen
  - `src/music/`: music theory engine (notes, keys, chords, transpose, simplify Easy/Medium/Hard,
    capo, roman numerals, guitar voicings, finger numbers). Fully unit-tested.
  - `src/song/`: `useChart` (settings to chart), `usePlayback` (play/pause, speed, seek, clock
    synced to the player), `clock.ts` (clock maths, unit-tested)
  - `src/components/`: `ChordDiagram`, `player/` (YouTube native + web), `song/` (Track, Toolbar,
    ChordCards, PositionsSheet, PlayerPanel, BeatGrid)
  - `src/demo/songs/*.json`: 6 real songs analysed by the engine, bundled until the backend exists
  - `src/theme.ts`: design tokens (dark, amber accent `#FFB547`, font **Manrope**)
- `supabase/`: local Supabase config + `migrations/` (schema, RLS, `request_analysis` and worker RPCs)
- `app/src/api/`: Supabase client (anonymous session), link parsing, `useRemoteSong` (request + poll job)
- `server/`: Python chord engine (`python -m engine <file> --json`) and `worker/` (`python -m worker`, Dockerfile)
  - CREMA (ISC licence) is the primary recogniser, run in `.venv-crema` (Python 3.10, TF);
    our native HPSS+chroma+HMM recogniser is the fallback. Beats: Beat This! (MIT).
  - CREMA gives frame probabilities; `engine/crema_decode.py` decodes them per beat (bar repetition,
    change cost, bar-pattern prior). Evaluation numbers: docs/CHORD_ENGINE.md section 10.
  - Output: key, bpm, timeSignature, beats, downbeats, chords, loop, `wave` (loudness, 10/s)
- `docs/BACKEND.md`: backend flow, limits, local run, going live.
- `docs/CHORD_ENGINE.md`: pipeline, licences, quality numbers. `docs/MUSIC_THEORY.md`: theory rules.
- `docs/design_mockups_gen.py`: generator of the design mockups.

## Commands

```bash
cd app && npx expo start          # Expo Go on the phone
cd app && npx expo start --web    # web preview (port 8090 in .claude/launch.json)
cd app && npm test && npm run typecheck && npx expo lint
cd server && .venv/bin/python -m pytest -q tests
colima start && supabase start    # local backend (repo root); see docs/BACKEND.md
cd server && .venv/bin/python -m worker   # needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, deno
# stop a worker: pkill -f "m worker" (macOS names the process "Python", so "python -m worker" won't match)
```

Web preview: add `?clock=1` to a song URL to fake playback when the browser cannot play YouTube.

## Decisions already made (don't reopen without the owner)

- Licences: only commercial-friendly models. BTC and madmom weights are non-commercial: rejected.
- YouTube: official embedded player in the app, never download or overlay it. Server fetches
  audio once per video, analyses, deletes it, caches the result by video id.
- Design: dark theme, amber accent, Manrope. Song screen = track on top, then chord cards,
  player at the bottom (canvas "Chord app: design concepts", v2 row:
  https://claude.ai/artifact/CtBF3J2mkZVJRNvTD5uMiy).
- Working name in mockups: "Strumly" (not final).
- Backend: Supabase. `/analyze` is a Postgres function (`request_analysis`), not an Edge Function.
  Anonymous sign-in for everyone. Limit 3 new songs per ISO week (UTC), reopening is free,
  failed analyses are refunded. One shared analysis per video. The limit lives in
  `settings.free_weekly_limit`; local dev has no limit (`supabase/seed.sql`). Worker is a Docker image
  (host still to choose: Modal / Fly.io / VPS) that polls the jobs table.

## Status (update after every change)

Last updated: 2026-12-05 (new analyzing screen; worker deployed on Fly.io, blocked by YouTube until proxies)

Done:
- Product plan (`PLAN.md`), engine and theory docs.
- Music theory engine in TS with 40 passing tests.
- Chord engine: CREMA + Beat This!, about 90% chord accuracy on 6 real songs checked against
  public chord sheets (`docs/CHORD_ENGINE.md` section 9).
- Browse tab: list of 6 bundled songs.
- Song screen v2 in the app: waveform track with bars, beats and chord names; toolbar
  (level, capo, key, meter, track/grid); chord cards with finger numbers and a Positions sheet;
  player panel (video, seek, volume, -5/+5 s, speed). Verified in the web preview.
- Backend v1, working locally end to end: Supabase schema + RLS + weekly limit, worker
  (yt-dlp, engine, retries, progress, audio deleted), Browse "Paste a YouTube link" and an
  "Analyzing… N%" screen that opens the song when ready. Tests: 31 server (incl. DB) + 69 app.
- Song screen: track playhead in the centre. Chord strip: cards in playing order; the current card holds
  the centre and ~0.45 s before the next chord the strip eases over (one native animation) so the next
  card lands in the centre exactly as its chord starts (`stripPosition`). Swipe left/right across a
  diagram to switch voicings (dots under it); tap a diagram or card to jump there; drag the strip by
  the names or gaps to look around (follows again after 2.5 s). Progress bar on the current card.
- Chords on loop-based songs: one-beat chords no longer vanish (Yeat "Poppin": G found in 35 of 36
  bars, was 22), Beatles accuracy 0.890 -> 0.897. Local DB songs re-analysed (model_version v2).
  App: Easy/Medium merge only chords under half a beat (was one beat, which hid most one-beat chords).
- Capo and Key redesigned: each pill opens a sheet with a one-line explanation and a chord preview
  (Capo: shapes per fret, "Easiest" badge; Key: key name, -6..+6, back to original). With a capo on,
  a line under the toolbar says "Capo on fret 2 · play F Am · sounds G Bm".
- Playback overhaul: one hook (`usePlayback`) owns play/pause, speed, seek and the clock. The clock
  runs only while the player really plays (no running ahead while YouTube loads), polls correct it only
  past 0.12 s drift, stale reports after a seek are ignored. Track moves as one native linear animation
  (61 fps, steady 46 px/s, 300 ms catch-up on corrections). Seconds ruler on the track (tick per second,
  m:ss label every 5 s). Bottom player: tap or drag the seek bar (knob grows, time follows the finger),
  -5/+5 s add up on quick taps, Play/Pause reliable, Play after the end restarts.
- Phone fixes after the owner's iPhone test: our Play drives the video (iOS blocks unmuted start
  without a tap inside the WebView, so it falls back to a muted start and unmutes once playing);
  YouTube's controls hidden and the video ignores taps (our transport only); swipe-back disabled
  on the song screen (it stole the seek bar); chord names on the track were squeezed to 0 px on iOS
  (1 px wide layer); strip following recovers from interrupted glides/drags; bigger chord cards
  (104), smaller video (224 px wide).
- Chords tab (dictionary): search by name (F#m7, Bbmaj7), root and chord-type chips, chord notes
  spelled by degree with labels (B♭dim7 = B♭ D♭ F♭ A𝄫), every guitar shape. 19 chord types, all with
  real shapes: new movable shapes for 6, m6, 7sus4, add9, 9, maj9, m9, dim7 (tested: right notes, root
  in the bass, at most 4 fingers, no barre over a muted string). Barres now end at the last string held
  at the barre fret; diagrams grow to 5 frets for wide shapes. Song screen benefits too (no more stand-in
  shapes for those chords).
- Saved tab: "Saved" (heart on the song screen saves / unsaves, heart in the list removes) and "Recent"
  (every opened song, newest first, last 30, "Clear history"). Kept on the device in AsyncStorage
  (`src/library/`: pure list logic, unit-tested, + `useLibrary` store). Browse and Saved share `SongRow`.
- Song screen "…" (More) menu: Share chord sheet (plain text via the system share sheet: header with key,
  meter, capo; bars four to a line, repeats folded "x2"; follows level/key/capo; `src/song/chordSheet.ts`,
  tested), Open on YouTube, Left-handed diagrams (mirrors every chord box; app-wide pref in
  `src/storage/prefs.ts`). Device storage helper `src/storage/stored.ts` backs prefs and the library.
- Ukulele: Guitar / Ukulele switch (Chords tab header and the More menu; app-wide pref, the song screen
  follows). Ukulele shapes are searched, not hand-written (`src/music/ukulele.ts`: GCEA re-entrant, all
  strings ring, stretch ≤ 4 frets, open strings only in first position, cost = low on the neck + few
  fingers; up to 5 shapes, easiest first then up the neck). Tests pin the shapes players learn first
  (C 0003, Am 2000, F 2010, G 0232, Em 0432, B♭ 3211 …). Guitar: new D-shape family (root on string 4)
  plus E-shape m7♭5 / dim7, so most chords have 3-4 positions; four-string shapes sort after full ones.
- Live Supabase project `chordapp` (ref `mlfqjynpyzfxcilfpvoa`, us-west-2, own Supabase account/org
  "Chordapp", free plan): anonymous sign-ins on, schema applied, limit 3/week. `app/.env` points at it
  (publishable key); the worker on the Mac uses it via `server/.env` (secret key, owner pasted it).
  Checked end to end: anonymous sign-in → request_analysis → worker → song opens in the app (16 s).
  Details: docs/BACKEND.md "Live project".
- Analyzing screen redesigned: YouTube thumbnail, a small guitar that strums chord shapes (C G Am Em D)
  with notes rising from the sound hole, rotating stage phrases ("Fetching the audio", "Extracting chords"…)
  and a progress bar that runs fast first and slows near the end (`src/api/analysisProgress.ts`, tested:
  exponential ease-out, tau 18 s, never past 96 %, never behind the worker). Reduce Motion: no strum/notes.
- Worker deployed on Fly.io (`chordapp-worker`, shared-cpu-1x 1 GB + swap, ~$5.7/month, `server/fly.toml`).
  Runs fine but YouTube blocks Fly's IP ("confirm you're not a bot"): machine stopped, Mac worker serves.
  Docs: docs/BACKEND.md "Worker on Fly.io".
- Speed: link to chords ~16 s locally (was ~50 s): warm CREMA process, no unused chroma,
  parallel stages, 50 kbps audio. Numbers and options in docs/BACKEND.md "Speed".

Not done yet / known gaps:
- Phone fixes above, the Chords and Saved tabs, the More menu and ukulele not yet checked on the iPhone (no simulator: the Mac has 8 GB RAM, ~2 GB disk).
- Video is 224x126, below YouTube's 200x200 minimum player size: revisit before store release.
- Phone testing: `npx expo start --tunnel` (the backend is live now, no cloudflared tunnel needed).
- Share on the web preview does nothing in browsers without navigator.share.
- Saved/Recent live only on the device: lost on reinstall, not synced (could move to Supabase later).
- Other tabs (Listen, Tuner) are placeholders. 11, m11, 13, m(maj7) not offered in the Chords tab
  (no shapes of their own; on the song screen they borrow a simpler chord's shape).
- Tuner and microphone need a dev build (EAS); Expo Go can't run them.
- Worker runs on the owner's Mac (analysis only while it is on): the Fly worker needs residential proxies
  first. Of the ~17 s per song, ~9 s is YouTube (page ~4 s + download ~2 s + overhead); other yt-dlp clients
  get 403 / "reload", so no safe win there. No EAS env vars yet.
- No YouTube search, RevenueCat webhook, chart preloading, Realtime (app polls).

## Next

1. Owner checks the song screen and the new chords (Poppin and others) on the iPhone; fix what
   they report (incl. the new Capo and Key sheets).
2. Owner buys residential proxies (per-GB, ~2–3 MB per song); Claude sets `YTDLP_PROXIES` on Fly, starts the
   machine, stops the Mac worker. Then YouTube search + chart preloading (popular songs ready instantly).
3. Then: Tuner (dev build), paywall (RevenueCat).

## Rule: keep this file current

At the end of every task that changes the app, the engine or a decision:
1. Update "Status", "Next" and the date above (and "Decisions" if one was made).
2. Commit this file together with the change and push.
