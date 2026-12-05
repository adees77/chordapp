import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, space } from '@/theme';

interface Props {
  id: string;
  title: string;
  artist: string;
  keyLabel: string | null;
  chords: string[];
  /** Replaces the chevron, e.g. a remove button. */
  accessory?: ReactNode;
}

/** A song in a list: key badge, title, artist and its first chords. Opens the song. */
export function SongRow({ id, title, artist, keyLabel, chords, accessory }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push({ pathname: '/song/[id]', params: { id } })}
        style={({ pressed }) => [styles.main, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel={`${title}${artist ? `, ${artist}` : ''}`}
      >
        <View style={styles.thumb}>
          <Text style={styles.thumbText}>{keyLabel ?? '?'}</Text>
        </View>
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!!artist && (
            <Text style={styles.artist} numberOfLines={1}>
              {artist}
            </Text>
          )}
          <Text style={styles.chords} numberOfLines={1}>
            {chords.join('  ')}
          </Text>
        </View>
        {!accessory && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </Pressable>
      {accessory && <View style={styles.accessory}>{accessory}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    padding: space(3),
  },
  accessory: { paddingRight: space(3) },
  rowPressed: { backgroundColor: colors.surfaceRaised },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbText: {
    color: colors.accent,
    fontFamily: fonts.extrabold,
    fontSize: 16,
  },
  text: { flex: 1 },
  title: { color: colors.text, fontSize: 16, fontFamily: fonts.bold },
  artist: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  chords: {
    color: colors.text,
    fontSize: 13,
    fontFamily: fonts.semibold,
    marginTop: 4,
    opacity: 0.8,
  },
});
