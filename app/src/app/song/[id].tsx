import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { YouTubePlayer } from '@/components/player/YouTubePlayer';
import type { YouTubePlayerHandle } from '@/components/player/types';
import { BeatGrid } from '@/components/song/BeatGrid';
import { ChordLane } from '@/components/song/ChordLane';
import { Controls, type ViewMode } from '@/components/song/Controls';
import { DiagramStrip } from '@/components/song/DiagramStrip';
import { NowNext } from '@/components/song/NowNext';
import { getSong } from '@/demo/songs';
import { type Difficulty, formatKey } from '@/music';
import { type BeatCell, type ChartSettings, eventIndexAt, useChart } from '@/song/useChart';
import { usePlaybackTime } from '@/song/usePlaybackTime';
import { colors, radius, space } from '@/theme';

const MAX_PLAYER_WIDTH = 520;

export default function SongScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const song = getSong(id ?? '');
  if (!song) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.missing}>Song not found.</Text>
      </SafeAreaView>
    );
  }
  return <SongView songId={song.id} />;
}

function SongView({ songId }: { songId: string }) {
  const song = getSong(songId)!;
  const { width } = useWindowDimensions();
  const playerWidth = Math.min(width - space(8), MAX_PLAYER_WIDTH);

  const player = useRef<YouTubePlayerHandle>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [view, setView] = useState<ViewMode>('lane');
  const [settings, setSettings] = useState<ChartSettings>({ level: 'easy', transpose: 0, capo: null });

  const chart = useChart(song, settings);
  const time = usePlaybackTime(player, playing, rate);

  const index = eventIndexAt(chart.shapes, time);
  const current = index >= 0 ? chart.shapes[index].chord : null;
  const next = useMemo(() => {
    for (let i = Math.max(index + 1, 0); i < chart.shapes.length; i++) {
      const c = chart.shapes[i].chord;
      if (c && chart.shapes[i].start > time) return c;
    }
    return null;
  }, [chart.shapes, index, time]);
  const position = gridPosition(chart.bars, time);

  const seek = useCallback((t: number) => player.current?.seekTo(t), []);
  const set = (patch: Partial<ChartSettings>) => setSettings((s) => ({ ...s, ...patch }));

  const meta = [
    chart.soundingKey && `Key ${formatKey(chart.soundingKey)}`,
    song.displayBpm > 0 && `${Math.round(song.displayBpm)} BPM`,
    song.meter,
  ].filter(Boolean);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable hitSlop={12} onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Pressable>
        <View style={styles.titleBox}>
          <Text style={styles.title} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {song.artist} · {meta.join(' · ')}
          </Text>
        </View>
        <Pressable hitSlop={12} onPress={() => setPlaying((p) => !p)} style={styles.play}>
          <Ionicons name={playing ? 'pause' : 'play'} size={22} color={colors.accentText} />
        </Pressable>
      </View>

      <View style={styles.playerBox}>
        <View style={[styles.player, { width: playerWidth, height: (playerWidth * 9) / 16 }]}>
          <YouTubePlayer
            ref={player}
            videoId={song.youtubeId}
            height={(playerWidth * 9) / 16}
            playing={playing}
            rate={rate}
            onPlayingChange={setPlaying}
          />
        </View>
      </View>

      <View style={styles.body}>
        <NowNext current={current} next={next} shapeKey={chart.shapeKey} />
        {view === 'lane' ? (
          <>
            <ChordLane events={chart.shapes} time={time} activeIndex={index} shapeKey={chart.shapeKey} />
            <View style={styles.flex} />
          </>
        ) : (
          <BeatGrid bars={chart.bars} position={position} shapeKey={chart.shapeKey} onSeek={seek} />
        )}
      </View>

      {view === 'lane' && (
        <View style={styles.strip}>
          <DiagramStrip palette={chart.palette} current={current} shapeKey={chart.shapeKey} />
        </View>
      )}

      <View style={styles.controls}>
        <Controls
          level={settings.level}
          onLevel={(level: Difficulty) => set({ level, capo: null })}
          transpose={settings.transpose}
          onTranspose={(transpose) => set({ transpose, capo: null })}
          capo={chart.capo}
          suggestedCapo={chart.suggestedCapo}
          onCapo={(capo) => set({ capo })}
          rate={rate}
          onRate={setRate}
          view={view}
          onView={setView}
        />
      </View>
    </SafeAreaView>
  );
}

/** [bar, beat] of the last beat at or before t. */
function gridPosition(bars: BeatCell[][], t: number): [number, number] | null {
  let lo = 0;
  let hi = bars.length - 1;
  if (hi < 0 || t < bars[0][0].time) return null;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (bars[mid][0].time <= t) lo = mid;
    else hi = mid - 1;
  }
  const cells = bars[lo];
  let beat = 0;
  while (beat + 1 < cells.length && cells[beat + 1].time <= t) beat++;
  return [lo, beat];
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  missing: { color: colors.textMuted, textAlign: 'center', marginTop: space(20) },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space(4), paddingVertical: space(2), gap: space(3) },
  back: { width: 32, alignItems: 'center' },
  titleBox: { flex: 1 },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  play: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  playerBox: { alignItems: 'center', paddingHorizontal: space(4) },
  player: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000' },
  body: { flex: 1, paddingHorizontal: space(4), paddingTop: space(3), gap: space(3) },
  flex: { flex: 1 },
  strip: { paddingBottom: space(3) },
  controls: { paddingHorizontal: space(4), paddingBottom: space(2) },
});
