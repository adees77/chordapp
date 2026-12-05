export interface YouTubePlayerHandle {
  getCurrentTime: () => Promise<number>;
  seekTo: (seconds: number) => void;
}

/** What the player itself reports. "buffering" covers loading after play or a seek. */
export type PlayerState = 'playing' | 'paused' | 'buffering' | 'ended' | 'idle';

export interface YouTubePlayerProps {
  videoId: string;
  height: number;
  /** Requested state: the player starts or pauses to match. */
  playing: boolean;
  rate: number;
  muted?: boolean;
  onReady?: () => void;
  onStateChange?: (state: PlayerState) => void;
}
