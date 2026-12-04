"""Post-processing (docs/CHORD_ENGINE.md, section 4): segments, key, cleanup, slash bass, loops."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, replace

import numpy as np

from .theory import ChordLabel, NOTE_NAMES, QUALITY_INTERVALS

MAJOR = (0, 2, 4, 5, 7, 9, 11)
MINOR = (0, 2, 3, 5, 7, 8, 10)
KK_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KK_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])


@dataclass
class Segment:
    start: float
    end: float
    chord: ChordLabel | None
    confidence: float
    first_beat: int  # index of the first beat-segment it covers
    n_beats: int


@dataclass
class Key:
    tonic: int
    mode: str  # "major" | "minor"
    confidence: float

    @property
    def scale(self) -> set[int]:
        steps = MAJOR if self.mode == "major" else MINOR
        return {(self.tonic + s) % 12 for s in steps}

    def to_dict(self) -> dict:
        return {"tonic": NOTE_NAMES[self.tonic], "mode": self.mode, "confidence": round(self.confidence, 3)}


def to_segments(times: np.ndarray, labels: list[ChordLabel | None], confidence: np.ndarray) -> list[Segment]:
    segs: list[Segment] = []
    for i, label in enumerate(labels):
        if segs and segs[-1].chord == label:
            s = segs[-1]
            s.end = float(times[i + 1])
            s.confidence = (s.confidence * s.n_beats + float(confidence[i])) / (s.n_beats + 1)
            s.n_beats += 1
        else:
            segs.append(Segment(float(times[i]), float(times[i + 1]), label, float(confidence[i]), i, 1))
    return segs


def merge_equal(segs: list[Segment]) -> list[Segment]:
    out: list[Segment] = []
    for s in segs:
        if out and out[-1].chord == s.chord:
            last = out[-1]
            total = last.n_beats + s.n_beats
            last.confidence = (last.confidence * last.n_beats + s.confidence * s.n_beats) / total
            last.end = s.end
            last.n_beats = total
        else:
            out.append(replace(s))
    return out


def estimate_key(segs: list[Segment]) -> Key | None:
    hist = np.zeros(12)
    for s in segs:
        if s.chord is None:
            continue
        dur = s.end - s.start
        for pc in s.chord.pitch_classes:
            hist[pc] += dur
        hist[s.chord.root] += 0.5 * dur
    if hist.sum() == 0:
        return None
    scored = []
    for tonic in range(12):
        rotated = np.roll(hist, -tonic)
        scored.append((np.corrcoef(rotated, KK_MAJOR)[0, 1], tonic, "major"))
        scored.append((np.corrcoef(rotated, KK_MINOR)[0, 1], tonic, "minor"))
    scored.sort(reverse=True)
    (best, tonic, mode), (second, _, _) = scored[0], scored[1]

    # Relative keys (C major / A minor) share all notes, so profiles barely separate
    # them. Decide by where the music rests: tonic chord time, first and last chord.
    rel_tonic, rel_mode = ((tonic + 9) % 12, "minor") if mode == "major" else ((tonic + 3) % 12, "major")
    rel_score = next(sc for sc, t, m in scored if t == rel_tonic and m == rel_mode)
    if best - rel_score < 0.15 and _tonic_evidence(segs, rel_tonic, rel_mode) > _tonic_evidence(segs, tonic, mode):
        tonic, mode, best = rel_tonic, rel_mode, rel_score
        second = scored[0][0] if scored[0][1:] != (tonic, mode) else scored[1][0]
    return Key(tonic, mode, float(abs(best - second)))


def _tonic_evidence(segs: list[Segment], tonic: int, mode: str) -> float:
    quality = "maj" if mode == "major" else "min"
    chords = [s for s in segs if s.chord is not None]
    if not chords:
        return 0.0

    def is_tonic(s: Segment) -> bool:
        return s.chord.root == tonic and (s.chord.quality == quality or s.chord.quality.startswith(quality[:3]))

    total = sum(s.end - s.start for s in chords)
    evidence = sum(s.end - s.start for s in chords if is_tonic(s)) / total
    evidence += 0.3 * is_tonic(chords[0]) + 0.2 * is_tonic(chords[-1])
    return evidence


def key_cleanup(segs: list[Segment], key: Key, max_beats: int = 1, min_conf: float = 0.5) -> list[Segment]:
    """Replace short, unsure, out-of-key chords with the closest diatonic chord."""
    scale = key.scale
    out = []
    for s in segs:
        c = s.chord
        if c and s.n_beats <= max_beats and s.confidence < min_conf and not set(c.pitch_classes) <= scale:
            best = _closest_diatonic(c, scale)
            if best:
                s = replace(s, chord=best)
        out.append(s)
    return merge_equal(out)


def _closest_diatonic(c: ChordLabel, scale: set[int]) -> ChordLabel | None:
    best, best_overlap = None, -1
    for root in scale:
        for q in ("maj", "min"):
            cand = ChordLabel(root, q)
            if not set(cand.pitch_classes) <= scale:
                continue
            overlap = len(set(cand.pitch_classes) & set(c.pitch_classes))
            if overlap > best_overlap:
                best, best_overlap = cand, overlap
    return best


def add_slash_bass(segs: list[Segment], beat_bass: np.ndarray, ratio: float = 1.6) -> list[Segment]:
    """Mark C/E-style inversions when the bass clearly holds the 3rd or 5th."""
    out = []
    for s in segs:
        c = s.chord
        if c is not None:
            b = beat_bass[:, s.first_beat : s.first_beat + s.n_beats].mean(axis=1)
            top = int(np.argmax(b))
            iv = (top - c.root) % 12
            chord_ivs = QUALITY_INTERVALS[c.quality]
            if top != c.root and iv in chord_ivs[1:3] and b[top] > ratio * b[c.root]:
                s = replace(s, chord=ChordLabel(c.root, c.quality, top))
        out.append(s)
    return out


def downbeats_from_changes(segs: list[Segment], beats: np.ndarray, beats_per_bar: int = 4) -> np.ndarray:
    """Guess bar starts from harmony: chords usually change on the first beat of a bar."""
    if len(beats) < beats_per_bar:
        return beats[:1]
    votes = np.zeros(beats_per_bar)
    for s in segs[1:]:
        beat_idx = s.first_beat - 1  # beat-segment i starts at beats[i-1] (segment 0 is the lead-in)
        if beat_idx >= 0:
            votes[beat_idx % beats_per_bar] += s.end - s.start
    phase = int(np.argmax(votes))
    return beats[phase::beats_per_bar]


def detect_loop(segs: list[Segment], downbeats: np.ndarray, min_coverage: float = 0.5) -> dict | None:
    """Find the repeating bar pattern (hip-hop loops, pop verses). docs/CHORD_ENGINE.md, step 7."""
    if len(downbeats) < 4:
        return None
    bars: list[str] = []
    for a, b in zip(downbeats[:-1], downbeats[1:]):
        weights: Counter[str] = Counter()
        for s in segs:
            overlap = min(b, s.end) - max(a, s.start)
            if overlap > 0:
                weights[s.chord.name() if s.chord else "N"] += overlap
        bars.append(weights.most_common(1)[0][0] if weights else "N")

    best = None
    for length in (1, 2, 4, 8):
        if len(bars) < 2 * length:
            break
        for offset in range(length):
            chunks = [tuple(bars[i : i + length]) for i in range(offset, len(bars) - length + 1, length)]
            pattern, count = Counter(chunks).most_common(1)[0]
            coverage = count * length / len(bars)
            if "N" in pattern:
                continue
            if best is None or coverage > best["coverage"] + 0.05:
                best = {"chords": list(pattern), "bars": length, "coverage": round(coverage, 3)}
    if best is None or best["coverage"] < min_coverage:
        return None
    # Collapse a pattern that repeats inside itself (Am F Am F -> Am F).
    ch = best["chords"]
    for size in (1, 2, 4):
        if size < len(ch) and len(ch) % size == 0 and ch == ch[:size] * (len(ch) // size):
            ch = ch[:size]
            best["bars"] = size
            break
    # Start the loop where the song starts (Am F C G, not F C G Am).
    first = next((s.chord.name() for s in segs if s.chord and s.chord.name() in ch), None)
    if first is not None:
        i = ch.index(first)
        ch = ch[i:] + ch[:i]
    best["chords"] = ch
    return best
