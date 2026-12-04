# Chord engine (server)

Audio file in, chords + beats + key + loop out. Methodology: `../docs/CHORD_ENGINE.md`.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pip install -r requirements-beats.txt   # optional, better beat tracking

.venv/bin/python -m engine song.mp3 --json out.json   # analyse a file
.venv/bin/python -m engine.evaluate                  # quality report on synthetic songs
.venv/bin/python -m pytest -q tests                  # quality gates
```
