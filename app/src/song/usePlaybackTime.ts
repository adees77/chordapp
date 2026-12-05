import { type RefObject, useEffect, useRef, useState } from 'react';

import type { YouTubePlayerHandle } from '@/components/player/types';

const POLL_MS = 120;

/**
 * Dev-only: on web, `?clock=1` replaces the player with a wall clock so the chart
 * can be checked in browsers that cannot play the embedded video.
 */
const FAKE_CLOCK =
  __DEV__ && typeof window !== 'undefined' && typeof window.location?.search === 'string' && window.location.search.includes('clock=1');

/**
 * Current playback time, polled from the player and extrapolated between polls
 * so chords change on time even though the bridge to the player is asynchronous.
 */
export function usePlaybackTime(player: RefObject<YouTubePlayerHandle | null>, playing: boolean, rate: number) {
  const [time, setTime] = useState(0);
  const anchor = useRef({ t: 0, at: 0 });

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const t = FAKE_CLOCK ? fakeNow(playing, rate) : ((await player.current?.getCurrentTime()) ?? 0);
      if (!alive) return;
      anchor.current = { t, at: Date.now() };
      setTime(t);
    };
    poll();
    if (!playing) return () => void (alive = false);

    const pollId = setInterval(poll, POLL_MS);
    const tickId = setInterval(() => {
      const { t, at } = anchor.current;
      setTime(t + ((Date.now() - at) / 1000) * rate);
    }, 40);
    return () => {
      alive = false;
      clearInterval(pollId);
      clearInterval(tickId);
    };
  }, [player, playing, rate]);

  return time;
}

let fake = { t: 0, at: 0, running: false };
function fakeNow(playing: boolean, rate: number): number {
  const now = Date.now();
  const t = fake.running ? fake.t + ((now - fake.at) / 1000) * rate : fake.t;
  fake = { t, at: now, running: playing };
  return t;
}

/** Dev-only: moves the `?clock=1` wall clock when the user seeks (no-op otherwise). */
export function seekFakeClock(t: number): void {
  if (FAKE_CLOCK) fake = { ...fake, t, at: Date.now() };
}
