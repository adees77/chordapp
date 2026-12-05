"""Beat-level chord decoding of CREMA's frame probabilities (docs/CHORD_ENGINE.md, section 3b).

CREMA's own decoder (a frame-level Viterbi) is tuned for chords that last a bar or more.
It drops short chords: in a loop of Bm (3 beats) + G (1 beat) the G disappears for
several bars at a time. We decode per beat instead:

1. Pool the frame probabilities inside each beat (geometric mean).
2. Repetition: average each bar with the bars most similar to it, beat by beat. Songs
   repeat, so a G that is faint in one bar is clear in the others. Bars only borrow from
   bars that already look alike (cosine >= BAR_SIMILARITY), so a real change survives.
3. Viterbi over beats with a fixed cost per chord change (CHANGE_COST, in log probability).
4. Bar patterns: a loop-based song plays the same bar (Bm Bm Bm G) again and again. Each
   bar may switch to a pattern seen in other bars when that costs little evidence; frequent
   patterns get a bonus of PATTERN_PRIOR * log(count). Fixes the intro of a rap song where
   the G is faint in every bar for 20 s, which step 2 cannot (those bars only resemble each other).
5. Inversions: the bass note CREMA hears, when it is a chord tone other than the root and
   clearly louder than the root (INVERSION_RATIO); otherwise Bm and Bm/F# alternate bar to bar.

Tuning (scratch evaluation, 2026-12-05): 9 Beatles songs with reference annotations,
Yeat "Poppin" (Bm-G loop) and the 6 real songs. Against CREMA's decoder: majmin 0.890 ->
0.895, sevenths 0.809 -> 0.812, segmentation 0.815 -> 0.819, Poppin bars with the G
22 -> 29 of ~36, real-song coverage 0.899 -> 0.906.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass

import numpy as np

from .theory import ChordLabel

CHANGE_COST = 0.3
BAR_NEIGHBOURS = 8
BAR_SIMILARITY = 0.8
PATTERN_PRIOR = 0.5
INVERSION_RATIO = 1.5
EPS = 1e-9


@dataclass
class Posteriors:
    """CREMA output for one song: per-frame class and bass probabilities."""

    tag: np.ndarray  # frames x classes
    bass: np.ndarray  # frames x 13 (12 pitch classes + no bass)
    classes: list[str]  # Harte labels, e.g. "A#:min7", "N", "X"
    hop: float  # seconds per frame


def beat_probs(frames: np.ndarray, bounds: np.ndarray, hop: float) -> np.ndarray:
    """Geometric mean of the frames inside each segment [bounds[i], bounds[i+1]), normalised."""
    n = len(frames)
    logp = np.log(frames + EPS)
    out = np.empty((len(bounds) - 1, frames.shape[1]))
    for i, (a, b) in enumerate(zip(bounds[:-1], bounds[1:])):
        lo = min(int(np.ceil(a / hop - 1e-6)), n - 1)
        hi = max(min(int(np.ceil(b / hop - 1e-6)), n), lo + 1)
        out[i] = np.exp(logp[lo:hi].mean(0))
    return out / out.sum(1, keepdims=True)


def bar_smooth(probs: np.ndarray, bar_starts: list[int], beats_per_bar: int,
               neighbours: int = BAR_NEIGHBOURS, similarity: float = BAR_SIMILARITY) -> np.ndarray:
    """Average each bar with its most similar bars, beat position by beat position."""
    bars = [s for s in bar_starts if 0 <= s and s + beats_per_bar <= len(probs)]
    if len(bars) < 4:
        return probs
    stacked = np.stack([probs[s:s + beats_per_bar].reshape(-1) for s in bars])
    stacked /= np.linalg.norm(stacked, axis=1, keepdims=True) + EPS
    sim = stacked @ stacked.T
    np.fill_diagonal(sim, -1)
    out = probs.copy()
    for i, s in enumerate(bars):
        near = [j for j in np.argsort(-sim[i])[:neighbours] if sim[i, j] >= similarity]
        if not near:
            continue
        acc = probs[s:s + beats_per_bar].copy()
        for j in near:
            acc += sim[i, j] * probs[bars[j]:bars[j] + beats_per_bar]
        out[s:s + beats_per_bar] = acc / (1 + sim[i, near].sum())
    return out


def viterbi(logp: np.ndarray, change_cost: float = CHANGE_COST) -> np.ndarray:
    """Best class per step when staying is free and every change costs change_cost."""
    steps, k = logp.shape
    score = logp[0].copy()
    back = np.zeros((steps, k), dtype=np.int32)
    for t in range(1, steps):
        best = int(np.argmax(score))
        move = score[best] - change_cost
        stay = score >= move
        back[t] = np.where(stay, np.arange(k), best)
        score = np.where(stay, score, move) + logp[t]
    path = np.empty(steps, dtype=np.int32)
    path[-1] = int(np.argmax(score))
    for t in range(steps - 1, 0, -1):
        path[t - 1] = back[t, path[t]]
    return path


def pattern_prior(path: np.ndarray, logp: np.ndarray, bars: list[int], beats_per_bar: int,
                  weight: float = PATTERN_PRIOR, change_cost: float = CHANGE_COST, rounds: int = 2) -> np.ndarray:
    """Let each bar take the bar pattern (chords per beat) that scores best:
    evidence - change_cost * changes + weight * log(how many bars have that pattern)."""
    path = path.copy()
    bars = [s for s in bars if 0 <= s and s + beats_per_bar <= len(path)]
    for _ in range(rounds):
        patterns = [tuple(path[s:s + beats_per_bar]) for s in bars]
        count = Counter(patterns)
        common = {p for p, c in count.items() if c >= 2}
        for s, own in zip(bars, patterns):
            before = [path[s - 1]] if s > 0 else []
            after = [path[s + beats_per_bar]] if s + beats_per_bar < len(path) else []

            def score(p):
                seq = before + list(p) + after
                changes = sum(a != b for a, b in zip(seq, seq[1:]))
                return logp[np.arange(s, s + beats_per_bar), p].sum() - change_cost * changes + weight * np.log(count[p])

            path[s:s + beats_per_bar] = max(common | {own}, key=score)
    return path


def decode(post: Posteriors, bounds: np.ndarray, downbeats: np.ndarray, beats_per_bar: int,
           parse) -> tuple[list[ChordLabel | None], np.ndarray]:
    """Chord and confidence for each beat segment [bounds[i], bounds[i+1]).

    parse maps a Harte label to a ChordLabel (None for no chord)."""
    if len(bounds) < 2:
        return [], np.zeros(0)
    probs = beat_probs(post.tag, bounds, post.hop)
    starts = bounds[:-1]
    bar_starts = sorted({int(np.argmin(np.abs(starts - d))) for d in downbeats}) if len(downbeats) else []
    probs = bar_smooth(probs, bar_starts, beats_per_bar)
    logp = np.log(probs + EPS)
    path = pattern_prior(viterbi(logp), logp, bar_starts, beats_per_bar)
    confidence = probs[np.arange(len(path)), path]

    labels: list[ChordLabel | None] = [None] * len(path)
    i = 0
    while i < len(path):  # one label per run of equal classes, so the bass is judged over the whole chord
        j = i
        while j + 1 < len(path) and path[j + 1] == path[i]:
            j += 1
        chord = parse(post.classes[path[i]])
        if chord is not None:
            chord = _with_bass(chord, post, bounds[i], bounds[j + 1])
        labels[i:j + 1] = [chord] * (j + 1 - i)
        i = j + 1
    return labels, confidence


def _with_bass(chord: ChordLabel, post: Posteriors, start: float, end: float) -> ChordLabel:
    n = len(post.bass)
    lo = min(int(start / post.hop), n - 1)
    hi = max(min(int(end / post.hop), n), lo + 1)
    probs = np.exp(np.log(post.bass[lo:hi] + EPS).mean(0))
    bass = int(np.argmax(probs))
    if (bass < 12 and bass != chord.root and bass in chord.pitch_classes
            and probs[bass] >= INVERSION_RATIO * probs[chord.root]):
        return ChordLabel(chord.root, chord.quality, bass)
    return chord
