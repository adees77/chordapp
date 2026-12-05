import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SONGS, type Song } from '@/demo/songs';
import { formatChord, formatKey } from '@/music';
import { colors, radius, space, fonts } from '@/theme';

export default function Browse() {
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <FlatList
        data={SONGS}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Browse</Text>
            <View style={styles.search}>
              <Ionicons name="link" size={18} color={colors.textMuted} />
              <Text style={styles.searchText}>Paste a YouTube link (soon)</Text>
            </View>
            <Text style={styles.section}>Try these</Text>
          </View>
        }
        renderItem={({ item }) => <SongRow song={item} />}
        ItemSeparatorComponent={() => <View style={{ height: space(2) }} />}
      />
    </SafeAreaView>
  );
}

function SongRow({ song }: { song: Song }) {
  // First few distinct chords as a teaser.
  const names: string[] = [];
  for (const e of song.timeline) {
    if (!e.chord) continue;
    const n = formatChord(e.chord, { key: song.key });
    if (!names.includes(n)) names.push(n);
    if (names.length === 4) break;
  }
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/song/[id]', params: { id: song.id } })}
      style={styles.row}
    >
        <View style={styles.thumb}>
          <Text style={styles.thumbText}>{song.key ? formatKey(song.key) : '?'}</Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.songTitle} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {song.artist}
          </Text>
          <Text style={styles.chords} numberOfLines={1}>
            {names.join('  ')}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space(5), paddingBottom: space(10) },
  title: { color: colors.text, fontSize: 34, fontFamily: fonts.extrabold, marginTop: space(4), marginBottom: space(4) },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    height: 48,
    paddingHorizontal: space(4),
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  searchText: { color: colors.textMuted, fontSize: 15 },
  section: { color: colors.text, fontSize: 20, fontFamily: fonts.extrabold, marginTop: space(7), marginBottom: space(3) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    padding: space(3),
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  rowPressed: { backgroundColor: colors.surfaceRaised },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbText: { color: colors.accent, fontFamily: fonts.extrabold, fontSize: 16 },
  rowText: { flex: 1 },
  songTitle: { color: colors.text, fontSize: 16, fontFamily: fonts.bold },
  artist: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  chords: { color: colors.text, fontSize: 13, fontFamily: fonts.semibold, marginTop: 4, opacity: 0.8 },
});
