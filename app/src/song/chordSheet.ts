import { type Chord, type Key, formatChord, formatKey, sameChord } from '@/music';

import type { BeatCell } from './useChart';

export interface SheetInfo {
  title: string;
  artist: string;
  youtubeId: string;
  /** Key the song sounds in and key of the shapes played (differ with a capo). */
  soundingKey: Key | null;
  shapeKey: Key | null;
  capo: number;
  meter: string;
}

const BARS_PER_LINE = 4;

/** Chord names in one bar: the chord on beat 1, then each change. "N.C." for silence. */
function barText(bar: BeatCell[], key: Key | null): string {
  const names: (Chord | null)[] = [];
  bar.forEach((cell, i) => {
    if (i === 0 || !sameChord(cell.chord, names[names.length - 1])) names.push(cell.chord);
  });
  return names.map((c) => formatChord(c, { key, unicode: false })).join(' ');
}

/**
 * Plain-text chord chart to share or paste: a header, then bars, four to a line,
 * with runs of identical lines folded into "x3". Leading and trailing silence is dropped.
 */
export function chordSheet(info: SheetInfo, bars: BeatCell[][]): string {
  let first = bars.findIndex((b) => b.some((c) => c.chord));
  let last = bars.length - 1;
  while (last >= 0 && !bars[last].some((c) => c.chord)) last--;
  if (first < 0) first = 0;
  const texts = bars.slice(first, last + 1).map((b) => barText(b, info.shapeKey));

  const width = Math.max(1, ...texts.map((t) => t.length));
  const lines: string[] = [];
  for (let i = 0; i < texts.length; i += BARS_PER_LINE) {
    lines.push(`| ${texts.slice(i, i + BARS_PER_LINE).map((t) => t.padEnd(width)).join(' | ')} |`);
  }
  const folded: string[] = [];
  for (let i = 0; i < lines.length; ) {
    let n = 1;
    while (i + n < lines.length && lines[i + n] === lines[i]) n++;
    folded.push(n > 1 ? `${lines[i]}  x${n}` : lines[i]);
    i += n;
  }

  const fmtKey = (k: Key | null) => (k ? formatKey(k, { unicode: false }) : null);
  const head = [`${info.title}${info.artist ? ` - ${info.artist}` : ''}`];
  const meta = [fmtKey(info.soundingKey) && `Key: ${fmtKey(info.soundingKey)}`, `Time: ${info.meter}`];
  if (info.capo > 0) meta.push(`Capo ${info.capo} (shapes in ${fmtKey(info.shapeKey) ?? '?'})`);
  head.push(meta.filter(Boolean).join(' · '));
  return [...head, '', ...folded, '', `https://youtu.be/${info.youtubeId}`].join('\n');
}
