"""Quality report on the synthetic test set (docs/CHORD_ENGINE.md, section 5).

    python -m engine.evaluate            # all songs
    python -m engine.evaluate trap       # songs whose name contains "trap"
"""

from __future__ import annotations

import os
import sys
import tempfile

import mir_eval
import numpy as np

from .analyze import analyze_file
from .synth import TEST_SONGS, Song, write
from .theory import HARTE, BASS_DEGREE, NOTE_NAMES

METRICS = ("root", "majmin", "sevenths", "seg")


def harte_of(c: dict) -> str:
    if c["root"] is None:
        return "N"
    s = f"{c['root']}:{HARTE[c['quality']]}"
    if c["bass"]:
        s += "/" + BASS_DEGREE[(NOTE_NAMES.index(c["bass"]) - NOTE_NAMES.index(c["root"])) % 12]
    return s


def score(ref: list[tuple[float, float, str]], analysis: dict) -> dict[str, float]:
    ref_iv = np.array([[a, b] for a, b, _ in ref])
    ref_lab = [l for _, _, l in ref]
    est = analysis["chords"]
    est_iv = np.array([[c["start"], c["end"]] for c in est])
    est_lab = [harte_of(c) for c in est]
    est_iv, est_lab = mir_eval.util.adjust_intervals(est_iv, est_lab, ref_iv.min(), ref_iv.max(), "N", "N")
    # Make intervals contiguous and drop empty ones left by clipping and rounding.
    for i in range(1, len(est_iv)):
        est_iv[i, 0] = est_iv[i - 1, 1]
    keep = est_iv[:, 1] > est_iv[:, 0] + 1e-6
    est_iv, est_lab = est_iv[keep], [l for l, k in zip(est_lab, keep) if k]
    scores = mir_eval.chord.evaluate(ref_iv, ref_lab, est_iv, est_lab)
    return {m: float(scores[m]) for m in METRICS}


def run(songs: list[Song], backend: str = "native") -> list[tuple[Song, dict, dict]]:
    out = []
    with tempfile.TemporaryDirectory() as tmp:
        for song in songs:
            path = os.path.join(tmp, f"{song.name}.wav")
            ref = write(song, path)
            analysis = analyze_file(path, backend=backend)
            out.append((song, analysis, score(ref, analysis)))
    return out


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--backend=")]
    backend = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--backend=")), "native")
    needle = args[0] if args else ""
    results = run([s for s in TEST_SONGS if needle in s.name], backend)
    print(f"{'song':<20}" + "".join(f"{m:>10}" for m in METRICS) + "   key      loop")
    for song, analysis, sc in results:
        key = analysis["key"]
        key_s = f"{key['tonic']}{'m' if key['mode'] == 'minor' else ''}" if key else "?"
        loop = " ".join(analysis["loop"]["chords"]) if analysis["loop"] else "-"
        print(f"{song.name:<20}" + "".join(f"{sc[m]:>10.3f}" for m in METRICS) + f"   {key_s:<8} {loop}")
    means = {m: np.mean([sc[m] for _, _, sc in results]) for m in METRICS}
    print(f"{'MEAN':<20}" + "".join(f"{means[m]:>10.3f}" for m in METRICS))


if __name__ == "__main__":
    main()
