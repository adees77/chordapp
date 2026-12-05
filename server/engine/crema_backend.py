"""CREMA chord backend (McFee & Bello, ISMIR 2017; ISC licence, weights included).

CREMA needs an older TensorFlow/Keras stack, so it runs in its own virtualenv and
we call it as a subprocess. Its frame-level output is mapped to our vocabulary
and then goes through the same beat sync and post-processing as the native recogniser.
"""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
import threading
from pathlib import Path

import numpy as np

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

    def run(self, path: str) -> list[dict]:
        with self.lock, tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "crema.json"
            self.proc.stdin.write(json.dumps({"path": str(path), "out": str(out)}) + "\n")
            self.proc.stdin.flush()
            reply = json.loads(self._readline())
            if not reply.get("ok"):
                raise RuntimeError(f"CREMA failed: {reply.get('error')}")
            return json.loads(out.read_text())


_server: CremaServer | None = None
_server_lock = threading.Lock()


def server() -> CremaServer:
    """The shared CREMA process, started on first use and restarted if it died."""
    global _server
    with _server_lock:
        if _server is None or not _server.alive():
            _server = CremaServer()
        return _server


def run(path: str) -> list[dict]:
    srv = server()
    try:
        return srv.run(path)
    except RuntimeError:
        if srv.alive():
            raise
        return server().run(path)  # the process crashed: one retry in a fresh one


def beat_labels(events: list[dict], bounds: np.ndarray) -> tuple[list[ChordLabel | None], np.ndarray]:
    """For each beat segment [bounds[i], bounds[i+1]) take the CREMA chord that overlaps it most."""
    labels: list[ChordLabel | None] = []
    conf = np.zeros(len(bounds) - 1)
    j = 0
    for i in range(len(bounds) - 1):
        a, b = bounds[i], bounds[i + 1]
        while j < len(events) and events[j]["end"] <= a:
            j += 1
        best, best_overlap, best_conf = None, 0.0, 0.0
        k = j
        while k < len(events) and events[k]["start"] < b:
            overlap = min(b, events[k]["end"]) - max(a, events[k]["start"])
            if overlap > best_overlap:
                best, best_overlap, best_conf = events[k]["label"], overlap, events[k]["confidence"]
            k += 1
        labels.append(parse_harte(best) if best else None)
        conf[i] = best_conf
    return labels, conf
