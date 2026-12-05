"""One job end to end: metadata, download, analyse, store, delete the audio."""

from __future__ import annotations

import logging
import tempfile
import threading
import time
from collections.abc import Callable
from pathlib import Path

from .api import JobApi
from .fetch import PermanentError, TransientError, song_meta

log = logging.getLogger("worker")

MODEL_VERSION = "v2"  # v2: beat-level CREMA decoding (engine/crema_decode.py)

# Progress the app shows: fetching 5-28 (download), analysing 30-95 (time based, the engine has no callbacks).
TYPICAL_ANALYSIS_SECONDS = 8.0


def process_job(job: dict, api: JobApi, fetcher, analyze: Callable[[str], dict], max_attempts: int = 3) -> str:
    """Returns the final state: "done", "retry" or "failed"."""
    job_id, video_id = job["id"], job["video_id"]
    try:
        t0 = time.monotonic()
        api.progress(job_id, "fetching", 5)
        with tempfile.TemporaryDirectory(prefix="chordjob-") as tmp:
            info, audio = fetcher.fetch(video_id, Path(tmp), lambda f: _try(api.progress, job_id, "fetching", int(8 + 20 * f)))
            meta = song_meta(info)
            t1 = time.monotonic()
            api.progress(job_id, "analysing", 30)
            result = _with_progress(lambda: analyze(str(audio)), lambda p: api.progress(job_id, "analysing", p))
            t2 = time.monotonic()
        # The temp dir and the audio are gone here: only the analysis is kept.
        if meta.duration is None:
            meta.duration = result.get("duration")
        api.progress(job_id, "saving", 97)
        api.complete(job_id, meta.to_json(), result, result.get("engine", "unknown"), MODEL_VERSION)
        log.info("done %s (%s): fetch %.1fs, analyse %.1fs, total %.1fs", video_id, meta.title, t1 - t0, t2 - t1, time.monotonic() - t0)
        return "done"
    except PermanentError as e:
        log.info("failed %s: %s", video_id, e)
        api.fail(job_id, str(e), retry=False)
        return "failed"
    except Exception as e:  # noqa: BLE001  (transient or a bug: retry, then give up)
        retry = job.get("attempts", 1) < max_attempts
        kind = "transient" if isinstance(e, TransientError) else "error"
        log.warning("%s on %s (attempt %s): %s", kind, video_id, job.get("attempts"), e, exc_info=kind == "error")
        message = str(e) if retry else "We couldn't get the audio for this video. Please try again later."
        api.fail(job_id, message, retry=retry)
        return "retry" if retry else "failed"


def _try(fn, *args) -> None:
    try:
        fn(*args)
    except Exception:  # noqa: BLE001  (progress is best effort)
        log.debug("progress update failed", exc_info=True)


def _with_progress(fn: Callable[[], dict], report: Callable[[int], None], every: float = 1.0) -> dict:
    """Runs fn while reporting a progress that eases from 30 towards 95. Also a heartbeat."""
    out: dict = {}

    def target():
        try:
            out["result"] = fn()
        except BaseException as e:  # noqa: BLE001
            out["error"] = e

    t = threading.Thread(target=target, daemon=True)
    started = time.monotonic()
    t.start()
    while True:
        t.join(every)
        if not t.is_alive():
            break
        frac = (time.monotonic() - started) / TYPICAL_ANALYSIS_SECONDS
        _try(report, int(30 + 65 * (1 - 0.5 ** (frac * 1.5))))
    if "error" in out:
        raise out["error"]
    return out["result"]
