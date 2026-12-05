import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import type { PlayerState, YouTubePlayerHandle } from '@/components/player/types';

import { type Clock, STOPPED, applyPoll, clockTime, pollAfterSeek } from './clock';

const POLL_MS = 250;
const TICK_MS = 40;
/** After our own play/seek, a "paused" from the player within this time is not the user pausing. */
const OWN_COMMAND_MS = 3000;

/**
 * Dev-only: on web, `?clock=1` runs the clock from Play/Pause alone, without waiting for the
 * player, so the chart can be checked in browsers that cannot play the embedded video.
 */
const FAKE_CLOCK =
  __DEV__ && typeof window !== 'undefined' && typeof window.location?.search === 'string' && window.location.search.includes('clock=1');

export interface Playback {
  /** Song time for React (updated every 40 ms while playing). */
  time: number;
  /** For native animations: they run from the clock and restart only when it changes. */
  clock: Clock;
  /** What the user asked for (the Play/Pause button). */
  playing: boolean;
  rate: number;
  setPlaying: (playing: boolean) => void;
  setRate: (rate: number) => void;
  seek: (t: number) => void;
  /** The current time, read on demand (for taps on the track). */
  now: () => number;
  /** Feed the player's own state reports here. */
  onPlayerState: (state: PlayerState) => void;
}

/**
 * Play/pause, speed, seeking and the song clock in one place.
 * - The clock runs only while the player really plays, so it never races ahead while YouTube loads.
 * - A seek moves the clock at once (paused or not); the player's stale reports right after it are ignored.
 * - Polls correct the clock only when it drifts by more than 0.12 s, so animations stay undisturbed.
 */
export function usePlayback(player: RefObject<YouTubePlayerHandle | null>, duration: number): Playback {
  const [playing, setPlayingState] = useState(false);
  const [rate, setRateState] = useState(1);
  const [clock, setClock] = useState<Clock>(STOPPED);
  const [time, setTime] = useState(0);

  const clockRef = useRef<Clock>(STOPPED);
  const seekTarget = useRef<{ t: number; at: number } | null>(null);
  const ownCommandAt = useRef(0);
  const durationRef = useRef(duration);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  const commit = useCallback((c: Clock) => {
    clockRef.current = c;
    setClock(c);
    setTime(clockTime(c, Date.now()));
  }, []);

  /** Read the player's time once and fold it into the clock. */
  const sync = useCallback(async () => {
    if (FAKE_CLOCK) return;
    const sent = Date.now();
    const t = await player.current?.getCurrentTime();
    if (t == null) return;
    const got = Date.now();
    const c = clockRef.current;
    if (seekTarget.current) {
      if (pollAfterSeek(seekTarget.current, c, t, got) === 'ignore') return;
      seekTarget.current = null;
    }
    const next = applyPoll(c, t, sent, got);
    if (next !== c) commit(next);
  }, [player, commit]);

  // React time, while the clock runs.
  useEffect(() => {
    if (!clock.running) return;
    const id = setInterval(() => setTime(clockTime(clockRef.current, Date.now())), TICK_MS);
    return () => clearInterval(id);
  }, [clock.running]);

  // Keep the clock honest while playing.
  useEffect(() => {
    if (!clock.running || FAKE_CLOCK) return;
    const id = setInterval(sync, POLL_MS);
    return () => clearInterval(id);
  }, [clock.running, sync]);

  const run = useCallback(
    (running: boolean) => {
      const c = clockRef.current;
      if (c.running === running) return;
      const now = Date.now();
      commit({ ...c, t: Math.min(clockTime(c, now), durationRef.current), at: now, running });
    },
    [commit],
  );

  const seek = useCallback(
    (target: number) => {
      const t = Math.min(Math.max(target, 0), durationRef.current);
      const now = Date.now();
      ownCommandAt.current = now;
      seekTarget.current = { t, at: now };
      commit({ ...clockRef.current, t, at: now });
      player.current?.seekTo(t);
    },
    [player, commit],
  );

  const setPlaying = useCallback(
    (p: boolean) => {
      ownCommandAt.current = Date.now();
      if (p && clockTime(clockRef.current, Date.now()) >= durationRef.current - 0.3) seek(0); // replay from the start
      setPlayingState(p);
      if (FAKE_CLOCK) run(p);
    },
    [run, seek],
  );

  const setRate = useCallback(
    (r: number) => {
      const c = clockRef.current;
      const now = Date.now();
      commit({ ...c, t: clockTime(c, now), at: now, rate: r });
      setRateState(r);
    },
    [commit],
  );

  const onPlayerState = useCallback(
    (state: PlayerState) => {
      if (state === 'playing') setPlayingState(true); // also when started from the video itself
      if (state === 'ended') setPlayingState(false);
      if (state === 'paused' && Date.now() - ownCommandAt.current > OWN_COMMAND_MS) setPlayingState(false);
      if (FAKE_CLOCK) return;
      run(state === 'playing');
      sync();
    },
    [run, sync],
  );

  const now = useCallback(() => clockTime(clockRef.current, Date.now()), []);

  return { time, clock, playing, rate, setPlaying, setRate, seek, now, onPlayerState };
}
