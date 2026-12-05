import { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import YoutubeIframe, { type YoutubeIframeRef } from 'react-native-youtube-iframe';

import type { PlayerState, YouTubePlayerHandle, YouTubePlayerProps } from './types';

const STATES: Record<string, PlayerState> = { playing: 'playing', paused: 'paused', buffering: 'buffering', ended: 'ended' };
/** If Play hasn't started the video by then, iOS blocked it: start muted and unmute once it plays. */
const KICK_MS = 1200;

/**
 * Official YouTube IFrame player inside a WebView (iOS / Android). Our own transport drives it:
 * YouTube's controls are hidden and the video ignores taps. Never covered, no background play.
 *
 * iOS may refuse to start a video with sound that wasn't tapped inside the WebView. So when
 * Play doesn't take within KICK_MS, it plays muted (always allowed) and unmutes as soon as it runs.
 */
export const YouTubePlayer = memo(forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer(
  { videoId, height, playing, rate, muted, onReady, onStateChange },
  ref,
) {
  const inner = useRef<YoutubeIframeRef>(null);
  const state = useRef<PlayerState>('idle');
  const [kick, setKick] = useState(false); // muted start in progress
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(false); // drops `play` for one render so it is sent again

  useImperativeHandle(ref, () => ({
    getCurrentTime: async () => (await inner.current?.getCurrentTime()) ?? 0,
    seekTo: (s) => inner.current?.seekTo(s, true),
  }));

  useEffect(() => {
    if (!playing) {
      setKick(false);
      return;
    }
    const id = setTimeout(() => {
      if (state.current === 'playing' || state.current === 'buffering') return;
      setKick(true);
      setRetry(true);
    }, KICK_MS);
    return () => clearTimeout(id);
  }, [playing]);

  useEffect(() => {
    if (retry) setRetry(false);
  }, [retry]);

  return (
    <View pointerEvents="none" style={{ height }}>
      {error && (
        <Text style={{ position: 'absolute', zIndex: 1, left: 8, right: 8, top: 8, color: '#FF8A8D', fontSize: 12 }}>
          Player error: {error}
        </Text>
      )}
      <YoutubeIframe
        ref={inner}
        videoId={videoId}
        height={height}
        play={playing && !retry}
        playbackRate={rate}
        mute={muted || kick}
        onReady={onReady}
        onError={(e?: string) => setError(e ?? 'unmapped code (153 = embed configuration)')}
        initialPlayerParams={{ controls: false, modestbranding: true, rel: false, preventFullScreen: true, iv_load_policy: 3 }}
        webViewProps={{ allowsInlineMediaPlayback: true, mediaPlaybackRequiresUserAction: false, scrollEnabled: false }}
        onChangeState={(s: string) => {
          const next = STATES[s] ?? 'idle';
          state.current = next;
          if (next === 'playing') setKick(false); // unmute (unless the user muted)
          onStateChange?.(next);
        }}
      />
    </View>
  );
}));
