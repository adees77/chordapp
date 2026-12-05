import { type EngineAnalysis, type Song, songFromAnalysis } from '@/song/model';

import { ensureSession, supabase } from './supabase';

export type RequestResult =
  | { status: 'ready'; used: number; limit: number | null }
  | { status: 'queued' | 'running'; jobId: string; used: number; limit: number | null }
  | { status: 'limit'; used: number; limit: number; resetsAt: string };

export interface JobState {
  status: 'queued' | 'running' | 'done' | 'failed';
  stage: string;
  progress: number;
  error: string | null;
}

export class BackendError extends Error {}

function client() {
  if (!supabase) throw new BackendError('The server is not set up in this build.');
  return supabase;
}

/** Checks the cache and the weekly limit on the server, and queues an analysis if needed. */
export async function requestAnalysis(videoId: string): Promise<RequestResult> {
  const db = client();
  await ensureSession(db);
  const { data, error } = await db.rpc('request_analysis', { p_video_id: videoId });
  if (error) {
    if (error.code === '54000') throw new BackendError('You have 3 songs in progress. Wait for one to finish.');
    throw new BackendError(error.message);
  }
  const r = data as { status: string; job_id?: string; used: number; limit: number | null; resets_at: string };
  if (r.status === 'limit') return { status: 'limit', used: r.used, limit: r.limit ?? 3, resetsAt: r.resets_at };
  if (r.status === 'ready') return { status: 'ready', used: r.used, limit: r.limit };
  return { status: r.status as 'queued' | 'running', jobId: r.job_id!, used: r.used, limit: r.limit };
}

export async function getJob(jobId: string): Promise<JobState> {
  const { data, error } = await client().from('jobs').select('status,stage,progress,error').eq('id', jobId).single();
  if (error) throw new BackendError(error.message);
  return data as JobState;
}

export async function fetchSong(videoId: string): Promise<Song> {
  const db = client();
  const [song, analysis] = await Promise.all([
    db.from('songs').select('title,artist').eq('video_id', videoId).single(),
    db.from('analyses').select('data').eq('video_id', videoId).single(),
  ]);
  if (song.error || analysis.error) throw new BackendError((song.error ?? analysis.error)!.message);
  return songFromAnalysis(
    { id: videoId, youtubeId: videoId, title: song.data.title ?? 'Untitled', artist: song.data.artist ?? '' },
    analysis.data.data as EngineAnalysis,
  );
}
