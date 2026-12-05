"""CREMA chord backend (McFee & Bello, ISMIR 2017; ISC licence, weights included).

CREMA needs an older TensorFlow/Keras stack, so it runs in its own virtualenv and
we call it as a subprocess. It returns frame-level probabilities; crema_decode turns them
into one chord per beat, which then goes through the same post-processing as the native
recogniser.
"""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
import threading
from pathlib import Path

import numpy as np

from .crema_decode import Posteriors
from .theory import NOTE_NAMES, ChordLabel

SERVER_DIR = Path(__file__).resolve().parent.parent
CREMA_PYTHON = Path(os.environ.get("CREMA_PYTHON", SERVER_DIR / ".venv-crema" / "bin" / "python"))

# CREMA (Harte) qualities -> our vocabulary.
QUALITY_MAP = {
    "maj": "maj",
    "min": "min",
    "7": "7",
    "maj7": "maj7",
    "min7": "min7",
    "dim": "dim",
    "aug": "aug",
    "sus2": "sus2",
    "sus4": "sus4",
    "hdim7": "m7b5",
    "dim7": "dim",
    "minmaj7": "min",
    "maj6": "maj",
    "min6": "min",
    "9": "7",
    "maj9": "maj7",
    "min9": "min7",
}
DEGREE_SEMITONES = {"1": 0, "b2": 1, "2": 2, "b3": 3, "3": 4, "4": 5, "b5": 6, "5": 7, "#5": 8, "b6": 8, "6": 9, "b7": 10, "7": 11}
ROOTS = {**{n: i for i, n in enumerate(NOTE_NAMES)}, "Db": 1, "Eb": 3, "Gb": 6, "Ab": 8, "Bb": 10, "Cb": 11, "Fb": 4, "E#": 5, "B#": 0}


def available() -> bool:
    return CREMA_PYTHON.exists()


def parse_harte(label: str) -> ChordLabel | None:
    if label in ("N", "X"):
        return None
    root_s, _, rest = label.partition(":")
    quality_s, _, bass_s = (rest or "maj").partition("/")
    quality = QUALITY_MAP.get(quality_s)
    if quality is None or root_s not in ROOTS:
        return None
    root = ROOTS[root_s]
    bass = (root + DEGREE_SEMITONES[bass_s]) % 12 if bass_s in DEGREE_SEMITONES else None
    return ChordLabel(root, quality, bass if bass != root else None)


class CremaServer:
    """A long-lived CREMA process (crema_runner.py --serve): the model loads once."""

    def __init__(self):
        self.proc = subprocess.Popen(
            [str(CREMA_PYTHON), str(SERVER_DIR / "engine" / "crema_runner.py"), "--serve"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1,
        )
        self.lock = threading.Lock()
        if not json.loads(self._readline()).get("ready"):
            raise RuntimeError("CREMA server did not start")

    def _readline(self) -> str:
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError(f"CREMA server exited (code {self.proc.poll()})")
        return line

    def alive(self) -> bool:
        return self.proc.poll() is None

    def run(self, path: str) -> Posteriors:
        with self.lock, tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "crema.npz"
            self.proc.stdin.write(json.dumps({"path": str(path), "out": str(out)}) + "\n")
            self.proc.stdin.flush()
            reply = json.loads(self._readline())
            if not reply.get("ok"):
                raise RuntimeError(f"CREMA failed: {reply.get('error')}")
            with np.load(out) as z:
                return Posteriors(z["chord_tag"], z["chord_bass"], [str(c) for c in z["classes"]], float(z["hop"]))


_server: CremaServer | None = None
_server_lock = threading.Lock()


def server() -> CremaServer:
    """The shared CREMA process, started on first use and restarted if it died."""
    global _server
    with _server_lock:
        if _server is None or not _server.alive():
            _server = CremaServer()
        return _server


def run(path: str) -> Posteriors:
    srv = server()
    try:
        return srv.run(path)
    except RuntimeError:
        if srv.alive():
            raise
        return server().run(path)  # the process crashed: one retry in a fresh one
