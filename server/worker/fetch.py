"""Audio fetching with yt-dlp. The file lives only in a temp dir for the length of one job."""

from __future__ import annotations

import itertools
import re
import time
from dataclasses import dataclass
from pathlib import Path


class PermanentError(Exception):
    """The video can never be analysed (unavailable, private, too long...). Message is user-facing."""


class TransientError(Exception):
    """Worth retrying later, maybe through another proxy (network, rate limit, bot check)."""


@dataclass
class SongMeta:
    title: str | None
    artist: str | None
    duration: float | None
    thumb_url: str

    def to_json(self) -> dict:
        return {"title": self.title, "artist": self.artist, "duration": self.duration, "thumb_url": self.thumb_url}


# yt-dlp error text -> user-facing message. Anything not listed is treated as transient.
PERMANENT_PATTERNS = [
    (r"private video", "This video is private."),
    (r"members-only|join this channel", "This video is for channel members only."),
    (r"confirm your age|age-restricted|inappropriate for some users", "This video is age-restricted."),
    (r"live event|is live|premieres in", "Live streams and premieres can't be analysed."),
    (r"copyright|removed|terminated|no longer available|video unavailable|does not exist", "This video is unavailable."),
    (r"not available in your country|blocked it in your country", "This video is not available."),
]


def classify(message: str) -> Exception:
    low = message.lower()
    # "Sign in to confirm you're not a bot" is a datacenter-IP block: retry via another proxy.
    if "not a bot" not in low:
        for pattern, text in PERMANENT_PATTERNS:
            if re.search(pattern, low):
                return PermanentError(text)
    return TransientError(message.strip()[:300])


_SUFFIXES = re.compile(r"\s*[\(\[]\s*(official|lyric|lyrics|lyric video|audio|video|music video|hd|4k|visualizer|official music video|official video|official audio)[^\)\]]*[\)\]]", re.I)


def song_meta(info: dict) -> SongMeta:
    """Title and artist from yt-dlp info. YouTube Music fields first, then "Artist - Title"."""
    vid = info.get("id", "")
    title = info.get("track") or None
    artist = info.get("artist") or (info.get("artists") or [None])[0] or None
    raw = (info.get("title") or "").strip()
    if not title:
        clean = _SUFFIXES.sub("", raw).strip()
        parts = re.split(r"\s+[-–—]\s+", clean, maxsplit=1)
        if len(parts) == 2 and not artist:
            artist, title = (s.strip() for s in parts)
            artist = artist.replace("_", " ")
        else:
            title = clean or raw or None
    if not artist:
        uploader = (info.get("channel") or info.get("uploader") or "").strip()
        uploader = re.sub(r"\s*-\s*Topic$|VEVO$", "", uploader).strip()
        artist = uploader or None
    if artist and "," in artist and info.get("artists"):
        artist = info["artists"][0]
    return SongMeta(title=title, artist=artist, duration=info.get("duration"), thumb_url=f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg")


# Smallest audio first: Opus ~50 kbps (format 249) is 3x smaller than the default ~130 kbps
# and gave the same chord accuracy on the real-song set (docs/CHORD_ENGINE.md). Smaller
# files download faster and cost less through per-GB residential proxies.
AUDIO_FORMAT = "249/250/bestaudio[abr<=96]/bestaudio/best"


class YtDlpFetcher:
    def __init__(self, proxies: list[str] | None = None, max_duration: float = 600):
        self.max_duration = max_duration
        self._proxies = itertools.cycle(proxies or [None])

    def _opts(self, **extra) -> dict:
        opts = {"quiet": True, "no_warnings": True, "noprogress": True, "noplaylist": True, "socket_timeout": 30, "retries": 2}
        proxy = next(self._proxies)
        if proxy:
            opts["proxy"] = proxy
        opts.update(extra)
        return opts

    def fetch(self, video_id: str, out_dir: Path, on_progress=None) -> tuple[dict, Path]:
        """Metadata check and audio download in one yt-dlp session (one page fetch, not two).

        on_progress(fraction) is called during the download, at most twice a second.
        """
        import yt_dlp  # noqa: PLC0415

        last = [0.0]

        def hook(d: dict) -> None:
            total = d.get("total_bytes") or d.get("total_bytes_estimate")
            if on_progress and d.get("status") == "downloading" and total and time.monotonic() - last[0] > 0.5:
                last[0] = time.monotonic()
                on_progress(min(d.get("downloaded_bytes", 0) / total, 1.0))

        opts = self._opts(format=AUDIO_FORMAT, outtmpl=str(out_dir / "audio.%(ext)s"), progress_hooks=[hook])
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False)
                self.check(info)
                ydl.process_ie_result(info, download=True)
        except yt_dlp.utils.DownloadError as e:
            raise classify(str(e)) from e
        files = [p for p in out_dir.glob("audio.*") if not p.name.endswith(".part")]
        if not files:
            raise TransientError("download produced no file")
        return info, files[0]

    def check(self, info: dict) -> None:
        if info.get("is_live") or info.get("live_status") in ("is_live", "is_upcoming"):
            raise PermanentError("Live streams and premieres can't be analysed.")
        duration = info.get("duration") or 0
        if duration > self.max_duration:
            raise PermanentError(f"This video is too long (the limit is {int(self.max_duration // 60)} minutes).")
