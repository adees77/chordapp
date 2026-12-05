import { memo } from 'react';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { type Voicing, suggestFingers } from '@/music';
import { usePrefs } from '@/storage/prefs';
import { colors, fonts } from '@/theme';

interface Props {
  voicing: Voicing;
  size?: number; // width in px
  active?: boolean;
  /** Mirror the diagram; defaults to the app's left-handed setting. */
  leftHanded?: boolean;
  /** Show finger numbers inside the dots. */
  fingers?: boolean;
}

/** Frets shown: four, or more when a wide shape needs them. */
const MIN_FRETS = 4;

/** Guitar chord box: strings vertical (low E on the left), frets horizontal. */
export const ChordDiagram = memo(function ChordDiagram({ voicing, size = 80, active = false, leftHanded: leftProp, fingers = true }: Props) {
  const prefs = usePrefs();
  const leftHanded = leftProp ?? prefs.leftHanded;
  const strings = voicing.frets.length;
  // Strings keep the guitar spacing; a ukulele box (4 strings) is narrower and centred.
  const full = size - size * 0.21 - size * 0.07;
  const sx = full / 5;
  const gw = sx * (strings - 1);
  const padL = size * 0.21 + (full - gw) / 2;
  const top = size * 0.24;
  const gh = size;
  const base = voicing.baseFret;
  const highest = Math.max(base, ...voicing.frets.filter((f): f is number => f !== null && f > 0));
  const FRETS = Math.max(MIN_FRETS, highest - base + 1);
  const fy = gh / FRETS;
  const ink = active ? colors.accent : colors.text;
  const r = sx * 0.4;
  const xOf = (i: number) => padL + (leftHanded ? strings - 1 - i : i) * sx;
  const yOf = (fret: number) => top + (fret - base + 0.5) * fy;
  const finger = fingers ? suggestFingers(voicing) : null;
  const label = (x: number, y: number, n: number | null | undefined, key: string) =>
    n ? (
      <SvgText key={key} x={x} y={y + r * 0.42} fontSize={r * 1.15} fontFamily={fonts.bold} fill={colors.bg} textAnchor="middle">
        {n}
      </SvgText>
    ) : null;

  return (
    <Svg width={size} height={top + gh + size * 0.06}>
      <Rect x={padL} y={top} width={gw} height={gh} rx={3} fill="#ffffff" fillOpacity={0.035} />
      {Array.from({ length: FRETS }, (_, i) => (
        <Line key={`f${i}`} x1={padL} x2={padL + gw} y1={top + (i + 1) * fy} y2={top + (i + 1) * fy} stroke={colors.border} strokeWidth={1.2} />
      ))}
      {base === 1 ? (
        <Rect x={padL - 1} y={top - 3.5} width={gw + 2} height={4} rx={2} fill={colors.text} />
      ) : (
        <SvgText x={padL - 5} y={top + fy * 0.62} fontSize={size * 0.1} fontFamily={fonts.semibold} fill={colors.textMuted} textAnchor="end">
          {`${base}fr`}
        </SvgText>
      )}
      {Array.from({ length: strings }, (_, i) => (
        <Line key={`s${i}`} x1={xOf(i)} x2={xOf(i)} y1={top} y2={top + gh} stroke="#8a8a9c" strokeOpacity={0.75} strokeWidth={1.9 - i * 0.18} />
      ))}
      {voicing.barre && (
        <>
          <Rect
            x={Math.min(xOf(voicing.barre.from), xOf(voicing.barre.to)) - r}
            y={yOf(voicing.barre.fret) - r}
            width={Math.abs(xOf(voicing.barre.to) - xOf(voicing.barre.from)) + 2 * r}
            height={2 * r}
            rx={r}
            fill={ink}
          />
          {label(xOf(voicing.barre.from), yOf(voicing.barre.fret), 1, 'barre')}
        </>
      )}
      {voicing.frets.map((f, i) => {
        if (f === null)
          return (
            <SvgText key={i} x={xOf(i)} y={top - 6} fontSize={size * 0.13} fill={colors.textMuted} textAnchor="middle">
              ×
            </SvgText>
          );
        if (f === 0) return <Circle key={i} cx={xOf(i)} cy={top - 9} r={size * 0.035} stroke={colors.textMuted} strokeWidth={1.3} fill="none" />;
        if (voicing.barre && f === voicing.barre.fret) return null;
        return [<Circle key={i} cx={xOf(i)} cy={yOf(f)} r={r} fill={ink} />, label(xOf(i), yOf(f), finger?.[i], `n${i}`)];
      })}
    </Svg>
  );
});
