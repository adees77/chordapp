"""Runs inside the CREMA environment (.venv-crema, Python 3.10 + TensorFlow 2.13).

Kept dependency-free from the rest of the engine so it can run in that older stack.

    .venv-crema/bin/python engine/crema_runner.py song.m4a post.npz   # one file
    .venv-crema/bin/python engine/crema_runner.py --serve            # many files

Output: CREMA's frame-level probabilities, not its decoded chords. CREMA's own decoder
smooths away one-beat chords (a Bm-Bm-Bm-G bar comes out as Bm); engine/crema_decode.py
decodes them per beat instead. The .npz holds chord_tag (frames x classes), chord_bass
(frames x 13), classes and hop (seconds per frame).

Loading TensorFlow and the model takes ~10 s, predicting a song ~1 s, so a long-running
worker uses --serve: one JSON request per line on stdin ({"path", "out"}), one JSON reply
per line ({"ok": true} or {"ok": false, "error"}) on stdout.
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


def predict(model, path: str, out_path: str) -> None:
    out = {k: v[0] if v.ndim == 3 else v for k, v in model.outputs(y=decode(path), sr=SR).items()}
    tag = model.pump["chord_tag"]  # class names and hop
    np.savez(
        out_path,
        chord_tag=out["chord_tag"].astype(np.float32),
        chord_bass=out["chord_bass"].astype(np.float32),
        classes=np.array(tag.encoder.classes_),
        hop=np.float64(tag.hop_length / tag.sr),
    )


def serve() -> None:
    # TensorFlow prints progress bars to stdout: keep a private copy of stdout for the
    # protocol and send everything else written to fd 1 to stderr.
    proto = os.fdopen(os.dup(1), "w", buffering=1)
    os.dup2(2, 1)
    from crema.models.chord import ChordModel  # noqa: PLC0415

    model = ChordModel()
    proto.write(json.dumps({"ready": True}) + "\n")
    for line in sys.stdin:
        try:
            req = json.loads(line)
            predict(model, req["path"], req["out"])
            proto.write(json.dumps({"ok": True}) + "\n")
        except Exception as e:  # noqa: BLE001
            proto.write(json.dumps({"ok": False, "error": str(e)[:500]}) + "\n")


def main() -> None:
    if sys.argv[1] == "--serve":
        return serve()
    from crema.models.chord import ChordModel  # noqa: PLC0415

    predict(ChordModel(), sys.argv[1], sys.argv[2])


if __name__ == "__main__":
    main()
