import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { shownProgress, stagePhrase } from '@/api/analysisProgress';
import type { RemoteSongState } from '@/api/useRemoteSong';
import { AnalyzingGuitar } from '@/components/song/AnalyzingGuitar';
import { colors, fonts, radius, space } from '@/theme';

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
        {(state.kind === 'loading' || state.kind === 'analysing') && (
          <Progress stage={state.kind === 'loading' ? 'connecting' : state.stage} reported={state.kind === 'loading' ? 0 : state.progress} />
        )}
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

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const PHRASE_EVERY = 2200; // ms

/**
 * The guitar, a phrase for what is happening now and the progress bar. The bar runs on its own
 * clock (fast at first, slower near the end) and jumps ahead when the worker reports more.
 */
function Progress({ stage, reported }: { stage: string; reported: number }) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const shown = shownProgress(now - startedAt, reported);

  const [bar] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(bar, { toValue: shown / 100, duration: 250, easing: Easing.linear, useNativeDriver: true }).start();
  }, [shown, bar]);

  return (
    <>
      <AnalyzingGuitar />
      <Text style={styles.title} accessibilityLiveRegion="polite">
        Analyzing… {Math.floor(shown)}%
      </Text>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { transform: [{ scaleX: bar }] }]} />
      </View>
      <Phrase key={stage} stage={stage} />
      <Text style={styles.hint}>A new song takes a little while once. After that it opens instantly, for everyone.</Text>
    </>
  );
}

/**
 * The stage's phrases in turn, each sliding up softly into place. One animated value for the
 * whole life of the component, restarted on every new phrase (a value created on mount can be
 * stopped by the mount itself).
 */
const Phrase = memo(function Phrase({ stage }: { stage: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), PHRASE_EVERY);
    return () => clearInterval(id);
  }, []);
  const text = stagePhrase(stage, tick);
  const [v] = useState(() => new Animated.Value(1));
  const [rise] = useState(() => v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }));
  useEffect(() => {
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 250, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [text, v]);
  return <Animated.Text style={[styles.phrase, { opacity: v, transform: [{ translateY: rise }] }]}>{text}…</Animated.Text>;
});

function resetDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'next Monday' : `on ${d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { height: 48, justifyContent: 'center', paddingHorizontal: space(3) },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(8), paddingBottom: space(20) },
  thumb: { width: 280, height: 158, borderRadius: radius.lg, backgroundColor: colors.surface, marginBottom: space(6) },
  title: { color: colors.text, fontSize: 22, fontFamily: fonts.extrabold, textAlign: 'center', marginTop: space(5) },
  text: { color: colors.textMuted, fontSize: 15, fontFamily: fonts.medium, textAlign: 'center', marginTop: space(3), lineHeight: 21 },
  track: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, marginTop: space(5), overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.accent, transformOrigin: 'left' },
  phrase: { color: colors.accent, fontSize: 16, fontFamily: fonts.bold, textAlign: 'center', marginTop: space(4), height: 22 },
  hint: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.medium, textAlign: 'center', marginTop: space(6), lineHeight: 19 },
  button: { marginTop: space(6), height: 46, paddingHorizontal: space(7), borderRadius: radius.md, backgroundColor: colors.accent, justifyContent: 'center' },
  buttonText: { color: colors.accentText, fontSize: 16, fontFamily: fonts.bold },
});
