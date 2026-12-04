"""Synthetic songs with known chords, for automatic quality checks.

Each song is rendered from a chord progression with a strummed pad, a bass line,
optional drums, an optional out-of-chord melody and an optional 808-style bass,
so the ground truth is exact and no copyrighted audio is needed.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import soundfile as sf

from .theory import QUALITY_INTERVALS, ChordLabel

SR = 22050
NOTE_INDEX = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}
SUFFIXES = {"": "maj", "m": "min", "7": "7", "maj7": "maj7", "m7": "min7", "sus2": "sus2", "sus4": "sus4", "dim": "dim", "aug": "aug", "m7b5": "m7b5"}


def parse(label: str) -> ChordLabel:
    root = label[:2] if len(label) > 1 and label[1] in "#b" else label[:1]
    rest = label[len(root):]
    bass = None
    if "/" in rest:
        rest, b = rest.split("/")
        bass = NOTE_INDEX[b]
    return ChordLabel(NOTE_INDEX[root], SUFFIXES[rest], bass)


@dataclass
class Song:
    name: str
    progression: list[str]  # one chord per entry
    beats_per_chord: int = 4
    bpm: float = 100.0
    repeats: int = 3
    drums: bool = True
    melody: bool = False
    style: str = "band"  # "band" (strummed pad + bass) | "beat" (soft pad + 808, hip-hop)
    seed: int = 0
    tuning_cents: float = 0.0
    tags: list[str] = field(default_factory=list)


def midi_hz(m: float, cents: float = 0.0) -> float:
    return 440.0 * 2 ** ((m - 69 + cents / 100) / 12)


def tone(freq: float, dur: float, harmonics: int = 8, decay: float = 3.0, rolloff: float = 1.3) -> np.ndarray:
    t = np.arange(int(dur * SR)) / SR
    out = np.zeros_like(t)
    for k in range(1, harmonics + 1):
        if freq * k > SR / 2:
            break
        out += np.sin(2 * np.pi * freq * k * t) / k**rolloff
    env = np.minimum(1.0, t / 0.008) * np.exp(-decay * t)
    return out * env


def render(song: Song) -> tuple[np.ndarray, list[tuple[float, float, str]]]:
    rng = np.random.default_rng(song.seed)
    beat = 60.0 / song.bpm
    chords = [parse(c) for c in song.progression] * song.repeats
    total = len(chords) * song.beats_per_chord * beat + 1.0
    mix = np.zeros(int(total * SR))
    ref: list[tuple[float, float, str]] = []

    def add(sig: np.ndarray, at: float, gain: float) -> None:
        i = int(at * SR)
        j = min(len(mix), i + len(sig))
        mix[i:j] += gain * sig[: j - i]

    for ci, chord in enumerate(chords):
        start = ci * song.beats_per_chord * beat
        end = (ci + 1) * song.beats_per_chord * beat
        ref.append((round(start, 6), round(end, 6), chord.harte()))
        ivs = QUALITY_INTERVALS[chord.quality]
        voicing = [48 + chord.root + iv for iv in ivs] + [60 + chord.root + iv for iv in ivs[1:]]
        bass_pc = chord.bass if chord.bass is not None else chord.root
        for b in range(song.beats_per_chord):
            t0 = start + b * beat
            if song.style == "band":
                for n, m in enumerate(voicing):  # strum: strings a few ms apart
                    add(tone(midi_hz(m, song.tuning_cents), beat * 1.2, decay=2.5), t0 + n * 0.012, 0.12)
                add(tone(midi_hz(36 + bass_pc, song.tuning_cents), beat, harmonics=4, decay=3.0), t0, 0.35)
            elif b == 0:
                for m in voicing:  # soft sustained pad
                    add(tone(midi_hz(m + 12, song.tuning_cents), song.beats_per_chord * beat, harmonics=4, decay=0.4), t0, 0.06)
                add(tone(midi_hz(24 + bass_pc + 12 * (bass_pc < 4), song.tuning_cents), song.beats_per_chord * beat * 0.9, harmonics=2, decay=0.8), t0, 0.6)
        if song.melody:
            for k in range(song.beats_per_chord * 2):  # eighth-note melody incl. passing notes
                m = 72 + chord.root + int(rng.choice([0, 2, 4, 5, 7, 9, 11]))
                add(tone(midi_hz(m, song.tuning_cents), beat / 2, harmonics=3, decay=4.0), start + k * beat / 2, 0.1)

    if song.drums:
        n_beats = int(len(chords) * song.beats_per_chord)
        for b in range(n_beats):
            t0 = b * beat
            if b % 2 == 0:  # kick
                t = np.arange(int(0.25 * SR)) / SR
                kick = np.sin(2 * np.pi * (50 + 60 * np.exp(-30 * t)) * t) * np.exp(-12 * t)
                add(kick, t0, 0.7)
            else:  # snare
                snare = rng.standard_normal(int(0.18 * SR)) * np.exp(-20 * np.arange(int(0.18 * SR)) / SR)
                add(snare, t0, 0.25)
            for h in range(2):  # hi-hats on eighths
                hat = rng.standard_normal(int(0.04 * SR)) * np.exp(-90 * np.arange(int(0.04 * SR)) / SR)
                add(np.diff(hat, prepend=0), t0 + h * beat / 2, 0.12)

    mix += 0.003 * rng.standard_normal(len(mix))
    mix /= np.max(np.abs(mix)) + 1e-9
    return (0.9 * mix).astype(np.float32), ref


def write(song: Song, path: str) -> list[tuple[float, float, str]]:
    audio, ref = render(song)
    sf.write(path, audio, SR)
    return ref


# Reference set used by tests and `python -m engine.evaluate`.
TEST_SONGS: list[Song] = [
    Song("pop-C", ["C", "G", "Am", "F"], tags=["pop"]),
    Song("pop-Eb-melody", ["Eb", "Bb", "Cm", "Ab"], bpm=92, melody=True, seed=1, tags=["pop"]),
    Song("minor-ballad", ["Am", "F", "C", "G", "Am", "Dm", "E", "Am"], bpm=76, drums=False, tags=["pop"]),
    Song("rock-D-fast", ["D", "A", "G", "D", "Bm", "G", "A", "A"], beats_per_chord=2, bpm=140, tags=["rock"]),
    Song("jazzy-sevenths", ["Dm7", "G7", "Cmaj7", "Am7"], bpm=88, tags=["sevenths"]),
    Song("sus-and-slash", ["G", "D/F#", "Em", "Csus2", "C", "Dsus4", "D", "G"], beats_per_chord=2, bpm=90, tags=["pop"]),
    Song("detuned-F", ["F", "C", "Dm", "Bb"], bpm=104, tuning_cents=-30, tags=["pop"]),
    Song("trap-loop-Am", ["Am", "F", "C", "G"], bpm=70, style="beat", repeats=4, tags=["hiphop"]),
    Song("trap-loop-Cm", ["Cm", "Ab", "Eb", "Bb"], bpm=74, style="beat", melody=True, seed=2, repeats=4, tags=["hiphop"]),
    Song("rnb-sevenths", ["Fmaj7", "Em7", "Dm7", "Cmaj7"], bpm=82, style="beat", repeats=3, tags=["sevenths", "hiphop"]),
]
