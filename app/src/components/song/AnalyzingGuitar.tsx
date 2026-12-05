import { memo, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Rect } from 'react-native-svg';

import { colors, fonts } from '@/theme';

/**
 * A little guitar that plays while a song is analysed: a chord shape lights up on the neck,
 * the strings get strummed and notes float out of the sound hole. Purely decorative.
 * With Reduce Motion on, only the chord shapes change (a fade, nothing moves).
 */

const W = 300;
const H = 120;
const STRING_Y = [51, 54.6, 58.2, 61.8, 65.4, 69]; // high e at the top, low E at the bottom
const STRING_FROM = 59;
const STRING_TO = 284;
const NUT_X = 268;
const FRET_W = 15;
const STRUM_EVERY = 1800; // ms, one chord per strum
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** [string index (0 = high e), fret] dots for a few first chords. */
const SHAPES: { name: string; dots: [number, number][] }[] = [
  { name: 'C', dots: [[1, 1], [3, 2], [4, 3]] },
  { name: 'G', dots: [[0, 3], [4, 2], [5, 3]] },
  { name: 'Am', dots: [[1, 1], [2, 2], [3, 2]] },
  { name: 'Em', dots: [[3, 2], [4, 2]] },
  { name: 'D', dots: [[0, 2], [1, 3], [2, 2]] },
];

const dotX = (fret: number) => NUT_X - FRET_W * fret + FRET_W / 2;

function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

export const AnalyzingGuitar = memo(function AnalyzingGuitar() {
  const reduce = useReduceMotion();
  const [shape, setShape] = useState(0);
  const [strings] = useState(() => STRING_Y.map(() => new Animated.Value(0)));
  const [notes] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  // Interpolations are made once: a new one on every render would detach and stop the animation.
  const [noteStyles] = useState(() =>
    notes.map((v, i) => ({
      opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 0.8, 0] }),
      transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -64] }) },
        { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? 10 : -10, i % 2 ? 4 : -4] }) },
      ],
    })),
  );

  // One chord per strum.
  useEffect(() => {
    const id = setInterval(() => setShape((s) => (s + 1) % SHAPES.length), STRUM_EVERY);
    return () => clearInterval(id);
  }, []);

  // Strum: low E to high e, 40 ms apart, each string wobbles and settles.
  useEffect(() => {
    if (reduce) return;
    const wobble = (v: Animated.Value) =>
      Animated.sequence(
        [1.6, -1.3, 1, -0.7, 0.4, 0].map((toValue) => Animated.timing(v, { toValue, duration: 55, easing: Easing.linear, useNativeDriver: true })),
      );
    const strum = Animated.loop(
      Animated.sequence([Animated.stagger(40, [...strings].reverse().map(wobble)), Animated.delay(STRUM_EVERY - 40 * 5 - 55 * 6)]),
    );
    strum.start();
    return () => strum.stop();
  }, [reduce, strings]);

  // Notes rise out of the sound hole, one after another.
  useEffect(() => {
    if (reduce) return;
    const loops = notes.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 700),
          Animated.timing(v, { toValue: 1, duration: 2100, easing: Easing.linear, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
          Animated.delay((2 - i) * 700),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduce, notes]);

  const current = SHAPES[shape];

  // One value for the life of the guitar, restarted on every chord change.
  const [chordIn] = useState(() => new Animated.Value(1));
  const [dotScale] = useState(() => chordIn.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }));
  const [nameRise] = useState(() => chordIn.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }));
  useEffect(() => {
    chordIn.setValue(0);
    Animated.timing(chordIn, { toValue: 1, duration: 220, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [shape, chordIn]);

  return (
    <View style={styles.root} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {/* body */}
        <Ellipse cx={74} cy={60} rx={58} ry={50} fill={colors.surfaceRaised} stroke={colors.border} strokeWidth={2} />
        <Ellipse cx={136} cy={60} rx={40} ry={38} fill={colors.surfaceRaised} stroke={colors.border} strokeWidth={2} />
        <Ellipse cx={74} cy={60} rx={50} ry={42} fill={colors.surfaceRaised} />
        <Circle cx={120} cy={60} r={18} fill={colors.bg} stroke={colors.accent} strokeOpacity={0.5} strokeWidth={2} />
        <Rect x={52} y={46} width={9} height={28} rx={2} fill={colors.border} />
        {/* neck and frets */}
        <Rect x={160} y={47} width={110} height={26} rx={3} fill="#24242F" />
        {[1, 2, 3, 4, 5, 6, 7].map((f) => (
          <Line key={f} x1={NUT_X - FRET_W * f} y1={47} x2={NUT_X - FRET_W * f} y2={73} stroke={colors.border} strokeWidth={1.5} />
        ))}
        <Rect x={NUT_X - 1} y={46} width={4} height={28} rx={1} fill={colors.textMuted} />
        <Circle cx={dotX(3)} cy={60} r={2} fill={colors.border} />
        <Circle cx={dotX(5)} cy={60} r={2} fill={colors.border} />
        {/* headstock and tuners */}
        <Rect x={272} y={42} width={26} height={36} rx={6} fill="#24242F" />
        {[48, 60, 72].map((y) => (
          <Circle key={y} cx={290} cy={y} r={2.5} fill={colors.textMuted} />
        ))}
      </Svg>

      {/* strings over the drawing, so they can move on the native thread */}
      {STRING_Y.map((y, i) => (
        <Animated.View
          key={y}
          style={[styles.string, { top: y - 0.5, height: i > 2 ? 1.4 : 1, transform: [{ translateY: strings[i] }] }]}
        />
      ))}

      {/* the chord being played: its dots and name fade and settle in */}
      {current.dots.map(([str, fret]) => (
        <Animated.View
          key={`${str}-${fret}`}
          style={[styles.dot, { left: dotX(fret) - 3, top: STRING_Y[str] - 3, opacity: chordIn, transform: [{ scale: dotScale }] }]}
        />
      ))}
      <Animated.Text style={[styles.chord, { opacity: chordIn, transform: [{ translateY: nameRise }] }]}>{current.name}</Animated.Text>

      {noteStyles.map((style, i) => (
        <Animated.Text key={i} style={[styles.note, style]}>
          {i === 1 ? '♫' : '♪'}
        </Animated.Text>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { width: W, height: H },
  string: { position: 'absolute', left: STRING_FROM, width: STRING_TO - STRING_FROM, backgroundColor: '#B9B9C8', opacity: 0.85 },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  chord: { position: 'absolute', left: 190, top: 16, width: 60, textAlign: 'center', color: colors.accent, fontSize: 16, fontFamily: fonts.extrabold },
  note: { position: 'absolute', left: 112, top: 34, color: colors.accent, fontSize: 18, fontFamily: fonts.bold },
});
