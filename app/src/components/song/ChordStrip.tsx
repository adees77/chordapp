import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, type LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { ChordDiagram } from '@/components/ChordDiagram';
import { type Chord, type ChordEvent, type Key, formatChord, guitarVoicings } from '@/music';
import { stripIndexAt, stripItems, stripPosition } from '@/song/strip';
import { colors, fonts, radius } from '@/theme';

interface Props {
  events: ChordEvent[];
  time: number;
  shapeKey: Key | null;
  /** Chosen voicing index per chord name. */
  picks: Record<string, number>;
  positions: boolean;
  onPositions: (on: boolean) => void;
  onOpen: (chord: Chord) => void;
  onSeek: (t: number) => void;
  size?: number;
}

const GAP = 8;
/** After the user scrolls the strip by hand, wait this long before following playback again. */
const RESUME_MS = 2500;

/**
 * The song's chords in playing order, moving with the music: the next card glides towards the
 * centre and arrives exactly when its chord starts (stripPosition). Drag to look around; the
 * strip follows playback again RESUME_MS after you let go. Tap a card to jump there.
 */
export const ChordStrip = memo(function ChordStrip(p: Props) {
  const size = p.size ?? 80;
  const cardW = size + 18;
  const pitch = cardW + GAP;
  const items = useMemo(() => stripItems(p.events), [p.events]);
  const index = stripIndexAt(items, p.time);
  const focus = Math.max(index, 0);

  const [width, setWidth] = useState(0);
  const side = (width - cardW) / 2;
  const target = side - stripPosition(items, p.time) * pitch;
  const minX = side - Math.max(items.length - 1, 0) * pitch;

  const [x] = useState(() => new Animated.Value(0));
  const pos = useRef(0); // last value of x, kept in step by a listener
  const dragging = useRef(false);
  const userUntil = useRef(0);
  const resume = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [follow, setFollow] = useState(0); // bumped when following resumes after a drag

  useEffect(() => {
    const id = x.addListener(({ value }) => (pos.current = value));
    return () => {
      x.removeListener(id);
      clearTimeout(resume.current);
    };
  }, [x]);

  // Follow playback: short linear steps between time updates (every 40 ms) look continuous.
  // Right after a drag, glide back over 450 ms instead.
  const resumed = useRef(0);
  useEffect(() => {
    if (!width || dragging.current || Date.now() < userUntil.current) return;
    const back = resumed.current !== follow;
    resumed.current = follow;
    Animated.timing(x, {
      toValue: target,
      duration: back ? 450 : 60,
      easing: back ? Easing.out(Easing.cubic) : Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [target, width, follow, x]);

  const pan = useMemo(() => {
    let base = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        x.stopAnimation();
        base = pos.current;
        dragging.current = true;
        clearTimeout(resume.current);
      },
      onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(base + g.dx, minX - side), side + side)),
      onPanResponderRelease: () => {
        dragging.current = false;
        userUntil.current = Date.now() + RESUME_MS;
        resume.current = setTimeout(() => {
          userUntil.current = 0;
          setFollow((n) => n + 1);
        }, RESUME_MS);
      },
    });
  }, [x, minX, side]);

  const current = items[focus];
  const progress = index >= 0 && current ? Math.min(Math.max((p.time - current.start) / (current.end - current.start), 0), 1) : 0;

  return (
    <View>
      <View style={styles.head}>
        <Text style={styles.title}>Chords</Text>
        <View style={styles.toggle}>
          <Text style={styles.toggleText}>Positions</Text>
          <Switch
            value={p.positions}
            onValueChange={p.onPositions}
            trackColor={{ true: colors.accent, false: colors.border }}
            thumbColor={p.positions ? colors.accentText : colors.text}
            style={{ transform: [{ scale: 0.8 }] }}
          />
        </View>
      </View>
      <View style={styles.window} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        <Animated.View style={[styles.row, { transform: [{ translateX: x }] }]}>
          {items.map((item, i) => {
            const name = formatChord(item.chord, { key: p.shapeKey });
            const voicings = guitarVoicings(item.chord);
            const pick = Math.min(p.picks[name] ?? 0, voicings.length - 1);
            const on = i === index;
            return (
              <Pressable
                key={`${item.start}`}
                onPress={() => p.onSeek(item.start)}
                style={[styles.card, { width: cardW }, on && styles.cardOn, i < index && styles.cardPast]}
                accessibilityLabel={`${name} chord at ${Math.floor(item.start)} seconds`}
              >
                <Text style={[styles.name, on && styles.nameOn]}>{name}</Text>
                <ChordDiagram voicing={voicings[pick]} size={size} active={on} fingers />
                {p.positions ? (
                  <Pressable onPress={() => p.onOpen(item.chord)} hitSlop={8} style={styles.count} accessibilityLabel={`Positions for ${name}`}>
                    <Text style={styles.countText}>
                      {pick + 1}/{voicings.length}
                    </Text>
                    <Ionicons name="chevron-forward" size={11} color={colors.textMuted} />
                  </Pressable>
                ) : null}
                {on && (
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </Animated.View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  row: { flexDirection: 'row', gap: GAP, alignSelf: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 6 },
  title: { color: colors.text, fontSize: 15, fontFamily: fonts.bold },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  toggleText: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold },
  card: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 14,
    borderRadius: radius.md + 2,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  cardOn: { backgroundColor: colors.surfaceRaised, borderColor: colors.accent },
  cardPast: { opacity: 0.45 },
  name: { color: colors.text, fontSize: 21, fontFamily: fonts.extrabold },
  nameOn: { color: colors.accent },
  count: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2, minHeight: 15 },
  countText: { color: colors.textMuted, fontSize: 11, fontFamily: fonts.semibold },
  progressTrack: { position: 'absolute', left: 12, right: 12, bottom: 5, height: 3, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
});
