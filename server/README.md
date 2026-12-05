# Chord engine (server)

Audio file in, chords + beats + key + loop out. Methodology: `../docs/CHORD_ENGINE.md`.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pip install -r requirements-beats.txt   # optional, better beat tracking

# Primary chord model (CREMA) in its own env, see requirements-crema.txt
.venv/bin/pip install uv && .venv/bin/uv venv --python 3.10 .venv-crema
.venv/bin/uv pip install --python .venv-crema/bin/python -r requirements-crema.txt

.venv/bin/python -m engine song.mp3 --json out.json   # analyse a file (CREMA if installed, else native)
.venv/bin/python -m engine.realtest AUDIO_DIR --download --backend=crema   # real songs vs reference charts
.venv/bin/python -m engine.evaluate                  # quality report on synthetic songs
.venv/bin/python -m pytest -q tests                  # quality gates
```

## Worker

Takes analysis jobs from Supabase, fetches audio with yt-dlp, runs the engine, stores the
result and deletes the audio. Setup, limits and deployment: `../docs/BACKEND.md`.

```bash
.venv/bin/pip install -r requirements-worker.txt
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... .venv/bin/python -m worker
docker build -t chord-worker . && docker run --rm --env-file .env chord-worker
```
