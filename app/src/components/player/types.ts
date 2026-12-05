export interface YouTubePlayerHandle {
  getCurrentTime: () => Promise<number>;
  seekTo: (seconds: number) => void;
}

export interface YouTubePlayerProps {
  videoId: string;
  height: number;
  playing: boolean;
  rate: number;
  muted?: boolean;
  onReady?: () => void;
  /** Fired when the user starts or stops playback from the player itself. */
  onPlayingChange?: (playing: boolean) => void;
}
