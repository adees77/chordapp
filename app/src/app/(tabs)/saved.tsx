import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SongRow } from '@/components/SongRow';
import { type LibraryEntry, clearRecent, removeSaved } from '@/library/library';
import { updateLibrary, useLibrary } from '@/library/useLibrary';
import { colors, fonts, radius, space } from '@/theme';

type Tab = 'saved' | 'recent';

/** Saved songs and recently opened ones, both kept on the device. */
export default function Saved() {
  const { library, loaded } = useLibrary();
  const [tab, setTab] = useState<Tab>('saved');
  const items = tab === 'saved' ? library.saved : library.recent;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <FlatList
        data={items}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Saved</Text>
            <View style={styles.segment} accessibilityRole="tablist">
              <Segment label="Saved" count={library.saved.length} on={tab === 'saved'} onPress={() => setTab('saved')} />
              <Segment label="Recent" count={library.recent.length} on={tab === 'recent'} onPress={() => setTab('recent')} />
            </View>
            {tab === 'recent' && items.length > 0 && (
              <Pressable onPress={() => updateLibrary(clearRecent)} hitSlop={8} style={styles.clear} accessibilityRole="button">
                <Text style={styles.clearText}>Clear history</Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <SongRow {...item} accessory={tab === 'saved' ? <Unsave entry={item} /> : <Text style={styles.when}>{ago(item.at)}</Text>} />
        )}
        ItemSeparatorComponent={() => <View style={{ height: space(2) }} />}
        ListEmptyComponent={loaded ? <Empty tab={tab} /> : undefined}
      />
    </SafeAreaView>
  );
}

function Segment({ label, count, on, onPress }: { label: string; count: number; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.seg, on && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
      <Text style={[styles.segText, on && styles.segTextOn]}>
        {label}
        {count > 0 ? ` · ${count}` : ''}
      </Text>
    </Pressable>
  );
}

function Unsave({ entry }: { entry: LibraryEntry }) {
  return (
    <Pressable
      onPress={() => updateLibrary((lib) => removeSaved(lib, entry.id))}
      hitSlop={10}
      style={styles.unsave}
      accessibilityRole="button"
      accessibilityLabel={`Remove ${entry.title} from saved`}
    >
      <Ionicons name="heart" size={22} color={colors.accent} />
    </Pressable>
  );
}

function Empty({ tab }: { tab: Tab }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={tab === 'saved' ? 'heart-outline' : 'time-outline'} size={34} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>{tab === 'saved' ? 'No saved songs yet' : 'Nothing played yet'}</Text>
      <Text style={styles.emptyNote}>
        {tab === 'saved' ? 'Tap the heart on a song to keep it here.' : 'Songs you open show up here.'}
      </Text>
      <Pressable onPress={() => router.navigate('/')} style={styles.emptyBtn} accessibilityRole="button">
        <Text style={styles.emptyBtnText}>Find a song</Text>
      </Pressable>
    </View>
  );
}

/** "now", "5 min", "3 h", "2 d", then a date. */
function ago(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60000);
  if (min < 1) return 'now';
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h`;
  if (min < 7 * 24 * 60) return `${Math.floor(min / (24 * 60))} d`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space(5), paddingBottom: space(10) },
  title: { color: colors.text, fontSize: 34, fontFamily: fonts.extrabold, marginTop: space(4), marginBottom: space(4) },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: space(4) },
  seg: { flex: 1, height: 38, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.surfaceRaised },
  segText: { color: colors.textMuted, fontSize: 15, fontFamily: fonts.semibold },
  segTextOn: { color: colors.text, fontFamily: fonts.bold },
  clear: { alignSelf: 'flex-end', marginTop: -space(2), marginBottom: space(3) },
  clearText: { color: colors.accent, fontSize: 14, fontFamily: fonts.semibold },
  when: { color: colors.textMuted, fontSize: 12, fontFamily: fonts.semibold },
  unsave: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: space(12), paddingHorizontal: space(6), gap: space(2) },
  emptyTitle: { color: colors.text, fontSize: 18, fontFamily: fonts.bold, marginTop: space(2) },
  emptyNote: { color: colors.textMuted, fontSize: 14, fontFamily: fonts.medium, textAlign: 'center' },
  emptyBtn: { marginTop: space(4), height: 44, paddingHorizontal: space(6), borderRadius: 22, backgroundColor: colors.accent, justifyContent: 'center' },
  emptyBtnText: { color: colors.accentText, fontSize: 15, fontFamily: fonts.bold },
});
