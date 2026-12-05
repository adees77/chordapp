import { Ionicons } from '@expo/vector-icons';
import { forwardRef, memo, useRef, useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { YouTubePlayer } from '@/components/player/YouTubePlayer';
import type { PlayerState, YouTubePlayerHandle } from '@/components/player/types';
import { colors, fonts, radius } from '@/theme';

const RATES = [1, 1.25, 1.5, 0.5, 0.75];
const VIDEO_W = 296;
const VIDEO_H = (VIDEO_W * 9) / 16;

interface Props {
  videoId: string;
  duration: number;
  time: number;
  playing: boolean;
  rate: number;
  muted: boolean;
  onPlaying: (p: boolean) => void;
  onRate: (r: number) => void;
  onMuted: (m: boolean) => void;
  onSeek: (t: number) => void;
  /** Jump by d seconds from the current position (rapid taps add up). */
  onSkip: (d: number) => void;
  onPlayerState: (s: PlayerState) => void;
}

function clock(t: number) {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Seek bar: tap anywhere or drag the knob. While dragging, the knob and the time follow the
 * finger and the song jumps when you let go. Holds on to the touch so the page doesn't scroll.
 */
const Scrubber = memo(function Scrubber({ time, duration, onSeek }: { time: number; duration: number; onSeek: (t: number) => void }) {
  const [width, setWidth] = useState(1);
  const [drag, setDrag] = useState<number | null>(null); // 0..1 while dragging
  const left = useRef(0); // page x of the bar's left edge, found when the touch starts
  const frac = drag ?? (duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0);
  const at = (e: GestureResponderEvent) => Math.min(1, Math.max(0, (e.nativeEvent.pageX - left.current) / width));

  return (
    <View>
      <View
        style={styles.bar}
        onLayout={(e) => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          left.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
          setDrag(at(e));
        }}
        onResponderMove={(e) => setDrag(at(e))}
        onResponderRelease={(e) => {
          onSeek(at(e) * duration);
          setDrag(null);
        }}
        onResponderTerminate={() => setDrag(null)}
        accessibilityRole="adjustable"
        accessibilityLabel="Seek"
        accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(frac * duration) }}
      >
        <View pointerEvents="none" style={styles.barTrack} />
        <View pointerEvents="none" style={[styles.barFill, { width: `${frac * 100}%` }]} />
        <View pointerEvents="none" style={[styles.knob, drag !== null && styles.knobDrag, { left: frac * width - (drag !== null ? 9 : 7) }]} />
      </View>
      <View style={styles.times}>
        <Text style={[styles.time, drag !== null && styles.timeDrag]}>{clock(frac * duration)}</Text>
        <Text style={styles.time}>{clock(duration)}</Text>
      </View>
    </View>
  );
});

/** Video (never covered, per YouTube's rules) with our own scrub bar and transport below it. */
export const PlayerPanel = forwardRef<YouTubePlayerHandle, Props>(function PlayerPanel(p, ref) {
  const skip = p.onSkip;

  return (
    <View style={styles.root}>
      <View style={styles.video}>
        <YouTubePlayer
          ref={ref}
          videoId={p.videoId}
          height={VIDEO_H}
          playing={p.playing}
          rate={p.rate}
          muted={p.muted}
          onStateChange={p.onPlayerState}
        />
      </View>

      <Scrubber time={p.time} duration={p.duration} onSeek={p.onSeek} />

      <View style={styles.controls}>
        <Pressable style={styles.icon} hitSlop={6} onPress={() => p.onMuted(!p.muted)} accessibilityLabel={p.muted ? 'Unmute' : 'Mute'}>
          <Ionicons name={p.muted ? 'volume-mute-outline' : 'volume-high-outline'} size={23} color={colors.text} />
        </Pressable>
        <Pressable style={({ pressed }) => [styles.icon, pressed && styles.pressed]} hitSlop={6} onPress={() => skip(-5)} accessibilityLabel="Back 5 seconds">
          <Ionicons name="play-back-outline" size={24} color={colors.text} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
          hitSlop={8}
          onPress={() => p.onPlaying(!p.playing)}
          accessibilityLabel={p.playing ? 'Pause' : 'Play'}
        >
          <Ionicons name={p.playing ? 'pause' : 'play'} size={26} color={colors.accentText} style={!p.playing && { marginLeft: 3 }} />
        </Pressable>
        <Pressable style={({ pressed }) => [styles.icon, pressed && styles.pressed]} hitSlop={6} onPress={() => skip(5)} accessibilityLabel="Forward 5 seconds">
          <Ionicons name="play-forward-outline" size={24} color={colors.text} />
        </Pressable>
        <Pressable
          style={[styles.speed, p.rate !== 1 && styles.speedOn]}
          hitSlop={6}
          onPress={() => p.onRate(RATES[(RATES.indexOf(p.rate) + 1) % RATES.length])}
          accessibilityLabel="Playback speed"
        >
          <Text style={[styles.speedText, p.rate !== 1 && styles.speedTextOn]}>{p.rate}×</Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { paddingHorizontal: 16, paddingBottom: 8 },
  video: { alignSelf: 'center', width: VIDEO_W, height: VIDEO_H, borderRadius: radius.md + 2, overflow: 'hidden', backgroundColor: '#000' },
  bar: { height: 32, marginTop: 4, justifyContent: 'center' },
  barTrack: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  barFill: { position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: colors.accent },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff' },
  knobDrag: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.textMuted, fontSize: 12, fontFamily: fonts.medium },
  timeDrag: { color: colors.accent, fontFamily: fonts.bold },
  pressed: { opacity: 0.6 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  speed: { width: 52, height: 34, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  speedOn: { borderWidth: 1.5, borderColor: colors.accent },
  speedText: { color: colors.text, fontSize: 13, fontFamily: fonts.bold },
  speedTextOn: { color: colors.accent },
});
