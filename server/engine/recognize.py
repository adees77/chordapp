"""Beat-level chord recognition: template matching + HMM Viterbi decoding.

The same principle as Chordino (chroma -> chord likelihoods -> HMM smoothing),
implemented from scratch so the code is ours.
"""

from __future__ import annotations

from dataclasses import dataclass

import librosa
import numpy as np

from .theory import Vocabulary

BASS_WEIGHT = 0.25  # how much a matching bass note supports a chord root
SHARPNESS = 25.0  # softmax temperature for emission probabilities
MEAN_CHORD_SECONDS = 2.5  # typical time between chord changes, used for the HMM self-loop
SILENCE_DB = -45.0  # below this the beat is "no chord"


@dataclass
class BeatChords:
    states: np.ndarray  # (n_beats,) index into vocab.chords, or vocab.no_chord
    confidence: np.ndarray  # (n_beats,) posterior-like score 0..1


def chord_scores(vocab: Vocabulary, treble: np.ndarray, bass: np.ndarray, energy: np.ndarray) -> np.ndarray:
    """Score every chord for every beat. Returns (n_states, n_beats)."""
    t = treble / np.maximum(np.linalg.norm(treble, axis=0, keepdims=True), 1e-9)
    scores = vocab.templates @ t  # cosine similarity, (n_chords, n_beats)

    # Bass support: the bass note backs chords that contain it, the root most of all.
    # Inversions (D/F#) still get partial support, so the bass alone cannot flip the root.
    b = bass / np.maximum(bass.max(axis=0, keepdims=True), 1e-9)
    support = np.stack([_bass_support(c.pitch_classes, b) for c in vocab.chords])
    scores = scores + BASS_WEIGHT * (support - b.mean(axis=0, keepdims=True))
    scores = scores - vocab.priors[:, None]

    # "No chord": wins on silence or when no template fits.
    flatness = 1.0 - (t.max(axis=0) - t.mean(axis=0))
    n_score = np.where(energy < SILENCE_DB, 2.0, 0.35 + 0.3 * flatness)
    return np.vstack([scores, n_score[None, :]])


def _bass_support(pcs: list[int], b: np.ndarray) -> np.ndarray:
    root, others = pcs[0], pcs[1:]
    return np.maximum(b[root], 0.6 * b[others].max(axis=0))


def decode(vocab: Vocabulary, scores: np.ndarray, beat_seconds: float = 0.6) -> BeatChords:
    z = SHARPNESS * (scores - scores.max(axis=0, keepdims=True))
    prob = np.exp(z)
    prob /= prob.sum(axis=0, keepdims=True)

    # Expected chord length is set in seconds, so fast (or double-tracked) tempos
    # do not make the chart jumpier: P(stay) = 1 - beat / mean chord length.
    stay = float(np.clip(1.0 - beat_seconds / MEAN_CHORD_SECONDS, 0.6, 0.92))
    transition = librosa.sequence.transition_loop(vocab.n_states, stay)
    states = librosa.sequence.viterbi(prob, transition)
    confidence = prob[states, np.arange(prob.shape[1])]
    return BeatChords(states=np.asarray(states), confidence=np.asarray(confidence))
