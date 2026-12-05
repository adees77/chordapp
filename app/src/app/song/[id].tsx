import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRemoteSong } from '@/api/useRemoteSong';
import { isVideoId } from '@/api/youtube';
import type { YouTubePlayerHandle } from '@/components/player/types';
import { BeatGrid } from '@/components/song/BeatGrid';
import { ChordCards } from '@/components/song/ChordCards';
import { ChordStrip } from '@/components/song/ChordStrip';
import { PlayerPanel } from '@/components/song/PlayerPanel';
import { PositionsSheet } from '@/components/song/PositionsSheet';
import { RemoteStatus } from '@/components/song/RemoteStatus';
import { MoreSheet } from '@/components/song/MoreSheet';
import { CapoSheet, KeySheet } from '@/components/song/SettingSheets';
import { Toolbar, type ViewMode } from '@/components/song/Toolbar';
import { TRACK_CHUNK, Track } from '@/components/song/Track';
import { type Song, getSong } from '@/demo/songs';
import { addRecent, entryFor, isSaved, toggleSaved } from '@/library/library';
import { updateLibrary, useLibrary } from '@/library/useLibrary';
import { type Chord, type Difficulty, formatChord, formatKey, transposeChord } from '@/music';
import { type BeatCell, type ChartSettings, eventIndexAt, useChart } from '@/song/useChart';
import { chordSheet } from '@/song/chordSheet';
import { mainChords } from '@/song/summary';
import { usePlayback } from '@/song/usePlayback';
import { colors, fonts } from '@/theme';

const NEXT_LEVEL: Record<Difficulty, Difficulty> = { easy: 'medium', medium: 'hard', hard: 'easy' };

export default function SongScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const song = getSong(id ?? '');
  if (!song && id && isVideoId(id)) return <RemoteSongScreen videoId={id} />;
  if (!song) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.missing}>Song not found.</Text>
      </SafeAreaView>
    );
  }
  return <SongView song={song} />;
}

function RemoteSongScreen({ videoId }: { videoId: string }) {
  const { state, retry } = useRemoteSong(videoId);
  if (state.kind === 'ready') return <SongView song={state.song} />;
  return <RemoteStatus videoId={videoId} state={state} onRetry={retry} />;
}

function SongView({ song }: { song: Song }) {
  const player = useRef<YouTubePlayerHandle>(null);
  const [muted, setMuted] = useState(false);
  const [view, setView] = useState<ViewMode>('lane');
  const [setting, setSetting] = useState<'capo' | 'key' | 'more' | null>(null);
  const [positions, setPositions] = useState(true);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [sheetChord, setSheetChord] = useState<Chord | null>(null);
  const [settings, setSettings] = useState<ChartSettings>({ level: 'easy', transpose: 0, capo: null });

  const { library } = useLibrary();
  const saved = isSaved(library, song.id);
  useEffect(() => updateLibrary((lib) => addRecent(lib, entryFor(song, Date.now()))), [song]);
  const toggleSave = () => updateLibrary((lib) => toggleSaved(lib, entryFor(song, Date.now())));

  const chart = useChart(song, settings);
  const main = useMemo(() => mainChords(chart.sounding), [chart.sounding]);
  const playback = usePlayback(player, song.duration);
  const { time, playing, rate, seek } = playback;
  const index = eventIndexAt(chart.shapes, time);
  const current = index >= 0 ? chart.shapes[index].chord : null;

  const { now } = playback;
  const skip = useCallback((d: number) => seek(now() + d), [seek, now]);
  const onPick = useCallback((name: string, i: number) => setPicks((prev) => ({ ...prev, [name]: i })), []);
  const set = (patch: Partial<ChartSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const sheetName = sheetChord ? formatChord(sheetChord, { key: chart.shapeKey }) : '';

  const meta = [song.artist, chart.soundingKey && formatKey(chart.soundingKey), song.displayBpm > 0 && `${Math.round(song.displayBpm)} BPM`]
    .filter(Boolean)
    .join(' · ');

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable hitSlop={8} onPress={() => router.back()} style={styles.headerBtn} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={styles.titleBox}>
          <Text style={styles.title} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        <Pressable
          hitSlop={8}
          onPress={toggleSave}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save song'}
          accessibilityState={{ selected: saved }}
        >
          <Ionicons name={saved ? 'heart' : 'heart-outline'} size={23} color={saved ? colors.accent : colors.text} />
        </Pressable>
        <Pressable hitSlop={8} onPress={() => setSetting('more')} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="More">
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.toolbar}>
        <Toolbar
          level={settings.level}
          capo={chart.capo}
          keyName={chart.soundingKey && formatKey(chart.soundingKey)}
          transpose={settings.transpose}
          meter={song.meter}
          view={view}
          onLevel={() => set({ level: NEXT_LEVEL[settings.level], capo: null })}
          onCapo={() => setSetting('capo')}
          onKey={() => setSetting('key')}
          onView={setView}
        />
        {chart.capo > 0 && (
          <Pressable onPress={() => setSetting('capo')} style={styles.capoHint} accessibilityRole="button">
            <Text style={styles.capoHintText} numberOfLines={1}>
              Capo on fret {chart.capo} · play{' '}
              <Text style={styles.capoHintChords}>
                {main.map((c) => formatChord(transposeChord(c, -chart.capo), { key: chart.shapeKey })).join(' ')}
              </Text>{' '}
              · sounds {main.map((c) => formatChord(c, { key: chart.soundingKey })).join(' ')}
            </Text>
          </Pressable>
        )}
      </View>

      {view === 'lane' ? (
        <ScrollView style={styles.middle} contentContainerStyle={styles.middleContent} showsVerticalScrollIndicator={false}>
          <View style={styles.pad}>
            <Track
              events={chart.shapes}
              activeIndex={index}
              shapeKey={chart.shapeKey}
              beats={song.beats}
              downbeats={song.downbeats}
              wave={song.wave}
              waveRate={song.waveRate}
              clock={playback.clock}
              chunk={Math.floor(time / TRACK_CHUNK)}
              now={playback.now}
              onSeek={seek}
            />
          </View>
          <ChordStrip
            events={chart.shapes}
            time={time}
            playing={playback.clock.running}
            rate={rate}
            shapeKey={chart.shapeKey}
            picks={picks}
            onPick={onPick}
            positions={positions}
            onPositions={setPositions}
            onOpen={setSheetChord}
            onSeek={seek}
          />
        </ScrollView>
      ) : (
        <View style={styles.middle}>
          <View style={[styles.pad, styles.flex]}>
            <BeatGrid bars={chart.bars} position={gridPosition(chart.bars, time)} shapeKey={chart.shapeKey} onSeek={seek} />
          </View>
          <View style={styles.gridCards}>
            <ChordCards
              palette={chart.palette}
              current={current}
              shapeKey={chart.shapeKey}
              picks={picks}
              positions={false}
              onPositions={setPositions}
              onOpen={setSheetChord}
              size={56}
              compact
            />
          </View>
        </View>
      )}

      <PlayerPanel
        ref={player}
        videoId={song.youtubeId}
        duration={song.duration}
        time={time}
        playing={playing}
        rate={rate}
        muted={muted}
        onPlaying={playback.setPlaying}
        onRate={playback.setRate}
        onMuted={setMuted}
        onSeek={seek}
        onSkip={skip}
        onPlayerState={playback.onPlayerState}
      />

      <CapoSheet
        visible={setting === 'capo'}
        chords={main}
        soundingKey={chart.soundingKey}
        capo={chart.capo}
        suggested={chart.suggestedCapo}
        onPick={(capo) => set({ capo })}
        onClose={() => setSetting(null)}
      />
      <KeySheet
        visible={setting === 'key'}
        chords={main}
        originalKey={song.key}
        transpose={settings.transpose}
        onChange={(transpose) => set({ transpose, capo: null })}
        onClose={() => setSetting(null)}
      />

      <MoreSheet
        visible={setting === 'more'}
        title={song.title}
        youtubeId={song.youtubeId}
        sheet={() =>
          chordSheet(
            {
              title: song.title,
              artist: song.artist,
              youtubeId: song.youtubeId,
              soundingKey: chart.soundingKey,
              shapeKey: chart.shapeKey,
              capo: chart.capo,
              meter: song.meter,
            },
            chart.bars,
          )
        }
        onClose={() => setSetting(null)}
      />

      <PositionsSheet
        chord={sheetChord}
        shapeKey={chart.shapeKey}
        pick={picks[sheetName] ?? 0}
        onPick={(i) => setPicks((p) => ({ ...p, [sheetName]: i }))}
        onClose={() => setSheetChord(null)}
      />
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
  missing: { color: colors.textMuted, textAlign: 'center', marginTop: 80, fontFamily: fonts.medium },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingTop: 6, paddingBottom: 6 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  titleBox: { flex: 1, minWidth: 0, paddingHorizontal: 2 },
  title: { color: colors.text, fontSize: 17, fontFamily: fonts.bold },
  subtitle: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.medium, marginTop: 1 },
  toolbar: { paddingHorizontal: 16, gap: 8 },
  capoHint: { paddingHorizontal: 4 },
  capoHintText: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  capoHintChords: { color: colors.accent, fontFamily: fonts.bold },
  middle: { flex: 1, marginTop: 10 },
  middleContent: { gap: 14, paddingBottom: 12 },
  pad: { paddingHorizontal: 16 },
  flex: { flex: 1 },
  gridCards: { paddingVertical: 10 },
});
