"""Audio loading and chroma features (docs/CHORD_ENGINE.md, section 3)."""

from __future__ import annotations

import subprocess
from dataclasses import dataclass

import librosa
import numpy as np

SR = 22050
HOP = 512  # ~23 ms


@dataclass
class Features:
    sr: int
    hop: int
    duration: float
    tuning: float  # in fractions of a semitone
    treble: np.ndarray  # (12, n_frames), each frame max-normalised
    bass: np.ndarray  # (12, n_frames)
    energy: np.ndarray  # (n_frames,), dB relative to the loudest frame


def load_audio(path: str) -> np.ndarray:
    """Decode any format ffmpeg understands (m4a, mp3, webm, wav…) to mono float32 at SR."""
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def compute_features(y: np.ndarray) -> Features:
    # Harmonic/percussive separation removes drums, which matters most for hip-hop beats.
    harmonic = librosa.effects.harmonic(y, margin=3.0)
    # Offset from A440 in semitones (-0.5..0.5). The CQT expects it in fractions of
    # one of its bins, and with 36 bins per octave a bin is a third of a semitone.
    tuning = float(librosa.estimate_tuning(y=harmonic, sr=SR))

    common = dict(sr=SR, hop_length=HOP, bins_per_octave=36, tuning=tuning * 3, norm=None)
    treble = librosa.feature.chroma_cqt(y=harmonic, fmin=librosa.note_to_hz("C3"), n_octaves=4, **common)
    bass = librosa.feature.chroma_cqt(y=harmonic, fmin=librosa.note_to_hz("C1"), n_octaves=2, **common)

    rms = librosa.feature.rms(y=harmonic, hop_length=HOP)[0]
    n = min(treble.shape[1], bass.shape[1], rms.shape[0])
    energy = librosa.amplitude_to_db(rms[:n], ref=np.max(rms) + 1e-12)

    return Features(
        sr=SR,
        hop=HOP,
        duration=len(y) / SR,
        tuning=tuning,
        treble=_normalise(treble[:, :n]),
        bass=_normalise(bass[:, :n]),
        energy=energy,
    )


def light_features(y: np.ndarray) -> Features:
    """Frame grid, duration and tuning only, for when CREMA recognises the chords.

    Skips HPSS and the chroma CQTs (the slowest part of the native pipeline): CREMA does
    its own feature extraction, so the chroma would be computed and thrown away.
    """
    n = 1 + len(y) // HOP
    tuning = float(librosa.estimate_tuning(y=y, sr=SR))
    zeros = np.zeros((12, n), dtype=np.float32)
    return Features(sr=SR, hop=HOP, duration=len(y) / SR, tuning=tuning, treble=zeros, bass=zeros, energy=np.zeros(n))


def _normalise(chroma: np.ndarray) -> np.ndarray:
    # Square-root compression keeps quiet chord tones visible next to a loud melody
    # note. Stronger (log) compression also lifts vocal and noise energy and made
    # real recordings look flat; sqrt was best on both synthetic and real songs.
    c = np.sqrt(chroma)
    peak = c.max(axis=0, keepdims=True)
    return c / np.maximum(peak, 1e-9)


def sync_to_beats(feat: Features, beat_times: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Median-aggregate features between consecutive beats.

    Returns (segment_bounds, treble, bass, energy), where segment i spans
    segment_bounds[i]..segment_bounds[i+1] seconds.
    """
    n_frames = feat.treble.shape[1]
    frames = librosa.time_to_frames(beat_times, sr=feat.sr, hop_length=feat.hop)
    frames = np.unique(np.clip(frames, 1, n_frames - 1))
    bounds = np.concatenate([[0], frames, [n_frames]])
    treble = librosa.util.sync(feat.treble, list(frames), aggregate=np.median)
    bass = librosa.util.sync(feat.bass, list(frames), aggregate=np.median)
    energy = librosa.util.sync(feat.energy[np.newaxis, :], list(frames), aggregate=np.median)[0]
    times = librosa.frames_to_time(bounds, sr=feat.sr, hop_length=feat.hop)
    times[-1] = feat.duration
    return times, treble, bass, energy


WAVE_RATE = 10  # envelope points per second


def waveform(y: np.ndarray, rate: int = WAVE_RATE) -> list[int]:
    """Loudness envelope for drawing the track: 0..99 per 1/rate seconds."""
    hop = SR // rate
    n = len(y) // hop
    if n == 0:
        return []
    frames = y[: n * hop].reshape(n, hop)
    rms = np.sqrt((frames.astype(np.float64) ** 2).mean(axis=1))
    ref = np.percentile(rms, 98) or 1.0
    # sqrt keeps quiet passages visible next to loud choruses
    return [int(v) for v in np.clip(np.sqrt(rms / ref) * 99, 0, 99).round()]
