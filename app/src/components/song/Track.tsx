import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";

import { type ChordEvent, type Key, formatChord } from "@/music";
import { type Clock, clockTime } from "@/song/clock";
import { colors, fonts, radius } from "@/theme";

const PX = 46; // px per second
const PLAYHEAD = 0.5; // playhead in the middle: the current chord sits in the centre, like the strip below
/** Seconds per rendered chunk: the track re-renders only when the window moves on by one. */
export const TRACK_CHUNK = 10;
const CHUNK = TRACK_CHUNK;
const HEIGHT = 158;
/** A running track is animated this far ahead in one go (s); playback events restart it. */
const AHEAD = 600;
/** A correction or seek while playing slides into place over this long instead of jumping. */
const CATCH_UP_MS = 300;
const WAVE_MID = 88;
const WAVE_MAX = 60;

interface Props {
  events: ChordEvent[];
  activeIndex: number;
  shapeKey: Key | null;
  beats: number[];
  downbeats: number[];
  wave: number[];
  waveRate: number;
  /** The playback clock: the track moves natively from it. */
  clock: Clock;
  /** floor(time / TRACK_CHUNK): which part of the song to render. */
  chunk: number;
  /** Current time on demand, for taps. */
  now: () => number;
  onSeek: (t: number) => void;
}

/**
 * The song as a scrolling track: waveform, bar lines with numbers, beat dots, chord names at
 * each change and a seconds ruler, sliding under a fixed playhead. Only ~30 s around the
 * playhead is rendered; the window moves in 10 s steps.
 *
 * Motion: while playing, one native linear animation runs far ahead at the playback speed, so
 * it is smooth whatever React is doing. It restarts only when the clock changes (play, pause,
 * seek, speed, a drift correction), sliding into place over 300 ms rather than jumping.
 */
export const Track = memo(function Track(p: Props) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const head = width * PLAYHEAD;

  const { clock } = p;
  useEffect(() => {
    if (!width) return;
    const t = clockTime(clock, Date.now());
    const at = (s: number) => head - s * PX;
    if (!clock.running) {
      const settle = Animated.timing(x, { toValue: at(t), duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      settle.start();
      return () => settle.stop();
    }
    const lead = (CATCH_UP_MS / 1000) * clock.rate;
    const run = Animated.sequence([
      Animated.timing(x, { toValue: at(t + lead), duration: CATCH_UP_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(x, { toValue: at(t + lead + AHEAD), duration: (AHEAD / clock.rate) * 1000, easing: Easing.linear, useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [clock, width, head, x]);

  const chunk = p.chunk;
  const from = (chunk - 1) * CHUNK;
  const to = (chunk + 2) * CHUNK;

  const wavePaths = useMemo(() => {
    const step = 1 / p.waveRate;
    const bar = Math.max(1.5, step * PX * 0.56);
    let d = "";
    const i0 = Math.max(0, Math.floor(from * p.waveRate));
    const i1 = Math.min(p.wave.length, Math.ceil(to * p.waveRate));
    for (let i = i0; i < i1; i++) {
      const v = p.wave[i] / 99;
      const h = 4 + WAVE_MAX * Math.pow(v, 1.6);
      d += `M${(i * step * PX).toFixed(1)} ${(WAVE_MID - h / 2).toFixed(1)}h${bar.toFixed(1)}v${h.toFixed(1)}h${(-bar).toFixed(1)}z`;
    }
    return d;
  }, [p.wave, p.waveRate, from, to]);

  const marks = useMemo(() => {
    const out: React.ReactNode[] = [];
    p.downbeats.forEach((t, i) => {
      if (t < from || t > to) return;
      out.push(
        <View key={`b${i}`} style={[styles.barLine, { left: t * PX }]} />,
      );
      out.push(
        <Text key={`n${i}`} style={[styles.barNumber, { left: t * PX + 5 }]}>
          {i + 1}
        </Text>,
      );
    });
    // seconds ruler: a tick every second, a label every 5 s
    for (let s = Math.max(0, Math.ceil(from)); s <= to; s++) {
      const major = s % 5 === 0;
      out.push(<View key={`s${s}`} style={[styles.secTick, major && styles.secTickMajor, { left: s * PX }]} />);
      if (major) {
        out.push(
          <Text key={`l${s}`} style={[styles.secLabel, { left: s * PX + 4 }]}>
            {`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}
          </Text>,
        );
      }
    }
    const down = new Set(p.downbeats.map((t) => t.toFixed(2)));
    p.beats.forEach((t, i) => {
      if (t < from || t > to) return;
      const isDown = down.has(t.toFixed(2));
      out.push(
        <View
          key={`d${i}`}
          style={[
            isDown ? styles.downDot : styles.beatDot,
            { left: t * PX - (isDown ? 2 : 1.5) },
          ]}
        />,
      );
    });
    p.events.forEach((e, i) => {
      if (!e.chord || e.end < from || e.start > to) return;
      const on = i === p.activeIndex;
      out.push(
        <View
          key={`t${i}`}
          style={[
            styles.changeLine,
            on && styles.changeLineOn,
            { left: e.start * PX },
          ]}
        />,
      );
      out.push(
        <View
          key={`c${i}`}
          style={[styles.chip, on && styles.chipOn, { left: e.start * PX + 2 }]}
        >
          <Text style={[styles.chipText, on && styles.chipTextOn]}>
            {formatChord(e.chord, { key: p.shapeKey })}
          </Text>
        </View>,
      );
    });
    return out;
  }, [p.beats, p.downbeats, p.events, p.activeIndex, p.shapeKey, from, to]);

  const seek = (e: GestureResponderEvent) =>
    p.onSeek(Math.max(0, p.now() + (e.nativeEvent.locationX - head) / PX));
  const waveWidth = to * PX;

  return (
    <View
      style={styles.root}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Pressable
        onPress={seek}
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Chord track, tap to seek"
      >
        <Animated.View
          style={[styles.layer, { width: waveWidth, transform: [{ translateX: x }] }]}
        >
          <Svg
            width={waveWidth}
            height={HEIGHT}
            style={StyleSheet.absoluteFill}
          >
            <Path d={wavePaths} fill={colors.waveIdle} />
          </Svg>
          {marks}
        </Animated.View>
        {/* played part: the same waveform in the accent colour, clipped at the playhead */}
        <View pointerEvents="none" style={[styles.played, { width: head }]}>
          <Animated.View
            style={[styles.layer, { width: waveWidth, transform: [{ translateX: x }] }]}
          >
            <Svg
              width={waveWidth}
              height={HEIGHT}
              style={StyleSheet.absoluteFill}
            >
              <Path d={wavePaths} fill={colors.accent} />
            </Svg>
          </Animated.View>
        </View>
        <View
          pointerEvents="none"
          style={[styles.playhead, { left: head - 1 }]}
        />
        <View
          pointerEvents="none"
          style={[styles.playheadKnob, { left: head - 5 }]}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    height: HEIGHT,
    borderRadius: radius.lg - 4,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  // As wide as the rendered part: on iOS an absolutely placed label can't be wider than the
  // room its parent leaves it, so a 1 px layer squeezed the chord names to nothing.
  layer: { position: "absolute", top: 0, bottom: 0, left: 0 },
  played: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  barLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: colors.waveIdle,
  },
  barNumber: {
    position: "absolute",
    top: 3,
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: fonts.semibold,
  },
  secTick: {
    position: "absolute",
    bottom: 0,
    width: 1,
    height: 4,
    backgroundColor: "#3A3A4A",
  },
  secTickMajor: { height: 8, backgroundColor: colors.waveIdle },
  secLabel: {
    position: "absolute",
    bottom: 1,
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: fonts.semibold,
  },
  beatDot: {
    position: "absolute",
    bottom: 22,
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#5A5A6C",
  },
  downDot: {
    position: "absolute",
    bottom: 22,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.text,
  },
  changeLine: {
    position: "absolute",
    top: 24,
    bottom: 36,
    width: 1,
    backgroundColor: "#3A3A4A",
  },
  changeLineOn: { backgroundColor: colors.accent },
  chip: {
    position: "absolute",
    top: 24,
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: colors.surfaceRaised,
    justifyContent: "center",
  },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontSize: 15, fontFamily: fonts.extrabold },
  chipTextOn: { color: colors.accentText },
  playhead: {
    position: "absolute",
    top: 18,
    bottom: 0,
    width: 2,
    borderRadius: 1,
    backgroundColor: "#fff",
  },
  playheadKnob: {
    position: "absolute",
    top: 13,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#fff",
  },
});
