"""Runs inside the CREMA environment (.venv-crema, Python 3.10 + TensorFlow 2.13).

Kept dependency-free from the rest of the engine so it can run in that older stack:

    .venv-crema/bin/python engine/crema_runner.py song.m4a chords.json
"""

import json
import os
import subprocess
import sys

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")

import numpy as np  # noqa: E402

SR = 44100


def decode(path: str) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def main() -> None:
    from crema.models.chord import ChordModel  # noqa: PLC0415

    y = decode(sys.argv[1])
    ann = ChordModel().predict(y=y, sr=SR)
    out = [
        {"start": float(o.time), "end": float(o.time + o.duration), "label": o.value, "confidence": float(o.confidence or 0)}
        for o in ann.data
    ]
    # TensorFlow prints progress to stdout, so the result goes to a file.
    with open(sys.argv[2], "w") as f:
        json.dump(out, f)


if __name__ == "__main__":
    main()
