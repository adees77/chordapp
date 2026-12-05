"""Database API (supabase/migrations) against a running Supabase.

Runs only when SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are set, e.g. locally:
    supabase start && eval "$(supabase status -o env | sed 's/^/export SUPABASE_/;s/SUPABASE_API_URL/SUPABASE_URL/')"
Never point this at production: it creates users and jobs.
"""

import os
import uuid

import pytest
import requests

URL = os.environ.get("SUPABASE_URL")
ANON = os.environ.get("SUPABASE_ANON_KEY")
SERVICE = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
pytestmark = pytest.mark.skipif(not (URL and ANON and SERVICE), reason="no Supabase configured")


def vid() -> str:
    return uuid.uuid4().hex[:11]


def anon_user() -> dict:
    r = requests.post(f"{URL}/auth/v1/signup", headers={"apikey": ANON}, json={}, timeout=10)
    r.raise_for_status()
    return {"apikey": ANON, "Authorization": f"Bearer {r.json()['access_token']}"}


SERVICE_H = {"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}"}


def rpc(headers, name, body):
    return requests.post(f"{URL}/rest/v1/rpc/{name}", headers=headers, json=body, timeout=10)


def get(headers, path):
    r = requests.get(f"{URL}/rest/v1/{path}", headers=headers, timeout=10)
    r.raise_for_status()
    return r.json()


def drain_queue():
    """Fail every leftover job so claim_job() returns ours."""
    while (rows := rpc(SERVICE_H, "claim_job", {}).json()):
        rpc(SERVICE_H, "fail_job", {"p_job_id": rows[0]["id"], "p_error": "test cleanup", "p_retry": False})


def test_full_flow_cache_and_shared_job(weekly_limit):
    weekly_limit(3)
    drain_queue()
    alice, bob = anon_user(), anon_user()
    v = vid()
    a = rpc(alice, "request_analysis", {"p_video_id": v}).json()
    assert a["status"] == "queued" and a["used"] == 1 and a["limit"] == 3
    b = rpc(bob, "request_analysis", {"p_video_id": v}).json()
    assert b["job_id"] == a["job_id"]  # second user joins the same job

    job = rpc(SERVICE_H, "claim_job", {}).json()[0]
    assert job["id"] == a["job_id"] and job["status"] == "running" and job["attempts"] == 1
    assert rpc(SERVICE_H, "claim_job", {}).json() == []  # locked
    rpc(SERVICE_H, "job_progress", {"p_job_id": job["id"], "p_stage": "analysing", "p_progress": 40}).raise_for_status()
    seen = get(alice, f"jobs?id=eq.{job['id']}&select=status,stage,progress")[0]
    assert seen == {"status": "running", "stage": "analysing", "progress": 40}

    r = rpc(SERVICE_H, "complete_job", {"p_job_id": job["id"], "p_song": {"title": "T", "artist": "A", "duration": 100},
                                        "p_data": {"chords": []}, "p_engine": "test", "p_model_version": "v1"})
    r.raise_for_status()
    assert get(alice, f"analyses?video_id=eq.{v}&select=data")[0]["data"] == {"chords": []}
    assert get(bob, f"songs?video_id=eq.{v}&select=title")[0]["title"] == "T"
    # Cached now: a third user gets it right away.
    assert rpc(anon_user(), "request_analysis", {"p_video_id": v}).json()["status"] == "ready"


@pytest.fixture
def weekly_limit():
    """Sets settings.free_weekly_limit for one test and restores it afterwards."""
    url = f"{URL}/rest/v1/settings?id=eq.true"
    old = requests.get(url, headers=SERVICE_H, timeout=10).json()[0]["free_weekly_limit"]

    def set_limit(value):
        requests.patch(url, headers=SERVICE_H, json={"free_weekly_limit": value}, timeout=10).raise_for_status()

    yield set_limit
    set_limit(old)


def test_no_limit_when_setting_is_null(weekly_limit):
    weekly_limit(None)
    user = anon_user()
    for _ in range(5):
        r = rpc(user, "request_analysis", {"p_video_id": vid()}).json()
        assert r["status"] != "limit" and r["limit"] is None
        drain_queue()  # stay under the 3-songs-in-progress guard


def test_clients_cannot_read_or_change_settings():
    user = anon_user()
    assert requests.get(f"{URL}/rest/v1/settings", headers=user, timeout=10).json() == []
    r = requests.patch(f"{URL}/rest/v1/settings?id=eq.true", headers=user, json={"free_weekly_limit": None}, timeout=10)
    assert r.status_code in (401, 403) or r.text in ("", "[]")


def test_weekly_limit_and_reopen_is_free(weekly_limit):
    weekly_limit(3)
    user = anon_user()
    videos = [vid() for _ in range(3)]
    for v in videos:
        assert rpc(user, "request_analysis", {"p_video_id": v}).json()["status"] in ("queued", "running")
    blocked = rpc(user, "request_analysis", {"p_video_id": vid()}).json()
    assert blocked["status"] == "limit" and blocked["used"] == 3 and "resets_at" in blocked
    again = rpc(user, "request_analysis", {"p_video_id": videos[0]}).json()
    assert again["status"] != "limit" and again["used"] == 3
    drain_queue()


def test_failed_job_refunds_usage_and_retry_requeues():
    drain_queue()
    user = anon_user()
    v = vid()
    job_id = rpc(user, "request_analysis", {"p_video_id": v}).json()["job_id"]
    job = rpc(SERVICE_H, "claim_job", {}).json()[0]
    assert job["id"] == job_id
    rpc(SERVICE_H, "fail_job", {"p_job_id": job_id, "p_error": "429", "p_retry": True}).raise_for_status()
    assert get(user, f"jobs?id=eq.{job_id}&select=status")[0]["status"] == "queued"
    assert len(get(user, "usage?select=video_id")) == 1
    rpc(SERVICE_H, "claim_job", {}).raise_for_status()
    rpc(SERVICE_H, "fail_job", {"p_job_id": job_id, "p_error": "This video is private.", "p_retry": False}).raise_for_status()
    row = get(user, f"jobs?id=eq.{job_id}&select=status,error")[0]
    assert row == {"status": "failed", "error": "This video is private."}
    assert get(user, "usage?select=video_id") == []  # refunded


def test_clients_cannot_use_worker_api_or_write_results():
    user = anon_user()
    assert rpc(user, "claim_job", {}).status_code in (401, 403, 404)
    assert rpc(user, "complete_job", {"p_job_id": str(uuid.uuid4()), "p_song": {}, "p_data": {}, "p_engine": "x",
                                      "p_model_version": "x"}).status_code in (401, 403, 404)
    r = requests.post(f"{URL}/rest/v1/analyses", headers=user, json={"video_id": vid(), "data": {}, "engine": "x",
                                                                     "model_version": "x"}, timeout=10)
    assert r.status_code in (401, 403)
    r = requests.patch(f"{URL}/rest/v1/profiles?id=neq.00000000-0000-0000-0000-000000000000", headers=user,
                       json={"is_premium": True}, timeout=10)
    assert r.status_code in (401, 403) or r.text in ("", "[]")
    assert rpc(user, "request_analysis", {"p_video_id": "bad id!"}).status_code == 400
    # Anonymous key without a session cannot request analyses.
    assert rpc({"apikey": ANON}, "request_analysis", {"p_video_id": vid()}).status_code in (401, 403, 404)
