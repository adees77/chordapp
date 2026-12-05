import { forwardRef, memo, useEffect, useId, useImperativeHandle, useRef } from 'react';

import type { PlayerState, YouTubePlayerHandle, YouTubePlayerProps } from './types';

/* YT.PlayerState codes. */
const STATES: Record<number, PlayerState> = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering' };

/* Minimal typing of the YouTube IFrame API we use. */
interface YTPlayer {
  getCurrentTime(): number;
  seekTo(s: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  setPlaybackRate(r: number): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: string, opts: object) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  apiPromise ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return apiPromise;
}

/** Web build (used for development previews): the official IFrame API without a WebView. */
export const YouTubePlayer = memo(forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer(
  { videoId, height, playing, rate, muted, onReady, onStateChange },
  ref,
) {
  const elementId = `yt-${useId().replace(/:/g, '')}`;
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  // Latest props for the player's own callbacks (it is created once per video).
  const latest = useRef({ onReady, onStateChange, playing, rate, muted });
  useEffect(() => {
    latest.current = { onReady, onStateChange, playing, rate, muted };
  });

  useImperativeHandle(ref, () => ({
    getCurrentTime: async () => (ready.current ? player.current?.getCurrentTime() ?? 0 : 0),
    seekTo: (s) => player.current?.seekTo(s, true),
  }));

  useEffect(() => {
    let cancelled = false;
    loadApi().then(() => {
      if (cancelled || !window.YT) return;
      player.current = new window.YT.Player(elementId, {
        videoId,
        width: '100%',
        height: String(height),
        playerVars: { controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: () => {
            ready.current = true;
            // Apply what was asked for before the player was ready (e.g. Play pressed early).
            const { playing: play, rate: r, muted: m } = latest.current;
            player.current?.setPlaybackRate(r);
            if (m) player.current?.mute();
            if (play) player.current?.playVideo();
            latest.current.onReady?.();
          },
          onStateChange: (e: { data: number }) => latest.current.onStateChange?.(STATES[e.data] ?? 'idle'),
        },
      });
    });
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
      ready.current = false;
    };
  }, [videoId, elementId, height]);

  useEffect(() => {
    if (!ready.current) return;
    if (playing) player.current?.playVideo();
    else player.current?.pauseVideo();
  }, [playing]);

  useEffect(() => {
    if (ready.current) player.current?.setPlaybackRate(rate);
  }, [rate]);

  useEffect(() => {
    if (!ready.current) return;
    if (muted) player.current?.mute();
    else player.current?.unMute();
  }, [muted]);

  return (
    <div style={{ width: '100%', height }}>
      <div id={elementId} />
    </div>
  );
}));
