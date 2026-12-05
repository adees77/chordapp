"""Full analysis: audio file -> JSON described in docs/CHORD_ENGINE.md, section 1."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

import numpy as np

from . import crema_backend, crema_decode
from . import postprocess as pp
from .beats import track_beats, warm_beats
from .features import SR, WAVE_RATE, compute_features, light_features, load_audio, sync_to_beats, waveform
from .recognize import chord_scores, decode
from .theory import NOTE_NAMES, build_vocabulary

ENGINE_VERSION = "native-0.1"
VOCAB = build_vocabulary()


def _recognise(feat, grid, crema: crema_decode.Posteriors | None) -> tuple[list[pp.Segment], np.ndarray]:
    beats = grid.beats
    times, treble, bass, energy = sync_to_beats(feat, beats)
    if crema is not None:
        labels, confidence = crema_decode.decode(crema, times, grid.downbeats, grid.beats_per_bar,
                                                 crema_backend.parse_harte)
        return pp.to_segments(times, labels, confidence), bass

    beat_seconds = float(np.median(np.diff(beats))) if len(beats) > 1 else 0.6
    beat_chords = decode(VOCAB, chord_scores(VOCAB, treble, bass, energy), beat_seconds)
    labels = [None if s == VOCAB.no_chord else VOCAB.chords[s] for s in beat_chords.states]
    return pp.to_segments(times, labels, beat_chords.confidence), bass


def warm_up() -> None:
    """Load the models now (a long-running worker calls this at start) instead of on the first song."""
    if crema_backend.available():
        crema_backend.server()
    warm_beats()


def analyze_file(path: str, backend: str = "auto") -> dict:
    """backend: "native" (our recogniser), "crema" (neural, needs .venv-crema) or "auto"."""
    use_crema = backend == "crema" or (backend == "auto" and crema_backend.available())
    y = load_audio(path)

    # CREMA (a subprocess), Beat This! (PyTorch) and the features release the GIL for most
    # of their work, so running them side by side takes about as long as the slowest one.
    with ThreadPoolExecutor(max_workers=3) as pool:
        crema_job = pool.submit(crema_backend.run, path) if use_crema else None
        beats_job = pool.submit(track_beats, path, y, SR)
        feat = light_features(y) if use_crema else compute_features(y)
        grid = beats_job.result()
        crema = crema_job.result() if crema_job else None
    segs, bass = _recognise(feat, grid, crema)

    if grid.backend == "librosa":
        # The fallback tracker often locks onto double tempo on slow songs. Chords that
        # last 8+ beats at a fast tempo mean the real beat is half as fast.
        chord_beats = [s.n_beats for s in segs if s.chord is not None]
        if chord_beats and grid.bpm > 110 and np.median(chord_beats) >= 8:
            grid.beats = grid.beats[::2]
            grid.bpm /= 2
            segs, bass = _recognise(feat, grid, crema)
        grid.downbeats = pp.downbeats_from_changes(segs, grid.beats, grid.beats_per_bar)

    key = pp.estimate_key(segs)
    if key:
        segs = pp.key_cleanup(segs, key)
    if not use_crema:  # CREMA predicts inversions itself
        segs = pp.add_slash_bass(segs, bass)
    segs = pp.merge_equal(segs)
    loop = pp.detect_loop(segs, grid.downbeats)

    return {
        "duration": round(feat.duration, 3),
        "bpm": round(grid.bpm, 1),
        "timeSignature": grid.beats_per_bar,
        "tuningCents": round(feat.tuning * 100, 1),
        "key": key.to_dict() if key else None,
        "beats": [round(float(b), 3) for b in grid.beats],
        "downbeats": [round(float(b), 3) for b in grid.downbeats],
        "chords": [_segment_json(s) for s in segs],
        "loop": loop,
        "wave": {"rate": WAVE_RATE, "values": waveform(y)},
        "engine": f"{'crema-0.3' if use_crema else ENGINE_VERSION}+{grid.backend}",
    }


def _segment_json(s: pp.Segment) -> dict:
    c = s.chord
    return {
        "start": round(s.start, 3),
        "end": round(s.end, 3),
        "label": c.name() if c else "N",
        "root": NOTE_NAMES[c.root] if c else None,
        "quality": c.quality if c else None,
        "bass": NOTE_NAMES[c.bass] if c and c.bass is not None else None,
        "confidence": round(float(np.clip(s.confidence, 0, 1)), 3),
    }
