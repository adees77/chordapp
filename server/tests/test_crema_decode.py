"""Beat-level decoding of CREMA probabilities (engine/crema_decode.py) on made-up posteriors."""

import numpy as np

from engine.crema_backend import parse_harte
from engine.crema_decode import Posteriors, decode, viterbi

CLASSES = ["B:min", "G:maj", "C:maj", "N"]
HOP = 0.5  # one frame per beat


def posteriors(rows: list[dict], bass: list[dict] | None = None) -> Posteriors:
    tag = np.full((len(rows), len(CLASSES)), 0.01)
    for i, row in enumerate(rows):
        for label, p in row.items():
            tag[i, CLASSES.index(label)] = p
    b = np.full((len(rows), 13), 0.01)
    for i, row in enumerate(bass or [{}] * len(rows)):  # default: no bass information
        for pc, p in row.items():
            b[i, pc] = p
    return Posteriors(tag / tag.sum(1, keepdims=True), b / b.sum(1, keepdims=True), CLASSES, HOP)


def run(post: Posteriors, beats_per_bar: int = 4):
    n = len(post.tag)
    bounds = np.arange(n + 1) * HOP
    downbeats = bounds[:-1:beats_per_bar]
    labels, _ = decode(post, bounds, downbeats, beats_per_bar, parse_harte)
    return [c.name() if c else "N" for c in labels]


def test_one_beat_chord_in_a_loop_survives_even_where_it_is_faint():
    # Bm Bm Bm G for 16 bars; in bars 4-8 the G barely beats Bm (a quiet intro).
    rows = []
    for bar in range(16):
        g = {"G:maj": 0.36, "B:min": 0.34} if 4 <= bar <= 8 else {"G:maj": 0.8, "B:min": 0.1}
        rows += [{"B:min": 0.8}] * 3 + [g]
    names = run(posteriors(rows))
    assert names == ["Bm", "Bm", "Bm", "G"] * 16


def test_faint_loop_bars_follow_the_pattern_of_the_rest():
    # Here the G even loses to Bm in bars 2-6: those bars only resemble each other, and the
    # bar-pattern prior brings them in line with the 11 clear bars.
    rows = []
    for bar in range(16):
        g = {"G:maj": 0.3, "B:min": 0.4} if 2 <= bar <= 6 else {"G:maj": 0.8, "B:min": 0.1}
        rows += [{"B:min": 0.8}] * 3 + [g]
    assert run(posteriors(rows)) == ["Bm", "Bm", "Bm", "G"] * 16


def test_held_chord_is_not_split_by_weak_noise():
    rows = [{"C:maj": 0.8, "G:maj": 0.1}] * 32
    rows[13] = {"C:maj": 0.4, "G:maj": 0.45}  # one beat where G is slightly ahead
    assert set(run(posteriors(rows))) == {"C"}


def test_real_change_in_a_varied_song_is_kept():
    rows = [{"C:maj": 0.8}] * 8 + [{"G:maj": 0.8}] * 8 + [{"B:min": 0.8}] * 4 + [{"C:maj": 0.8}] * 12
    assert run(posteriors(rows)) == ["C"] * 8 + ["G"] * 8 + ["Bm"] * 4 + ["C"] * 12


def test_inversion_only_when_the_bass_clearly_wins():
    rows = [{"B:min": 0.9}] * 8
    close = run(posteriors(rows, [{11: 0.35, 6: 0.37}] * 8))  # F# barely louder than B
    clear = run(posteriors(rows, [{11: 0.1, 6: 0.6}] * 8))
    assert set(close) == {"Bm"}
    assert set(clear) == {"Bm/F#"}


def test_viterbi_change_cost():
    logp = np.log(np.array([[0.9, 0.1]] * 3 + [[0.4, 0.6]] + [[0.9, 0.1]] * 3))
    assert list(viterbi(logp, change_cost=0.3)) == [0] * 7  # 1-beat blip worth 0.41 < 2 changes
    assert list(viterbi(logp, change_cost=0.1)) == [0, 0, 0, 1, 0, 0, 0]
