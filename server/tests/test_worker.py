"""Worker logic with fakes: no network, no database, no engine."""

from pathlib import Path

from worker.fetch import PermanentError, TransientError, classify, song_meta
from worker.run import process_job


class FakeApi:
    def __init__(self):
        self.calls = []

    def progress(self, job_id, stage, progress):
        self.calls.append(("progress", stage, progress))

    def complete(self, job_id, song, data, engine, model_version):
        self.calls.append(("complete", song, data, engine, model_version))

    def fail(self, job_id, error, retry):
        self.calls.append(("fail", error, retry))


class FakeFetcher:
    def __init__(self, info=None, error=None):
        self._info = info or {"id": "abcdefghijk", "title": "Artist - Song (Official Video)", "duration": 200}
        self.error = error
        self.downloaded: list[Path] = []

    def fetch(self, video_id, out_dir, on_progress=None):
        if self.error:
            raise self.error
        if on_progress:
            on_progress(0.5)
        path = out_dir / "audio.m4a"
        path.write_bytes(b"fake")
        self.downloaded.append(path)
        return self._info, path


JOB = {"id": "j1", "video_id": "abcdefghijk", "attempts": 1}


def test_success_stores_result_and_deletes_audio():
    api, fetcher = FakeApi(), FakeFetcher()
    state = process_job(JOB, api, fetcher, lambda path: {"engine": "crema-0.2+beat_this", "duration": 199.5, "chords": []})
    assert state == "done"
    kind, song, data, engine, version = api.calls[-1]
    assert kind == "complete" and engine == "crema-0.2+beat_this" and version == "v1"
    assert song == {"title": "Song", "artist": "Artist", "duration": 200, "thumb_url": "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"}
    assert not fetcher.downloaded[0].exists()
    progress = [c[2] for c in api.calls if c[0] == "progress"]
    assert progress == sorted(progress)


def test_permanent_error_fails_without_retry():
    api = FakeApi()
    state = process_job(JOB, api, FakeFetcher(error=PermanentError("This video is private.")), lambda p: {})
    assert state == "failed"
    assert api.calls[-1] == ("fail", "This video is private.", False)


def test_transient_error_retries_then_gives_up():
    api = FakeApi()
    assert process_job(JOB, api, FakeFetcher(error=TransientError("HTTP 429")), lambda p: {}) == "retry"
    assert api.calls[-1] == ("fail", "HTTP 429", True)
    last = {**JOB, "attempts": 3}
    assert process_job(last, api, FakeFetcher(error=TransientError("HTTP 429")), lambda p: {}) == "failed"
    assert api.calls[-1][2] is False and "try again later" in api.calls[-1][1]


def test_engine_crash_is_retried_and_audio_still_deleted():
    api, fetcher = FakeApi(), FakeFetcher()

    def boom(path):
        raise ValueError("bad audio")

    assert process_job(JOB, api, fetcher, boom) == "retry"
    assert not fetcher.downloaded[0].exists()


def test_classify():
    assert isinstance(classify("ERROR: [youtube] x: Private video. Sign in if you've been granted access"), PermanentError)
    assert isinstance(classify("ERROR: [youtube] x: Video unavailable"), PermanentError)
    assert isinstance(classify("ERROR: [youtube] x: Sign in to confirm you're not a bot"), TransientError)
    assert isinstance(classify("HTTP Error 429: Too Many Requests"), TransientError)


def test_song_meta():
    m = song_meta({"id": "x" * 11, "track": "Circles", "artist": "Post Malone", "title": "whatever", "duration": 215})
    assert (m.title, m.artist) == ("Circles", "Post Malone")
    m = song_meta({"id": "x" * 11, "title": "Coldplay - Viva La Vida (Official Video)", "channel": "Coldplay"})
    assert (m.title, m.artist) == ("Viva La Vida", "Coldplay")
    m = song_meta({"id": "x" * 11, "title": "Perfect [Official Music Video]", "channel": "Ed Sheeran - Topic"})
    assert (m.title, m.artist) == ("Perfect", "Ed Sheeran")
    m = song_meta({"id": "x" * 11, "title": "Wonderwall", "uploader": "OasisVEVO"})
    assert (m.title, m.artist) == ("Wonderwall", "Oasis")
    m = song_meta({"id": "x" * 11, "title": "Ed_Sheeran – Perfect ( Lyrics )", "channel": "Some Lyrics Channel"})
    assert (m.title, m.artist) == ("Perfect", "Ed Sheeran")
