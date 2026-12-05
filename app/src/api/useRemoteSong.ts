import { useCallback, useEffect, useState } from 'react';

import type { Song } from '@/song/model';

import { BackendError, fetchSong, getJob, requestAnalysis } from './analysis';

export type RemoteSongState =
  | { kind: 'loading' }
  | { kind: 'analysing'; stage: string; progress: number }
  | { kind: 'ready'; song: Song }
  | { kind: 'limit'; limit: number; resetsAt: string }
  | { kind: 'error'; message: string };

const POLL_MS = 1500;

/** Requests the analysis of a YouTube video and follows the job until the chords are ready. */
export function useRemoteSong(videoId: string): { state: RemoteSongState; retry: () => void } {
  const [state, setState] = useState<RemoteSongState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const set = (s: RemoteSongState) => {
      if (!cancelled) setState(s);
    };
    const fail = (e: unknown) =>
      set({ kind: 'error', message: e instanceof BackendError ? e.message : "Can't reach the server. Check your connection." });

    const finish = () => fetchSong(videoId).then((song) => set({ kind: 'ready', song }), fail);

    const poll = (jobId: string) => {
      getJob(jobId).then((job) => {
        if (cancelled) return;
        if (job.status === 'done') return finish();
        if (job.status === 'failed') return set({ kind: 'error', message: job.error ?? 'Analysis failed.' });
        set({ kind: 'analysing', stage: job.stage, progress: job.progress });
        timer = setTimeout(() => poll(jobId), POLL_MS);
      }, fail);
    };

    set({ kind: 'loading' });
    requestAnalysis(videoId).then((r) => {
      if (r.status === 'limit') return set({ kind: 'limit', limit: r.limit, resetsAt: r.resetsAt });
      if (r.status === 'ready') return finish();
      set({ kind: 'analysing', stage: 'queued', progress: 0 });
      poll(r.jobId);
    }, fail);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [videoId, attempt]);

  return { state, retry };
}
