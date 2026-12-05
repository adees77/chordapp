import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { RemoteSongState } from '@/api/useRemoteSong';
import { colors, fonts, radius, space } from '@/theme';

const STAGES: Record<string, string> = {
  queued: 'Waiting in line',
  starting: 'Starting',
  fetching: 'Getting the audio',
  analysing: 'Finding the chords',
  saving: 'Almost there',
};

/** Everything the song screen shows before the chords are ready. */
export function RemoteStatus({ videoId, state, onRetry }: { videoId: string; state: Exclude<RemoteSongState, { kind: 'ready' }>; onRetry: () => void }) {
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable hitSlop={8} onPress={() => router.back()} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.body}>
        <Image source={{ uri: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` }} style={styles.thumb} />
        {state.kind === 'loading' && <Progress label="Connecting" progress={0} />}
        {state.kind === 'analysing' && <Progress label={STAGES[state.stage] ?? 'Working'} progress={state.progress} />}
        {state.kind === 'limit' && (
          <>
            <Text style={styles.title}>That’s {state.limit} new songs this week</Text>
            <Text style={styles.text}>
              Free plan includes {state.limit} new songs a week. Songs you already opened stay free. New ones unlock {resetDay(state.resetsAt)}.
            </Text>
          </>
        )}
        {state.kind === 'error' && (
          <>
            <Text style={styles.title}>Couldn’t get the chords</Text>
            <Text style={styles.text}>{state.message}</Text>
            <Pressable onPress={onRetry} style={styles.button} accessibilityRole="button">
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function Progress({ label, progress }: { label: string; progress: number }) {
  const [width] = useState(() => new Animated.Value(progress));
  useEffect(() => {
    Animated.timing(width, { toValue: progress, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [progress, width]);
  return (
    <>
      <Text style={styles.title}>Analyzing… {Math.round(progress)}%</Text>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} />
      </View>
      <Text style={styles.text}>{label}. A new song takes about a minute, then it opens instantly for everyone.</Text>
    </>
  );
}

function resetDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'next Monday' : `on ${d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { height: 48, justifyContent: 'center', paddingHorizontal: space(3) },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(8), paddingBottom: space(20) },
  thumb: { width: 240, height: 135, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: space(7) },
  title: { color: colors.text, fontSize: 22, fontFamily: fonts.extrabold, textAlign: 'center' },
  text: { color: colors.textMuted, fontSize: 15, fontFamily: fonts.medium, textAlign: 'center', marginTop: space(3), lineHeight: 21 },
  track: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, marginTop: space(5), overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  button: { marginTop: space(6), height: 46, paddingHorizontal: space(7), borderRadius: radius.md, backgroundColor: colors.accent, justifyContent: 'center' },
  buttonText: { color: colors.accentText, fontSize: 16, fontFamily: fonts.bold },
});
