"""Compare engine output on real recordings with reference chord charts.

    python -m engine.realtest AUDIO_DIR [--backend=native|crema] [--download]

AUDIO_DIR holds <id>.m4a files named after the ids in tests/real_songs.json
(--download fetches them from YouTube with yt-dlp). Audio never goes into git.

Metrics (Easy level, sounding pitch):
- coverage: share of the song's chord time whose chord is in the reference set
- found:    share of reference chords that the engine reports for >= 3 % of the time
- key:      exact key match, or "rel" when the relative key was chosen
"""

from __future__ import annotations

import collections
import json
import os
import subprocess
import sys
from pathlib import Path

from .analyze import analyze_file

REF_PATH = Path(__file__).resolve().parent.parent / "tests" / "real_songs.json"
PCS = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}
MINOR_FAMILY = {"min", "min7", "m7b5", "dim"}


def easy(root: str | None, quality: str | None) -> tuple[int, str] | None:
    if root is None:
        return None
    return PCS[root], "min" if quality in MINOR_FAMILY else "maj"


def parse_ref(chord: str) -> tuple[int, str]:
    minor = chord.endswith("m")
    return PCS[chord[:-1] if minor else chord], "min" if minor else "maj"


def compare(analysis: dict, ref: dict) -> dict:
    ref_set = {parse_ref(c) for c in ref["chords"]}
    dur: collections.Counter = collections.Counter()
    for c in analysis["chords"]:
        e = easy(c["root"], c["quality"])
        if e:
            dur[e] += c["end"] - c["start"]
    total = sum(dur.values()) or 1.0
    coverage = sum(d for e, d in dur.items() if e in ref_set) / total
    found = sum(1 for r in ref_set if dur.get(r, 0) / total >= 0.03) / len(ref_set)

    tonic_s, mode = ref["key"].split()
    k = analysis["key"]
    key_ok = "?"
    if k:
        t, m = PCS[k["tonic"]], k["mode"]
        rt = PCS[tonic_s]
        if (t, m) == (rt, mode):
            key_ok = "yes"
        elif (m, mode) == ("minor", "major") and t == (rt + 9) % 12 or (m, mode) == ("major", "minor") and t == (rt + 3) % 12:
            key_ok = "rel"
        else:
            key_ok = "no"
    return {"coverage": coverage, "found": found, "key": key_ok, "n_chords": len(analysis["chords"])}


def download(audio_dir: Path, refs: dict) -> None:
    for sid, ref in refs.items():
        if sid.startswith("_") or (audio_dir / f"{sid}.m4a").exists():
            continue
        subprocess.run(
            [sys.executable, "-m", "yt_dlp", "-q", "--no-warnings", "--no-playlist", "-x", "--audio-format", "m4a",
             "-o", str(audio_dir / f"{sid}.%(ext)s"), f"ytsearch1:{ref['query']}"],
            check=True,
        )


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    backend = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--backend=")), "native")
    audio_dir = Path(args[0])
    refs = {k: v for k, v in json.loads(REF_PATH.read_text()).items() if not k.startswith("_")}
    if "--download" in sys.argv:
        download(audio_dir, refs)

    print(f"backend: {backend}")
    print(f"{'song':<12}{'coverage':>10}{'found':>8}{'key':>6}{'segs':>6}   top chords (Easy)")
    rows = []
    for sid, ref in refs.items():
        path = audio_dir / f"{sid}.m4a"
        if not path.exists():
            continue
        analysis = analyze_file(str(path), backend=backend)
        r = compare(analysis, ref)
        rows.append(r)
        dur: collections.Counter = collections.Counter()
        for c in analysis["chords"]:
            if c["root"]:
                dur[c["root"] + ("m" if c["quality"] in MINOR_FAMILY else "")] += c["end"] - c["start"]
        top = " ".join(l for l, _ in dur.most_common(5))
        print(f"{sid:<12}{r['coverage']:>10.0%}{r['found']:>8.0%}{r['key']:>6}{r['n_chords']:>6}   {top}   (ref: {' '.join(ref['chords'])})")
        out = audio_dir / backend
        out.mkdir(exist_ok=True)
        (out / f"{sid}.json").write_text(json.dumps(analysis))
    if rows:
        cov = sum(r["coverage"] for r in rows) / len(rows)
        fnd = sum(r["found"] for r in rows) / len(rows)
        keys = sum(r["key"] == "yes" for r in rows)
        print(f"{'MEAN':<12}{cov:>10.0%}{fnd:>8.0%}{keys:>4}/{len(rows)}")


if __name__ == "__main__":
    main()
