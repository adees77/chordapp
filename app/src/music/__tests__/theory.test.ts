import {
  type ChordEvent,
  type Key,
  applyCapo,
  chordPitchClasses,
  estimateKey,
  formatChord,
  formatKey,
  keyScale,
  keySignature,
  formatNote,
  chordTones,
  QUALITY_INTERVALS,
  parseChord,
  parseNote,
  romanNumeral,
  simplifyChord,
  simplifyTimeline,
  spellInKey,
  suggestCapo,
  transposeChord,
  transposeKey,
} from '..';

const key = (name: string): Key => {
  const minor = name.endsWith('m');
  const n = parseNote(minor ? name.slice(0, -1) : name)!;
  const pc = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const)[n.letter] + n.accidental;
  return { tonic: ((pc % 12) + 12) % 12, mode: minor ? 'minor' : 'major' };
};
const c = (label: string) => parseChord(label);
const fmt = (label: string, k?: string) => formatChord(c(label), { key: k ? key(k) : null });
const scale = (k: string) => keyScale(key(k)).map((n) => formatNote(n)).join(' ');

describe('notes and keys', () => {
  test('major scales are spelled with each letter once', () => {
    expect(scale('C')).toBe('C D E F G A B');
    expect(scale('F')).toBe('F G A B♭ C D E');
    expect(scale('D')).toBe('D E F♯ G A B C♯');
    expect(scale('Eb')).toBe('E♭ F G A♭ B♭ C D');
    expect(scale('F#')).toBe('F♯ G♯ A♯ B C♯ D♯ E♯');
  });

  test('minor scales use the relative major notes', () => {
    expect(scale('Am')).toBe('A B C D E F G');
    expect(scale('Dm')).toBe('D E F G A B♭ C');
    expect(scale('Bm')).toBe('B C♯ D E F♯ G A');
  });

  test('enharmonic key choice prefers fewer accidentals', () => {
    expect(formatKey({ tonic: 1, mode: 'major' })).toBe('D♭');
    expect(formatKey({ tonic: 6, mode: 'major' })).toBe('F♯');
    expect(formatKey({ tonic: 11, mode: 'major' })).toBe('B');
    expect(formatKey({ tonic: 10, mode: 'minor' })).toBe('B♭m');
    expect(formatKey({ tonic: 1, mode: 'minor' })).toBe('C♯m');
    expect(formatKey({ tonic: 8, mode: 'minor' })).toBe('G♯m');
  });

  test('key signatures', () => {
    expect(keySignature(key('G'))).toBe(1);
    expect(keySignature(key('Bb'))).toBe(-2);
    expect(keySignature(key('Em'))).toBe(1);
    expect(keySignature(key('Cm'))).toBe(-3);
  });

  test('chromatic notes are spelled by context', () => {
    const name = (pc: number, k: string) => formatNote(spellInKey(pc, key(k)));
    expect(name(10, 'C')).toBe('B♭'); // ♭VII in C
    expect(name(5, 'G')).toBe('F'); // ♭VII in G, not E♯
    expect(name(8, 'C')).toBe('A♭'); // ♭VI
    expect(name(8, 'Am')).toBe('G♯'); // leading tone in A minor
    expect(name(1, 'Dm')).toBe('C♯'); // leading tone in D minor, not D♭
    expect(name(6, 'F')).toBe('G♭'); // flat key, other chromatic note
    expect(name(1, 'G')).toBe('C♯'); // sharp key, other chromatic note
  });
});

describe('chord parsing and formatting', () => {
  test('common labels', () => {
    expect(c('Am7')).toEqual({ root: 9, quality: 'min7', bass: null });
    expect(c('C#m7b5')).toEqual({ root: 1, quality: 'm7b5', bass: null });
    expect(c('B♭maj7')).toEqual({ root: 10, quality: 'maj7', bass: null });
    expect(c('G/B')).toEqual({ root: 7, quality: 'maj', bass: 11 });
    expect(c('Fsus')).toEqual({ root: 5, quality: 'sus4', bass: null });
    expect(c('E5')).toEqual({ root: 4, quality: '5', bass: null });
  });

  test('Harte labels from analysis tools', () => {
    expect(c('A:min7')).toEqual({ root: 9, quality: 'min7', bass: null });
    expect(c('C:maj/3')).toEqual({ root: 0, quality: 'maj', bass: 4 });
    expect(c('B:hdim7')).toEqual({ root: 11, quality: 'm7b5', bass: null });
  });

  test('no chord and junk', () => {
    expect(c('N')).toBeNull();
    expect(c('H7')).toBeNull();
    expect(c('Cblah')).toBeNull();
    expect(formatChord(null)).toBe('N.C.');
  });

  test('pitch classes', () => {
    expect(chordPitchClasses(c('C')!)).toEqual([0, 4, 7]);
    expect(chordPitchClasses(c('G7')!)).toEqual([7, 11, 2, 5]);
    expect(chordPitchClasses(c('D/F#')!)).toEqual([2, 6, 9]);
  });

  test('roots are spelled by key', () => {
    expect(fmt('A#', 'F')).toBe('B♭');
    expect(fmt('Gb', 'D')).toBe('F♯');
    expect(fmt('C#m7b5', 'D')).toBe('C♯m7♭5');
    expect(fmt('D/F#', 'G')).toBe('D/F♯');
  });
});

describe('transposition', () => {
  test('F major song up 2 becomes G with correct spelling', () => {
    const from = key('F');
    const to = transposeKey(from, 2);
    const chords = ['F', 'Bb', 'C7', 'Dm'].map((l) => formatChord(transposeChord(c(l)!, 2), { key: to }));
    expect(formatKey(to)).toBe('G');
    expect(chords).toEqual(['G', 'C', 'D7', 'Em']);
  });

  test('down a semitone from E lands in flat spelling (E♭)', () => {
    const to = transposeKey(key('E'), -1);
    const chords = ['E', 'A', 'B', 'C#m'].map((l) => formatChord(transposeChord(c(l)!, -1), { key: to }));
    expect(chords).toEqual(['E♭', 'A♭', 'B♭', 'Cm']);
  });

  test('slash bass moves too', () => {
    expect(formatChord(transposeChord(c('C/E')!, 7), { key: key('G') })).toBe('G/B');
  });
});

describe('roman numerals', () => {
  const rn = (l: string, k: string) => romanNumeral(c(l)!, key(k));
  test('pop progression in two keys', () => {
    expect(['C', 'G', 'Am', 'F'].map((l) => rn(l, 'C'))).toEqual(['I', 'V', 'vi', 'IV']);
    expect(['G', 'D', 'Em', 'C'].map((l) => rn(l, 'G'))).toEqual(['I', 'V', 'vi', 'IV']);
  });
  test('borrowed and minor-key chords', () => {
    expect(rn('Bb', 'C')).toBe('♭VII');
    expect(rn('Bdim', 'C')).toBe('vii°');
    expect(rn('Bm7b5', 'C')).toBe('viiø');
    expect(rn('E', 'Am')).toBe('V');
    expect(rn('C', 'Am')).toBe('III');
    expect(rn('G#dim', 'Am')).toBe('♯vii°');
    expect(rn('F#', 'C')).toBe('♯IV');
  });
});

describe('difficulty levels', () => {
  test('easy collapses everything to triads', () => {
    expect(fmt2(simplifyChord(c('Am7'), 'easy'))).toBe('Am');
    expect(fmt2(simplifyChord(c('Cmaj9'), 'easy'))).toBe('C');
    expect(fmt2(simplifyChord(c('G/B'), 'easy'))).toBe('G');
    expect(fmt2(simplifyChord(c('Bm7b5'), 'easy'))).toBe('Bm');
    expect(fmt2(simplifyChord(c('Dsus4'), 'easy'))).toBe('D');
  });

  test('power chords take their third from the key', () => {
    expect(fmt2(simplifyChord(c('E5'), 'easy', key('Am')))).toBe('Em');
    expect(fmt2(simplifyChord(c('C5'), 'easy', key('C')))).toBe('C');
    expect(fmt2(simplifyChord(c('A5'), 'easy'))).toBe('A');
  });

  test('medium keeps sevenths, drops extensions, keeps 3rd/5th bass only', () => {
    expect(fmt2(simplifyChord(c('Am9'), 'medium'))).toBe('Am7');
    expect(fmt2(simplifyChord(c('G13'), 'medium'))).toBe('G7');
    expect(fmt2(simplifyChord(c('C/E'), 'medium'))).toBe('C/E');
    expect(fmt2(simplifyChord(c('C/D'), 'medium'))).toBe('C');
  });

  test('hard changes nothing', () => {
    expect(fmt2(simplifyChord(c('F#m7b5/C'), 'hard'))).toBe('F♯m7♭5/C');
  });

  test('timeline merges equal neighbours and slivers shorter than half a beat', () => {
    const ev: ChordEvent[] = [
      { start: 0, end: 2, chord: c('Am7') },
      { start: 2, end: 4, chord: c('Am') },
      { start: 4, end: 4.2, chord: c('G') }, // sliver, under half a beat
      { start: 4.2, end: 6, chord: c('Fmaj7') },
    ];
    const easy = simplifyTimeline(ev, 'easy', { beatDuration: 0.5 });
    expect(easy.map((e) => [e.start, e.end, fmt2(e.chord)])).toEqual([
      [0, 4.2, 'Am'],
      [4.2, 6, 'F'],
    ]);
  });

  test('a one-beat chord a little shorter than the average beat stays (Bm-Bm-Bm-G loop)', () => {
    const ev: ChordEvent[] = [
      { start: 0, end: 2.46, chord: c('Bm') },
      { start: 2.46, end: 3.24, chord: c('G') }, // 0.78 s, average beat 0.82 s
      { start: 3.24, end: 5.7, chord: c('Bm') },
    ];
    const easy = simplifyTimeline(ev, 'easy', { beatDuration: 0.82 });
    expect(easy.map((e) => fmt2(e.chord))).toEqual(['Bm', 'G', 'Bm']);
  });
});

describe('capo', () => {
  test('Eb song: capo 1 (D A Bm G) and capo 3 (C G Am F) tie, lower fret wins', () => {
    const ev: ChordEvent[] = ['Eb', 'Bb', 'Cm', 'Ab'].map((l, i) => ({ start: i * 2, end: i * 2 + 2, chord: c(l) }));
    const s = suggestCapo(ev);
    expect(s.capo).toBe(1);
    expect(applyCapo(ev, 1).map((e) => fmt2(e.chord))).toEqual(['D', 'A', 'Bm', 'G']);
    expect(applyCapo(ev, 3).map((e) => fmt2(e.chord))).toEqual(['C', 'G', 'Am', 'F']);
  });

  test('a long barre chord tips the choice', () => {
    // Bm held for most of the song makes capo 3 (Am) better than capo 1 (Bm).
    const ev: ChordEvent[] = [
      { start: 0, end: 1, chord: c('Eb') },
      { start: 1, end: 9, chord: c('Cm') },
    ];
    expect(suggestCapo(ev).capo).toBe(3);
  });

  test('an open-chord song needs no capo', () => {
    const ev: ChordEvent[] = ['G', 'D', 'Em', 'C'].map((l, i) => ({ start: i, end: i + 1, chord: c(l) }));
    expect(suggestCapo(ev).capo).toBe(0);
  });
});

describe('key estimation', () => {
  const hist = (labels: string[]) => {
    const h = new Array(12).fill(0);
    for (const l of labels) {
      const ch = c(l)!;
      for (const pc of chordPitchClasses(ch)) h[pc] += 1;
      h[ch.root] += 0.5;
    }
    return h;
  };
  test('I–V–vi–IV in G is G major', () => {
    expect(formatKey(estimateKey(hist(['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'G'])).key)).toBe('G');
  });
  test('i–VI–III–VII with V is A minor', () => {
    expect(formatKey(estimateKey(hist(['Am', 'F', 'C', 'G', 'Am', 'E', 'Am', 'Dm', 'E', 'Am'])).key)).toBe('Am');
  });
});

function fmt2(ch: ReturnType<typeof parseChord>) {
  return formatChord(ch);
}

describe('chord tones', () => {
  const names = (root: string, q: Parameters<typeof chordTones>[1]) =>
    chordTones(parseNote(root)!, q).map((t) => `${formatNote(t.note)}:${t.degree}`).join(' ');
  test('spells by degree, not by the nearest key', () => {
    expect(names('F#', 'm7b5')).toBe('F♯:1 A:♭3 C:♭5 E:♭7');
    expect(names('C', 'dim7')).toBe('C:1 E♭:♭3 G♭:♭5 B𝄫:𝄫7');
    expect(names('C', 'aug')).toBe('C:1 E:3 G♯:♯5');
    expect(names('Eb', '9')).toBe('E♭:1 G:3 B♭:5 D♭:♭7 F:9');
    expect(names('A', 'min6')).toBe('A:1 C:♭3 E:5 F♯:6');
  });
  test('every quality has a degree for each interval', () => {
    for (const q of Object.keys(QUALITY_INTERVALS) as (keyof typeof QUALITY_INTERVALS)[]) {
      expect(chordTones(parseNote('C')!, q).every((t) => t.degree.length > 0)).toBe(true);
    }
  });
});
