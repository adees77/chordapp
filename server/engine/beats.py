"""Beats, downbeats, tempo and time signature.

Uses Beat This! (MIT code and weights) when installed, otherwise librosa's
dynamic-programming tracker with a downbeat guess.
"""

from __future__ import annotations

from dataclasses import dataclass

import librosa
import numpy as np


@dataclass
class BeatGrid:
    beats: np.ndarray
    downbeats: np.ndarray
    bpm: float
    beats_per_bar: int
    backend: str


def track_beats(path: str, y: np.ndarray, sr: int) -> BeatGrid:
    try:
        return _beat_this(y, sr)
    except ImportError:
        return _librosa(y, sr)


_F2B = None


def _beat_this(y: np.ndarray, sr: int) -> BeatGrid:
    global _F2B
    from beat_this.inference import Audio2Beats  # noqa: PLC0415  (optional dependency)

    if _F2B is None:
        _F2B = Audio2Beats(checkpoint_path="final0", device="cpu", dbn=False)
    # Pass the decoded signal: Beat This! cannot read compressed formats like m4a.
    beats, downbeats = _F2B(y.astype(np.float32), sr)
    beats = np.asarray(beats, dtype=float)
    downbeats = np.asarray(downbeats, dtype=float)
    return BeatGrid(beats, downbeats, _bpm(beats), _beats_per_bar(beats, downbeats), "beat_this")


def _librosa(y: np.ndarray, sr: int) -> BeatGrid:
    onset = librosa.onset.onset_strength(y=y, sr=sr)
    _, frames = librosa.beat.beat_track(onset_envelope=onset, sr=sr, units="frames")
    beats = librosa.frames_to_time(frames, sr=sr)
    # Downbeat guess for 4/4: the phase whose beats carry the most onset energy.
    strength = onset[np.clip(frames, 0, len(onset) - 1)] if len(frames) else np.array([])
    phase = int(np.argmax([strength[p::4].mean() if len(strength[p::4]) else 0 for p in range(4)])) if len(frames) >= 4 else 0
    downbeats = beats[phase::4]
    return BeatGrid(beats, downbeats, _bpm(beats), 4, "librosa")


def _bpm(beats: np.ndarray) -> float:
    if len(beats) < 2:
        return 0.0
    return float(60.0 / np.median(np.diff(beats)))


def _beats_per_bar(beats: np.ndarray, downbeats: np.ndarray) -> int:
    if len(downbeats) < 2:
        return 4
    idx = np.searchsorted(beats, downbeats - 1e-3)
    counts = np.diff(idx)
    counts = counts[counts > 0]
    if len(counts) == 0:
        return 4
    return int(np.bincount(counts).argmax())
