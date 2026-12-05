import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, type GestureResponderEvent, type LayoutChangeEvent, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { ChordDiagram } from '@/components/ChordDiagram';
import { type Chord, type ChordEvent, type Key, type Voicing, formatChord, voicingsFor } from '@/music';
import { usePrefs } from '@/storage/prefs';
import { stripIndexAt, stripItems, stripPosition } from '@/song/strip';
import { colors, fonts, radius } from '@/theme';

interface Props {
  events: ChordEvent[];
  time: number;
  shapeKey: Key | null;
  /** Playback state, so a glide can run as one native animation at the right speed. */
  playing: boolean;
  rate: number;
  /** Chosen voicing index per chord name. */
  picks: Record<string, number>;
  onPick: (name: string, index: number) => void;
  positions: boolean;
  onPositions: (on: boolean) => void;
  onOpen: (chord: Chord) => void;
  onSeek: (t: number) => void;
  size?: number;
}

const GAP = 8;
/** After the user scrolls the strip by hand, wait this long before following playback again. */
const RESUME_MS = 2500;
/** A drag with no move for this long is treated as over (a touch iOS cancelled without telling us). */
const STALE_DRAG_MS = 1500;

/**
 * The song's chords in playing order. The current card holds the centre; just before the next
 * chord the strip eases over so the next card lands in the centre as its chord starts
 * (stripPosition). Swipe across a diagram to see the chord's other voicings. Drag the strip (by
 * the names or the gaps) to look around; it follows playback again RESUME_MS after you let go.
 * Tap a card to jump there.
 */
export const ChordStrip = memo(function ChordStrip(p: Props) {
  const size = p.size ?? 104;
  const cardW = size + 18;
  const pitch = cardW + GAP;
  const items = useMemo(() => stripItems(p.events), [p.events]);
  const index = stripIndexAt(items, p.time);
  const focus = Math.max(index, 0);

  const [width, setWidth] = useState(0);
  const side = (width - cardW) / 2;
  const position = stripPosition(items, p.time);
  const target = side - position * pitch;
  // Between two cards = gliding towards the next one.
  const dest = position > Math.floor(position) ? Math.floor(position) + 1 : null;
  const minX = side - Math.max(items.length - 1, 0) * pitch;

  const [x] = useState(() => new Animated.Value(0));
  const pos = useRef(0); // last value of x, kept in step by a listener
  const dragging = useRef(false);
  const lastMove = useRef(0);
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

  // Follow playback. A glide to the next card runs as one native eased animation that ends when
  // its chord starts; otherwise (holding, paused, after a seek) short steps to the target.
  // Right after a drag, glide back over 450 ms.
  const resumed = useRef(0);
  const glidingTo = useRef<number | null>(null);
  const { playing, rate, time } = p;
  useEffect(() => {
    if (dragging.current && Date.now() - lastMove.current > STALE_DRAG_MS) dragging.current = false;
    if (!width || dragging.current || Date.now() < userUntil.current) return;
    const back = resumed.current !== follow;
    resumed.current = follow;
    if (!back && playing && dest !== null && dest < items.length) {
      if (glidingTo.current === dest) return; // already on its way
      glidingTo.current = dest;
      Animated.timing(x, {
        toValue: side - dest * pitch,
        duration: Math.max(((items[dest].start - time) / Math.max(rate, 0.1)) * 1000, 16),
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        // interrupted (a re-render, a drag): let the next update start it again
        if (!finished && glidingTo.current === dest) glidingTo.current = null;
      });
      return;
    }
    glidingTo.current = null;
    Animated.timing(x, {
      toValue: target,
      duration: back ? 450 : 80,
      easing: back ? Easing.out(Easing.cubic) : Easing.linear,
      useNativeDriver: true,
    }).start();
    // time is read only when a glide starts; target and dest change with it when it matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, dest, width, follow, x, playing, rate, side, pitch, items]);

  const base = useRef(0);
  const pan = useHorizontalDrag({
    onGrant: () => {
      x.stopAnimation();
      glidingTo.current = null;
      base.current = pos.current;
      dragging.current = true;
      lastMove.current = Date.now();
      clearTimeout(resume.current);
    },
    onMove: (dx) => {
      lastMove.current = Date.now();
      x.setValue(Math.min(Math.max(base.current + dx, minX - side), side + side));
    },
    onEnd: () => {
      dragging.current = false;
      userUntil.current = Date.now() + RESUME_MS;
      resume.current = setTimeout(() => {
        userUntil.current = 0;
        setFollow((n) => n + 1);
      }, RESUME_MS);
    },
  });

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
      <View style={styles.window} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} {...pan}>
        <Animated.View style={[styles.row, { transform: [{ translateX: x }] }]}>
          {items.map((item, i) => {
            const name = formatChord(item.chord, { key: p.shapeKey });
            return (
              <StripCard
                key={`${item.start}`}
                chord={item.chord}
                start={item.start}
                name={name}
                width={cardW}
                size={size}
                pick={p.picks[name] ?? 0}
                state={i === index ? 'on' : i < index ? 'past' : 'next'}
                progress={i === index ? progress : 0}
                positions={p.positions}
                onSeek={p.onSeek}
                onPick={p.onPick}
                onOpen={p.onOpen}
              />
            );
          })}
        </Animated.View>
      </View>
    </View>
  );
});

interface CardProps {
  chord: Chord;
  start: number;
  name: string;
  width: number;
  size: number;
  pick: number;
  state: 'past' | 'on' | 'next';
  /** 0..1, only for the current card. */
  progress: number;
  positions: boolean;
  onSeek: (t: number) => void;
  onPick: (name: string, index: number) => void;
  onOpen: (chord: Chord) => void;
}

/** One card. Memoised: while the song plays only the current card re-renders (its progress bar). */
const StripCard = memo(function StripCard(c: CardProps) {
  const { instrument } = usePrefs();
  const voicings = useMemo(() => voicingsFor(c.chord, instrument), [c.chord, instrument]);
  const pick = Math.min(c.pick, voicings.length - 1);
  const on = c.state === 'on';
  const { onSeek, onPick, start, name } = c;
  const seekHere = useCallback(() => onSeek(start), [onSeek, start]);
  const pickHere = useCallback((n: number) => onPick(name, n), [onPick, name]);
  return (
    <Pressable
      onPress={seekHere}
      style={[styles.card, { width: c.width }, on && styles.cardOn, c.state === 'past' && styles.cardPast]}
      accessibilityLabel={`${name} chord at ${Math.floor(start)} seconds`}
    >
      <Text style={[styles.name, on && styles.nameOn]}>{name}</Text>
      <VoicingSwiper voicings={voicings} pick={pick} size={c.size} active={on} onPick={pickHere} onTap={seekHere} />
      {c.positions ? (
        <Pressable onPress={() => c.onOpen(c.chord)} hitSlop={8} style={styles.count} accessibilityLabel={`Positions for ${name}`}>
          {voicings.length > 1 && voicings.length <= 6 ? (
            voicings.map((_, k) => <View key={k} style={[styles.dot, k === pick && styles.dotOn]} />)
          ) : (
            <Text style={styles.countText}>
              {pick + 1}/{voicings.length}
            </Text>
          )}
          <Ionicons name="chevron-forward" size={11} color={colors.textMuted} />
        </Pressable>
      ) : null}
      {on && (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${c.progress * 100}%` }]} />
        </View>
      )}
    </Pressable>
  );
});

const SWIPE = 28; // px of finger travel that switches the voicing

/**
 * Responder handlers for a horizontal drag: claims the gesture once the finger has moved 8 px
 * more sideways than up or down, so vertical scrolling still works.
 */
function useHorizontalDrag(h: { onGrant?: () => void; onMove: (dx: number) => void; onEnd: (dx: number) => void; onCancel?: () => void }) {
  const start = useRef({ x: 0, y: 0 });
  const dx = (e: GestureResponderEvent) => e.nativeEvent.pageX - start.current.x;
  return {
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      return false;
    },
    onMoveShouldSetResponder: (e: GestureResponderEvent) => {
      const x = Math.abs(dx(e));
      return x > 8 && x > Math.abs(e.nativeEvent.pageY - start.current.y);
    },
    onResponderTerminationRequest: () => false,
    onResponderGrant: () => h.onGrant?.(),
    onResponderMove: (e: GestureResponderEvent) => h.onMove(dx(e)),
    onResponderRelease: (e: GestureResponderEvent) => h.onEnd(dx(e)),
    onResponderTerminate: () => (h.onCancel ?? (() => h.onEnd(0)))(),
  };
}

/** A chord diagram you can swipe left or right to see the chord's other voicings. */
const VoicingSwiper = memo(function VoicingSwiper({ voicings, pick, size, active, onPick, onTap }: {
  voicings: Voicing[];
  pick: number;
  size: number;
  active: boolean;
  onPick: (index: number) => void;
  onTap: () => void;
}) {
  // The diagram owns the touch from the start (a card is a button, and React Native never asks
  // the views inside the current responder about a move). Tap = jump to the chord, sideways =
  // switch voicing, mostly vertical = hand the touch to the page scroll.
  const [dx] = useState(() => new Animated.Value(0));
  const start = useRef({ x: 0, y: 0 });
  const swiping = useRef(false);
  const delta = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX - start.current.x, y: e.nativeEvent.pageY - start.current.y });
  const settle = () => Animated.spring(dx, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();

  const end = (d: number) => {
    swiping.current = false;
    const step = d <= -SWIPE ? 1 : d >= SWIPE ? -1 : 0;
    const next = Math.min(Math.max(pick + step, 0), voicings.length - 1);
    if (next === pick) return settle();
    onPick(next);
    dx.setValue(step * size * 0.6); // the new voicing comes in from the side you swiped towards
    Animated.spring(dx, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
  };

  const opacity = dx.interpolate({ inputRange: [-size, 0, size], outputRange: [0.2, 1, 0.2], extrapolate: 'clamp' });
  return (
    <View
      accessibilityHint="Swipe left or right for other voicings"
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        swiping.current = false;
      }}
      onResponderMove={(e) => {
        const d = delta(e);
        if (!swiping.current && Math.abs(d.x) > 8 && Math.abs(d.x) > Math.abs(d.y)) swiping.current = true;
        if (!swiping.current) return;
        const edge = (d.x > 0 && pick === 0) || (d.x < 0 && pick === voicings.length - 1);
        dx.setValue(edge ? d.x * 0.25 : d.x * 0.8); // resist past the first and last voicing
      }}
      onResponderTerminationRequest={(e) => {
        const d = delta(e);
        return !swiping.current && Math.abs(d.y) > Math.abs(d.x);
      }}
      onResponderRelease={(e) => {
        const d = delta(e);
        if (swiping.current) end(d.x);
        else if (Math.abs(d.x) < 8 && Math.abs(d.y) < 8) onTap();
      }}
      onResponderTerminate={() => {
        swiping.current = false;
        settle();
      }}
    >
      <Animated.View style={{ transform: [{ translateX: dx }], opacity }}>
        <ChordDiagram voicing={voicings[pick]} size={size} active={active} fingers />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.accent },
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
  name: { color: colors.text, fontSize: 25, fontFamily: fonts.extrabold },
  nameOn: { color: colors.accent },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, minHeight: 15 },
  countText: { color: colors.textMuted, fontSize: 11, fontFamily: fonts.semibold },
  progressTrack: { position: 'absolute', left: 12, right: 12, bottom: 5, height: 3, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
});
