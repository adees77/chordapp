import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/api/supabase';
import { parseVideoId } from '@/api/youtube';
import { SongRow } from '@/components/SongRow';
import { SONGS } from '@/demo/songs';
import { entryFor } from '@/library/library';
import { colors, radius, space, fonts } from '@/theme';

export default function Browse() {
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={SONGS}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Browse</Text>
            <Pressable onPress={() => router.push('/youtube')} style={styles.yt} accessibilityRole="button">
              <Ionicons name="logo-youtube" size={22} color={colors.accentText} />
              <Text style={styles.ytText}>Search on YouTube</Text>
            </Pressable>
            <Text style={styles.or}>or paste a link</Text>
            <LinkBox />
            <Text style={styles.section}>Try these</Text>
          </View>
        }
        renderItem={({ item }) => <SongRow {...entryFor(item, 0)} />}
        ItemSeparatorComponent={() => <View style={{ height: space(2) }} />}
      />
    </SafeAreaView>
  );
}

function LinkBox() {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    if (!text.trim()) return;
    const id = parseVideoId(text);
    if (!id) {
      setError("That doesn't look like a YouTube link.");
      return;
    }
    if (!supabase) {
      setError('Pasting links needs the server, which is not set up in this build.');
      return;
    }
    setError(null);
    setText('');
    router.push({ pathname: '/song/[id]', params: { id } });
  };
  return (
    <View>
      <View style={[styles.search, error && styles.searchError]}>
        <Ionicons name="link" size={18} color={colors.textMuted} />
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t);
            setError(null);
          }}
          onSubmitEditing={submit}
          placeholder="Paste a YouTube link"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          inputMode="url"
          accessibilityLabel="YouTube link"
        />
        {text.length > 0 && (
          <Pressable onPress={submit} hitSlop={8} style={styles.go} accessibilityRole="button" accessibilityLabel="Get chords">
            <Ionicons name="arrow-forward" size={18} color={colors.accentText} />
          </Pressable>
        )}
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  yt: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
  },
  ytText: { color: colors.accentText, fontSize: 16, fontFamily: fonts.bold },
  or: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, textAlign: 'center', marginVertical: space(3) },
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
  searchError: { borderWidth: 1, borderColor: '#E5484D' },
  input: { flex: 1, height: 48, color: colors.text, fontSize: 15, fontFamily: fonts.medium, outlineStyle: 'none' } as object,
  go: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#FF8A8D', fontSize: 13, fontFamily: fonts.medium, marginTop: space(2) },
  section: { color: colors.text, fontSize: 20, fontFamily: fonts.extrabold, marginTop: space(7), marginBottom: space(3) },
});
