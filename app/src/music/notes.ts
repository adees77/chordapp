/** Pitch class: 0 = C, 1 = C♯/D♭ … 11 = B. */
export type PitchClass = number;

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';

/** A spelled note: letter plus accidental in semitones (-2 = 𝄫, -1 = ♭, 0, 1 = ♯, 2 = 𝄪). */
export interface NoteName {
  letter: Letter;
  accidental: number;
}

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export const LETTER_PC: Readonly<Record<Letter, PitchClass>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export const mod12 = (n: number): PitchClass => ((n % 12) + 12) % 12;

export function noteToPc(n: NoteName): PitchClass {
  return mod12(LETTER_PC[n.letter] + n.accidental);
}

/** Parses "C", "c#", "Db", "B♭", "F𝄪". Returns null when the text is not a note. */
export function parseNote(text: string): NoteName | null {
  const m = /^([A-Ga-g])([#♯b♭𝄪𝄫x]*)$/.exec(text.trim());
  if (!m) return null;
  const letter = m[1].toUpperCase() as Letter;
  let accidental = 0;
  for (const ch of m[2]) {
    if (ch === '#' || ch === '♯') accidental += 1;
    else if (ch === 'b' || ch === '♭') accidental -= 1;
    else if (ch === 'x' || ch === '𝄪') accidental += 2;
    else if (ch === '𝄫') accidental -= 2;
  }
  return { letter, accidental };
}

export interface FormatOptions {
  /** Use ♯ ♭ symbols (default) or ASCII # b. */
  unicode?: boolean;
}

export function formatNote(n: NoteName, opts: FormatOptions = {}): string {
  const unicode = opts.unicode ?? true;
  const sharp = unicode ? '♯' : '#';
  const flat = unicode ? '♭' : 'b';
  if (n.accidental === 2) return n.letter + (unicode ? '𝄪' : '##');
  if (n.accidental === -2) return n.letter + (unicode ? '𝄫' : 'bb');
  if (n.accidental > 0) return n.letter + sharp.repeat(n.accidental);
  if (n.accidental < 0) return n.letter + flat.repeat(-n.accidental);
  return n.letter;
}

/** Spell a pitch class with the given letter (e.g. pc 1 with letter D gives D♭). */
export function spellWithLetter(pc: PitchClass, letter: Letter): NoteName {
  let diff = mod12(pc - LETTER_PC[letter]);
  if (diff > 6) diff -= 12;
  return { letter, accidental: diff };
}

export function letterIndex(letter: Letter): number {
  return LETTERS.indexOf(letter);
}

export function letterAt(start: Letter, steps: number): Letter {
  return LETTERS[(((letterIndex(start) + steps) % 7) + 7) % 7];
}
