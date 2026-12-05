"""Thin client for the worker RPCs in supabase/migrations (PostgREST, service role key)."""

from __future__ import annotations

from typing import Any, Protocol

import requests


class JobApi(Protocol):
    def claim(self) -> dict | None: ...
    def progress(self, job_id: str, stage: str, progress: int) -> None: ...
    def complete(self, job_id: str, song: dict, data: dict, engine: str, model_version: str) -> None: ...
    def fail(self, job_id: str, error: str, retry: bool) -> None: ...


class SupabaseJobApi:
    def __init__(self, url: str, service_key: str, max_attempts: int = 3, timeout: float = 30):
        self.base = url.rstrip("/") + "/rest/v1/rpc/"
        self.max_attempts = max_attempts
        self.timeout = timeout
        self.session = requests.Session()
        self.session.headers.update({
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
        })

    def _rpc(self, name: str, body: dict[str, Any]) -> Any:
        r = self.session.post(self.base + name, json=body, timeout=self.timeout)
        if r.status_code >= 400:
            raise RuntimeError(f"{name}: HTTP {r.status_code} {r.text[:300]}")
        return r.json() if r.content else None

    def claim(self) -> dict | None:
        rows = self._rpc("claim_job", {"p_max_attempts": self.max_attempts})
        return rows[0] if rows else None

    def progress(self, job_id: str, stage: str, progress: int) -> None:
        self._rpc("job_progress", {"p_job_id": job_id, "p_stage": stage, "p_progress": progress})

    def complete(self, job_id: str, song: dict, data: dict, engine: str, model_version: str) -> None:
        self._rpc("complete_job", {
            "p_job_id": job_id, "p_song": song, "p_data": data, "p_engine": engine, "p_model_version": model_version,
        })

    def fail(self, job_id: str, error: str, retry: bool) -> None:
        self._rpc("fail_job", {"p_job_id": job_id, "p_error": error, "p_retry": retry})
