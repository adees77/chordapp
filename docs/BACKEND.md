# Backend

**Role is changing (PLAN.md §1–2, 2026-12-05).** Today the worker fetches YouTube audio and analyses it.
Target: the phone fetches the audio and runs the models; the backend keeps the **shared cache** of
analyses (one per video, instant for everyone after the first), the weekly limit, profiles, chord
reports and later the subscription. The worker becomes a fallback (old phones, web, chart preloading)
that analyses audio **uploaded by the phone** (stage B bridge), so it never talks to YouTube and needs
no proxies. Changes still to make on the backend for that:
- a function that accepts an analysis computed on the phone (format, duration and model-version
  checks; later confirmation by a second device or a server re-check of popular songs) and counts
  the song against the weekly limit;
- Supabase Storage bucket for uploaded audio (deleted right after analysis) and a worker path that
  reads from it instead of yt-dlp;
- a remote-config switch that sends YouTube analysis to the server path if a store objects.

How it works today: paste a YouTube link in the app, get chords. Pieces:

```
app ──(anonymous Supabase session)──► request_analysis(video_id)   [Postgres function]
 │                                       checks cache + weekly limit, queues a job
 │  polls jobs row (1.5 s) ◄────────────┐
 │                                      │ job_progress / complete_job / fail_job
 └─ reads songs + analyses        worker (server/worker, Docker)
                                    claim_job → yt-dlp (proxies) → engine → delete audio
```

- **Schema and API:** `supabase/migrations/20261205000000_backend.sql`.
  Tables `songs`, `analyses`, `jobs`, `profiles`, `usage`, `chord_reports`, RLS on all of them.
  Clients only read; every write goes through security-definer functions.
- **Limit:** `settings.free_weekly_limit` (3 in production; `null` = no limit, which
  `supabase/seed.sql` sets for local development) new songs per user per ISO week (Monday 00:00 UTC). Reopening a song you already
  opened is free. `profiles.is_premium` lifts the limit (set by the RevenueCat webhook later,
  never by the client). A song whose analysis fails for good is refunded.
- **Shared cache:** one analysis per video for everyone. A second user asking for a video
  that is being analysed joins the same job.
- **Worker:** `python -m worker`. Retries transient errors (network, 429, bot check) up to
  `MAX_ATTEMPTS`, fails at once on permanent ones (private, unavailable, too long, live) with a
  user-facing message. A job whose worker died is picked up again after 10 minutes without a
  heartbeat. Progress: fetching 5–25 %, analysing 30–95 % (time based), saving 97 %.
- **Why a Postgres function and not an Edge Function** for `/analyze`: same checks, one
  transaction, no extra service to deploy. Edge Functions come with search and the
  RevenueCat webhook.

## Speed

One new song, measured on the owner's Mac (4 cores, ~3 Mbit/s internet), 2026-12-05:

| | before | now |
|---|---|---|
| fetch (yt-dlp) | 15 s (two page fetches, ~4.7 MB) | 7–8 s (one fetch, ~1.6 MB) |
| analysis | 36 s | 6 s |
| link → chords on screen | ~50 s | ~16 s |

What changed:
- CREMA runs in a persistent process (`crema_runner.py --serve`). Loading TensorFlow and the
  model took ~10 s per song; the prediction itself takes ~1 s.
- With CREMA, HPSS and the chroma CQTs are skipped (`features.light_features`): they took
  ~10 s and their result was not used. Output is identical (checked on the real-song set).
- CREMA, Beat This! and the features run in parallel threads; the slowest is Beat This! (~5 s).
- The worker loads all models at start (`engine.analyze.warm_up`, ~10 s), not on the first song.
- yt-dlp takes Opus ~50 kbps audio (format 249): 3x smaller, same accuracy on the real-song
  set (90 % vs 91 % coverage). Less proxy traffic too. Needs `yt-dlp-ejs` + deno.
- Worker polls the queue every 1 s, the app polls the job every 1 s.

Further options, not taken: Beat This! `small0` (`BEAT_MODEL=small0`) saves ~1.5 s but moves
4–13 % of the bar lines; a GPU host would make beats and CREMA well under a second.

## Run locally

Needs Docker (on this Mac: `colima start`) and the Supabase CLI.

```bash
supabase start                       # repo root; applies migrations
supabase status -o env               # API_URL, ANON_KEY, SERVICE_ROLE_KEY
```

`app/.env` (see `app/.env.example`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
On a phone use the Mac's LAN IP instead of 127.0.0.1.

Worker, from `server/` with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` exported:

```bash
.venv/bin/pip install -r requirements-worker.txt
.venv/bin/python -m worker           # or: docker build -t chord-worker . && docker run --env-file .env chord-worker
```

Tests: `.venv/bin/python -m pytest -q tests` (database tests run when the three
`SUPABASE_*` variables are set; never against production).

To test without the limit on a real project: `update profiles set is_premium = true where id = '<user id>'`
(or set `free_weekly_limit` to null for everyone while there are no real users).

## Live project (since 2026-12-05)

- Supabase project **chordapp**, ref `mlfqjynpyzfxcilfpvoa`, region us-west-2, organization "Chordapp"
  (free plan, its own Supabase account: the owner's first account already had 2 active free projects).
- Anonymous sign-ins on. Schema = both migrations, applied through the dashboard SQL editor and recorded
  in `supabase_migrations.schema_migrations`, so `supabase link` + `supabase db push` work for the next ones.
- Weekly limit 3 (`settings.free_weekly_limit`). Change it in the SQL editor:
  `update public.settings set free_weekly_limit = 5;` (null = no limit).
- App: `app/.env` holds the project URL and the publishable key (`sb_publishable_…`, public by design).
  The local-backend values are kept there commented out. EAS builds will need the same two values as
  EAS env vars.
- Worker: `server/.env` holds the URL and the secret key (`sb_secret_…`, pasted by the owner, never
  committed). Until a host is chosen the worker runs on the owner's Mac:
  `cd server && set -a && . ./.env && set +a && .venv/bin/python -m worker`
  (songs are analysed only while the Mac is on).

## Worker on Fly.io (since 2026-12-05)

App `chordapp-worker` (owner's Fly account, Pay As You Go), region `sjc` next to the database.
Config: `server/fly.toml`; the secret key is a Fly secret (`fly secrets set SUPABASE_SERVICE_ROLE_KEY=...`).
No HTTP service: one machine runs `python -m worker` all the time and polls the jobs table.

```bash
cd server && fly deploy --remote-only --ha=false     # build on Fly's builder, roll out
fly logs -a chordapp-worker                          # "models loaded", "worker started", "done <video>: ..."
fly machine start <id> -a chordapp-worker            # after a crash loop the machine stays stopped
```

- Size: `shared-cpu-1x`, 1 GB RAM + 2 GB swap (~$5.7/month). Models load in ~70 s after a restart.
  Next step up if songs are too slow: `shared-cpu-2x` / 4 GB (~$20/month).
- The image runs as the non-root user `worker`, so uv's Python 3.10 (for CREMA) is installed under
  `/opt/uv-python` (`UV_PYTHON_INSTALL_DIR`), not in root's home.
- Only one worker should poll the live project; stop the Mac worker (`pkill -f "m worker"`) while Fly runs.
- **Status 2026-12-05:** deployed and working, but YouTube answers Fly's IP with "Sign in to confirm you're
  not a bot". The machine is stopped (`fly machine stop`) and the Mac worker serves the app until the
  phone uploads the audio itself (PLAN.md stage B). Then: `fly machine start`, Mac worker off.

## Still to do

1. Stage B bridge (PLAN.md): audio upload from the phone → Storage → Fly worker; then stop the Mac worker.
   Residential proxies are **not** planned any more.
2. EAS env vars for the app (URL + publishable key) for the development build (stage A).
3. Accepting on-device analyses into the shared cache (stage C), see the top of this file.

## Not done yet

- Supabase Realtime instead of polling (polling is fine at this scale).
- YouTube search (the in-app YouTube browser replaces most of it), RevenueCat webhook, chart preloading (PLAN.md stages B, F, G).
- Accounts beyond anonymous (anonymous users lose their history on reinstall).
