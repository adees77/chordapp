# Backend

Paste a YouTube link in the app, get chords. Pieces:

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
- **Limit:** 3 new songs per user per ISO week (Monday 00:00 UTC). Reopening a song you already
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

## Going live (owner's steps)

1. Create a Supabase project (free tier). Authentication → enable **Anonymous sign-ins**.
2. `supabase link --project-ref <ref>` and `supabase db push` (Claude can do this once linked).
3. App: put the project URL and anon key in EAS env vars / `app/.env`.
4. Worker: run the Docker image somewhere with `server/.env` (see `server/.env.example`).
   Options: Modal (per PLAN.md), Fly.io, or a small VPS. YouTube blocks most datacenter IPs,
   so set `YTDLP_PROXIES` (residential proxies, ~$5–20/month).

## Not done yet

- Supabase Realtime instead of polling (polling is fine at this scale).
- YouTube search, RevenueCat webhook, chart preloading (PLAN.md stage 2).
- Accounts beyond anonymous (anonymous users lose their history on reinstall).
