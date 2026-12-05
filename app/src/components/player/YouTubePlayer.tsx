import { forwardRef, useImperativeHandle, useRef } from 'react';
import YoutubeIframe, { type YoutubeIframeRef } from 'react-native-youtube-iframe';

import type { YouTubePlayerHandle, YouTubePlayerProps } from './types';

/**
 * Official YouTube IFrame player inside a WebView (iOS / Android).
 * Rules we respect (YouTube API ToS): never covered, at least 200x200, no background play.
 */
export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer(
  { videoId, height, playing, rate, muted, onReady, onPlayingChange },
  ref,
) {
  const inner = useRef<YoutubeIframeRef>(null);

  useImperativeHandle(ref, () => ({
    getCurrentTime: async () => (await inner.current?.getCurrentTime()) ?? 0,
    seekTo: (s) => inner.current?.seekTo(s, true),
  }));

  return (
    <YoutubeIframe
      ref={inner}
      videoId={videoId}
      height={height}
      play={playing}
      playbackRate={rate}
      mute={muted}
      onReady={onReady}
      initialPlayerParams={{ modestbranding: true, rel: false }}
      onChangeState={(state: string) => {
        if (state === 'playing') onPlayingChange?.(true);
        if (state === 'paused' || state === 'ended') onPlayingChange?.(false);
      }}
    />
  );
});
