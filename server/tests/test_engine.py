"""Engine quality gates on synthetic songs with known chords (docs/CHORD_ENGINE.md, section 5)."""

import numpy as np
import pytest

from engine.evaluate import run
from engine.synth import TEST_SONGS
from engine.theory import ChordLabel, build_vocabulary, note_profile


@pytest.fixture(scope="module")
def results():
    return {song.name: (analysis, score) for song, analysis, score in run(TEST_SONGS)}


def test_easy_level_accuracy(results):
    for name, (_, score) in results.items():
        assert score["majmin"] >= 0.80, f"{name}: majmin {score['majmin']:.3f}"
    assert np.mean([s["majmin"] for _, s in results.values()]) >= 0.93


def test_sevenths_accuracy(results):
    assert np.mean([s["sevenths"] for _, s in results.values()]) >= 0.90


def test_segmentation_is_clean(results):
    assert np.mean([s["seg"] for _, s in results.values()]) >= 0.90


def test_triads_are_not_reported_as_sevenths(results):
    analysis, _ = results["pop-C"]
    labels = {c["label"] for c in analysis["chords"]}
    assert labels <= {"C", "G", "Am", "F", "N"}


@pytest.mark.parametrize(
    "name,tonic,mode",
    [("pop-C", "C", "major"), ("minor-ballad", "A", "minor"), ("trap-loop-Am", "A", "minor"), ("trap-loop-Cm", "C", "minor"), ("detuned-F", "F", "major")],
)
def test_key(results, name, tonic, mode):
    key = results[name][0]["key"]
    assert (key["tonic"], key["mode"]) == (tonic, mode)


def test_hiphop_loop(results):
    loop = results["trap-loop-Am"][0]["loop"]
    assert loop is not None and loop["chords"] == ["Am", "F", "C", "G"]


def test_detuned_recording_is_corrected(results):
    assert results["detuned-F"][0]["tuningCents"] == pytest.approx(-30, abs=8)


def test_note_profile_contains_overtones():
    v = note_profile(4)  # E: overtones B (3rd harmonic) and G# (5th harmonic)
    assert v[4] > v[11] > v[8] > 0


def test_vocabulary_size():
    vocab = build_vocabulary()
    assert vocab.n_states == 12 * 10 + 1
    assert ChordLabel(9, "min7").name() == "Am7"
    assert ChordLabel(2, "maj", 6).harte() == "D:maj/3"
