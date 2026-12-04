import { memo } from 'react';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import type { Voicing } from '@/music';
import { colors } from '@/theme';

interface Props {
  voicing: Voicing;
  size?: number; // width in px
  active?: boolean;
  leftHanded?: boolean;
}

const FRETS = 5;

/** Guitar chord box: strings vertical (low E on the left), frets horizontal. */
export const ChordDiagram = memo(function ChordDiagram({ voicing, size = 84, active = false, leftHanded = false }: Props) {
  const strings = voicing.frets.length;
  const padX = size * 0.14;
  const top = size * 0.26;
  const w = size - padX * 2;
  const h = size * 1.05;
  const sx = w / (strings - 1);
  const fy = h / FRETS;
  const base = voicing.baseFret;
  const ink = active ? colors.accent : colors.text;
  const dim = colors.textMuted;
  const xOf = (i: number) => padX + (leftHanded ? strings - 1 - i : i) * sx;
  const yOf = (fret: number) => top + (fret - base + 0.5) * fy;

  return (
    <Svg width={size} height={top + h + size * 0.08}>
      {/* nut or position label */}
      {base === 1 ? (
        <Rect x={padX} y={top - 3} width={w} height={4} rx={1.5} fill={ink} />
      ) : (
        <SvgText x={padX - 4} y={top + fy * 0.62} fontSize={size * 0.13} fill={dim} textAnchor="end">
          {base}
        </SvgText>
      )}
      {Array.from({ length: FRETS + 1 }, (_, i) => (
        <Line key={`f${i}`} x1={padX} x2={padX + w} y1={top + i * fy} y2={top + i * fy} stroke={colors.border} strokeWidth={1} />
      ))}
      {Array.from({ length: strings }, (_, i) => (
        <Line key={`s${i}`} x1={xOf(i)} x2={xOf(i)} y1={top} y2={top + h} stroke={colors.textMuted} strokeWidth={i < 3 ? 1.4 : 1} opacity={0.7} />
      ))}
      {voicing.barre && (
        <Rect
          x={Math.min(xOf(voicing.barre.from), xOf(voicing.barre.to)) - sx * 0.32}
          y={yOf(voicing.barre.fret) - fy * 0.3}
          width={Math.abs(xOf(voicing.barre.to) - xOf(voicing.barre.from)) + sx * 0.64}
          height={fy * 0.6}
          rx={fy * 0.3}
          fill={ink}
        />
      )}
      {voicing.frets.map((f, i) => {
        if (f === null)
          return (
            <SvgText key={i} x={xOf(i)} y={top - size * 0.07} fontSize={size * 0.14} fill={dim} textAnchor="middle">
              ×
            </SvgText>
          );
        if (f === 0)
          return <Circle key={i} cx={xOf(i)} cy={top - size * 0.11} r={size * 0.045} stroke={dim} strokeWidth={1.3} fill="none" />;
        if (voicing.barre && f === voicing.barre.fret) return null;
        return <Circle key={i} cx={xOf(i)} cy={yOf(f)} r={sx * 0.34} fill={ink} />;
      })}
    </Svg>
  );
});
