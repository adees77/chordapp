import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';

import { type ChordEvent, type Key, formatChord } from '@/music';
import { colors, radius } from '@/theme';

const PX_PER_SECOND = 56;
const PLAYHEAD = 0.28; // playhead position, share of the lane width

interface Props {
  events: ChordEvent[];
  time: number;
  activeIndex: number;
  shapeKey: Key | null;
}

/** Horizontal chord lane scrolling under a fixed playhead. */
export const ChordLane = memo(function ChordLane({ events, time, activeIndex, shapeKey }: Props) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Glide to the new position over the polling interval for smooth motion.
    Animated.timing(x, {
      toValue: width * PLAYHEAD - time * PX_PER_SECOND,
      duration: 80,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [time, width, x]);

  return (
    <View style={styles.lane} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.track, { transform: [{ translateX: x }] }]}>
        {events.map((e, i) => (
          <Block key={`${e.start}`} event={e} active={i === activeIndex} shapeKey={shapeKey} />
        ))}
      </Animated.View>
      <View pointerEvents="none" style={[styles.playhead, { left: width * PLAYHEAD }]} />
    </View>
  );
});

const Block = memo(function Block({ event, active, shapeKey }: { event: ChordEvent; active: boolean; shapeKey: Key | null }) {
  const w = Math.max(2, (event.end - event.start) * PX_PER_SECOND - 3);
  return (
    <View style={[styles.block, { left: event.start * PX_PER_SECOND, width: w }, active && styles.blockActive, !event.chord && styles.blockRest]}>
      {w > 26 && (
        <Text numberOfLines={1} style={[styles.blockText, active && styles.blockTextActive]}>
          {event.chord ? formatChord(event.chord, { key: shapeKey }) : ''}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  lane: { height: 56, overflow: 'hidden', backgroundColor: colors.surface, borderRadius: radius.md },
  track: { position: 'absolute', top: 8, bottom: 8, left: 0 },
  block: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  blockActive: { backgroundColor: colors.accent },
  blockRest: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border },
  blockText: { color: colors.text, fontWeight: '700', fontSize: 15 },
  blockTextActive: { color: colors.accentText },
  playhead: { position: 'absolute', top: 4, bottom: 4, width: 2, borderRadius: 1, backgroundColor: colors.text },
});
