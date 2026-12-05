"""python -m worker   (env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, optional YTDLP_PROXIES, MAX_DURATION)"""

from __future__ import annotations

import argparse
import logging
import os
import time

from .api import SupabaseJobApi
from .fetch import YtDlpFetcher
from .run import process_job


def main() -> None:
    parser = argparse.ArgumentParser(description="Chord analysis worker")
    parser.add_argument("--once", action="store_true", help="process at most one job and exit")
    parser.add_argument("--poll", type=float, default=float(os.environ.get("POLL_SECONDS", 1)))
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    log = logging.getLogger("worker")

    max_attempts = int(os.environ.get("MAX_ATTEMPTS", 3))
    api = SupabaseJobApi(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"], max_attempts=max_attempts)
    proxies = [p.strip() for p in os.environ.get("YTDLP_PROXIES", "").split(",") if p.strip()]
    fetcher = YtDlpFetcher(proxies, max_duration=float(os.environ.get("MAX_DURATION", 600)))

    from engine.analyze import analyze_file, warm_up  # noqa: PLC0415  (heavy import, after config errors)

    started = time.monotonic()
    warm_up()  # models load once here, not on the first user's song
    log.info("models loaded in %.1fs", time.monotonic() - started)

    log.info("worker started (%d proxies)", len(proxies))
    while True:
        try:
            job = api.claim()
        except Exception as e:  # noqa: BLE001  (database briefly unreachable)
            log.warning("claim failed: %s", e)
            job = None
        if job:
            log.info("job %s video %s attempt %s", job["id"], job["video_id"], job["attempts"])
            process_job(job, api, fetcher, analyze_file, max_attempts=max_attempts)
        if args.once:
            return
        if not job:
            time.sleep(args.poll)


if __name__ == "__main__":
    main()
