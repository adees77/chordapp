import { forwardRef, useEffect, useId, useImperativeHandle, useRef } from 'react';

import type { YouTubePlayerHandle, YouTubePlayerProps } from './types';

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
export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer(
  { videoId, height, playing, rate, muted, onReady, onPlayingChange },
  ref,
) {
  const elementId = `yt-${useId().replace(/:/g, '')}`;
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const callbacks = useRef({ onReady, onPlayingChange });
  callbacks.current = { onReady, onPlayingChange };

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
        playerVars: { modestbranding: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: () => {
            ready.current = true;
            callbacks.current.onReady?.();
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) callbacks.current.onPlayingChange?.(true);
            if (e.data === 2 || e.data === 0) callbacks.current.onPlayingChange?.(false);
          },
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
});
