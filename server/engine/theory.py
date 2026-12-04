"""Chord vocabulary shared by the recogniser, post-processing and evaluation.

Quality ids match app/src/music/chords.ts so the app can read the output directly.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# Recognised vocabulary (docs/CHORD_ENGINE.md). Extended chords (9, 11, 13) are
# not detected in v1: they rarely change what a guitarist plays.
QUALITY_INTERVALS: dict[str, tuple[int, ...]] = {
    "maj": (0, 4, 7),
    "min": (0, 3, 7),
    "7": (0, 4, 7, 10),
    "maj7": (0, 4, 7, 11),
    "min7": (0, 3, 7, 10),
    "sus2": (0, 2, 7),
    "sus4": (0, 5, 7),
    "dim": (0, 3, 6),
    "aug": (0, 4, 8),
    "m7b5": (0, 3, 6, 10),
}

# Score penalty per quality: simple chords win unless the evidence is clear.
QUALITY_PRIOR: dict[str, float] = {
    "maj": 0.0,
    "min": 0.0,
    "7": 0.035,
    "maj7": 0.035,
    "min7": 0.035,
    "sus2": 0.05,
    "sus4": 0.05,
    "dim": 0.07,
    "aug": 0.08,
    "m7b5": 0.07,
}

HARTE = {
    "maj": "maj",
    "min": "min",
    "7": "7",
    "maj7": "maj7",
    "min7": "min7",
    "sus2": "sus2",
    "sus4": "sus4",
    "dim": "dim",
    "aug": "aug",
    "m7b5": "hdim7",
}

SUFFIX = {
    "maj": "",
    "min": "m",
    "7": "7",
    "maj7": "maj7",
    "min7": "m7",
    "sus2": "sus2",
    "sus4": "sus4",
    "dim": "dim",
    "aug": "aug",
    "m7b5": "m7b5",
}


@dataclass(frozen=True)
class ChordLabel:
    root: int
    quality: str
    bass: int | None = None

    @property
    def pitch_classes(self) -> list[int]:
        return [(self.root + iv) % 12 for iv in QUALITY_INTERVALS[self.quality]]

    def name(self) -> str:
        s = NOTE_NAMES[self.root] + SUFFIX[self.quality]
        if self.bass is not None:
            s += "/" + NOTE_NAMES[self.bass]
        return s

    def harte(self) -> str:
        """Harte syntax for mir_eval; the bass is written as a scale degree (C:maj/3)."""
        s = f"{NOTE_NAMES[self.root]}:{HARTE[self.quality]}"
        if self.bass is not None:
            s += "/" + BASS_DEGREE[(self.bass - self.root) % 12]
        return s


BASS_DEGREE = {0: "1", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4", 6: "b5", 7: "5", 8: "#5", 9: "6", 10: "b7", 11: "7"}


@dataclass(frozen=True)
class Vocabulary:
    """All recognisable chords plus the 'no chord' state (last index)."""

    chords: tuple[ChordLabel, ...]
    templates: np.ndarray  # (n_chords, 12), unit length
    priors: np.ndarray  # (n_chords,)

    @property
    def n_states(self) -> int:
        return len(self.chords) + 1

    @property
    def no_chord(self) -> int:
        return len(self.chords)


HARMONIC_DECAY = 0.6
# Pitch class (relative to the note) of harmonics 1..6: octave, fifth, octave, major third, fifth.
HARMONIC_PCS = (0, 0, 7, 0, 4, 7)


def note_profile(pc: int, decay: float = HARMONIC_DECAY) -> np.ndarray:
    """Chroma of one real note, overtones included.

    Without this, the 3rd harmonic of the chord's third (B over E in C major)
    makes every triad look like a maj7 chord.
    """
    v = np.zeros(12)
    for k, rel in enumerate(HARMONIC_PCS):
        v[(pc + rel) % 12] += decay**k
    return v


def build_vocabulary(
    qualities: tuple[str, ...] = tuple(QUALITY_INTERVALS), decay: float = HARMONIC_DECAY
) -> Vocabulary:
    chords: list[ChordLabel] = []
    templates: list[np.ndarray] = []
    priors: list[float] = []
    for quality in qualities:
        intervals = QUALITY_INTERVALS[quality]
        for root in range(12):
            t = np.zeros(12)
            for i, iv in enumerate(intervals):
                # Root and third define the chord; the fifth is often weak in mixes.
                weight = 1.0 if i < 2 else (0.8 if iv in (6, 7, 8) else 0.9)
                t += weight * note_profile((root + iv) % 12, decay)
            templates.append(t / np.linalg.norm(t))
            chords.append(ChordLabel(root, quality))
            priors.append(QUALITY_PRIOR[quality])
    return Vocabulary(tuple(chords), np.stack(templates), np.array(priors))
