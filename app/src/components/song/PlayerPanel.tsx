import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { YouTubePlayer } from '@/components/player/YouTubePlayer';
import type { YouTubePlayerHandle } from '@/components/player/types';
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
}

function clock(t: number) {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Video (never covered, per YouTube's rules) with our own scrub bar and transport below it. */
export const PlayerPanel = forwardRef<YouTubePlayerHandle, Props>(function PlayerPanel(p, ref) {
  const [barWidth, setBarWidth] = useState(1);
  const progress = p.duration > 0 ? Math.min(1, p.time / p.duration) : 0;
  const scrub = (e: GestureResponderEvent) => p.onSeek((e.nativeEvent.locationX / barWidth) * p.duration);
  const skip = (d: number) => p.onSeek(Math.min(p.duration, Math.max(0, p.time + d)));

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
          onPlayingChange={p.onPlaying}
        />
      </View>

      <Pressable onPress={scrub} onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)} style={styles.bar} accessibilityLabel="Seek">
        <View style={styles.barTrack} />
        <View style={[styles.barFill, { width: `${progress * 100}%` }]} />
        <View style={[styles.knob, { left: progress * barWidth - 7 }]} />
      </Pressable>
      <View style={styles.times}>
        <Text style={styles.time}>{clock(p.time)}</Text>
        <Text style={styles.time}>{clock(p.duration)}</Text>
      </View>

      <View style={styles.controls}>
        <Pressable style={styles.icon} onPress={() => p.onMuted(!p.muted)} accessibilityLabel={p.muted ? 'Unmute' : 'Mute'}>
          <Ionicons name={p.muted ? 'volume-mute-outline' : 'volume-high-outline'} size={23} color={colors.text} />
        </Pressable>
        <Pressable style={styles.icon} onPress={() => skip(-5)} accessibilityLabel="Back 5 seconds">
          <Ionicons name="play-back-outline" size={24} color={colors.text} />
        </Pressable>
        <Pressable style={styles.play} onPress={() => p.onPlaying(!p.playing)} accessibilityLabel={p.playing ? 'Pause' : 'Play'}>
          <Ionicons name={p.playing ? 'pause' : 'play'} size={26} color={colors.accentText} style={!p.playing && { marginLeft: 3 }} />
        </Pressable>
        <Pressable style={styles.icon} onPress={() => skip(5)} accessibilityLabel="Forward 5 seconds">
          <Ionicons name="play-forward-outline" size={24} color={colors.text} />
        </Pressable>
        <Pressable
          style={[styles.speed, p.rate !== 1 && styles.speedOn]}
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
  bar: { height: 22, marginTop: 8, justifyContent: 'center' },
  barTrack: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  barFill: { position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: colors.accent },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.textMuted, fontSize: 12, fontFamily: fonts.medium },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  speed: { width: 52, height: 34, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  speedOn: { borderWidth: 1.5, borderColor: colors.accent },
  speedText: { color: colors.text, fontSize: 13, fontFamily: fonts.bold },
  speedTextOn: { color: colors.accent },
});
