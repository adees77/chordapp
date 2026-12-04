# Music theory the app implements

Reference for `app/src/music/`. Every rule here has a unit test.

## 1. Notes and pitch classes

- 12 pitch classes per octave, numbered 0–11 from C: C=0, C♯/D♭=1, D=2, D♯/E♭=3, E=4, F=5, F♯/G♭=6, G=7, G♯/A♭=8, A=9, A♯/B♭=10, B=11.
- **Enharmonic** notes (C♯ and D♭) sound the same but are spelled differently. Spelling matters for players: in F major the 4th is B♭, never A♯.
- Internally we compute with numbers; we only turn numbers into names at the very end, with the key in mind (section 5).

## 2. Intervals

Distance in semitones: m2=1, M2=2, m3=3, M3=4, P4=5, tritone=6, P5=7, m6=8, M6=9, m7=10, M7=11.

## 3. Chord qualities (formula = intervals from the root)

| Quality | Symbol | Intervals | Example on C |
|---|---|---|---|
| major | C | 0 4 7 | C E G |
| minor | Cm | 0 3 7 | C E♭ G |
| diminished | Cdim | 0 3 6 | C E♭ G♭ |
| augmented | Caug | 0 4 8 | C E G♯ |
| sus2 | Csus2 | 0 2 7 | C D G |
| sus4 | Csus4 | 0 5 7 | C F G |
| power | C5 | 0 7 | C G |
| dominant 7 | C7 | 0 4 7 10 | C E G B♭ |
| major 7 | Cmaj7 | 0 4 7 11 | C E G B |
| minor 7 | Cm7 | 0 3 7 10 | C E♭ G B♭ |
| half-diminished | Cm7♭5 | 0 3 6 10 | C E♭ G♭ B♭ |
| diminished 7 | Cdim7 | 0 3 6 9 | C E♭ G♭ B♭♭ |
| minor-major 7 | Cm(maj7) | 0 3 7 11 | |
| 6 / m6 | C6 / Cm6 | 0 4 7 9 / 0 3 7 9 | |
| add9 | Cadd9 | 0 4 7 14 | |
| 9 / maj9 / m9 | C9 … | 7th chord + 14 | |
| 7sus4 | C7sus4 | 0 5 7 10 | |

A **slash chord** C/E means a C chord with E in the bass (first inversion).

## 4. Keys, scales, diatonic chords

- **Major scale** steps: W W H W W W H, intervals 0 2 4 5 7 9 11.
- **Natural minor:** 0 2 3 5 7 8 10. Every minor key shares its notes with a **relative major** 3 semitones up (A minor ↔ C major).
- **Diatonic triads in major:** I ii iii IV V vi vii°. In C: C Dm Em F G Am B°.
- **In minor:** i ii° III iv v VI VII, and in practice V (major, from harmonic minor) is very common: Am … E.
- **Roman numerals** describe a chord by its scale degree, so the same progression is recognisable in any key: I–V–vi–IV is C–G–Am–F in C and G–D–Em–C in G. Uppercase = major, lowercase = minor, ° = diminished, ♭VII = chord built a whole step below the tonic (borrowed, very common in rock: B♭ in C).

## 5. Spelling names correctly

1. **Pick the key spelling.** Major keys: C G D A E B F♯ (sharps) and F B♭ E♭ A♭ D♭ G♭ (flats). Between enharmonic keys pick the one with fewer accidentals: D♭ (5♭) over C♯ (7♯), B (5♯) over C♭, and F♯ over G♭ (tie, guitarists prefer F♯). Minor keys use the spelling of their relative major.
2. **Diatonic notes** take the letter of their scale degree, so each letter appears once in the scale.
3. **Chromatic notes** (not in the key): in flat keys use flats; in sharp keys use sharps, **except** the common borrowed degrees ♭III, ♭VI, ♭VII, which are spelled as flats (in G major, F not E♯; in A major, G not F𝄪).
4. Chord **root** follows these rules. Display uses ♯/♭ symbols; ASCII `#`/`b` is accepted on input.

## 6. Transposition

- Move every root and bass by N semitones (mod 12), keep the quality.
- Then re-spell everything in the **new** key (section 5). Transposing a song in F with B♭ up 2 semitones gives G with C, not "A♯→C".
- The key moves with the chords.

## 7. Capo

- A capo on fret *k* raises every shape by *k* semitones. **Shape = sounding chord − k.** The song keeps its real pitch.
- Display: shape names big (what you play), real chords small, plus "Capo 3".
- **Auto capo (Easy):** for k = 0…7 compute the total difficulty of all chord shapes weighted by how long each is played; choose the smallest. Ties go to the lower fret.
- Shape difficulty (guitar): open C A G E D Am Em Dm = 1; G7 C7 D7 A7 E7 Am7 Em7 Dm7, Cadd9, Dsus2/4, Asus2/4, Esus4 = 1.5; F, Bm, B7, F♯m (barre) = 3; other barre chords = 3.5; dim/aug/extended shapes = 4.

## 8. Difficulty levels (simplification)

The same analysis gives three charts.

| Level | Allowed | Mapping |
|---|---|---|
| **Easy** | major, minor | 7/maj7/6/9/add9/sus → triad of the same root; m7, m6, m9 → minor; m7♭5, dim → minor triad of the same root (dim is rare and hard for beginners), aug → major; power chord → major (or minor if the key says so); slash bass dropped. Then merge equal neighbours and auto capo |
| **Medium** | + 7, maj7, m7, sus2, sus4, dim | 9/11/13 → their 7th chord; add9 → triad; 6 → triad; slash bass kept only if the bass is the 3rd or 5th |
| **Hard** | everything detected | no change, original key |

After mapping, chords shorter than one beat are merged into the previous chord.

## 9. Fingerings (voicings)

- **Guitar standard tuning** E2 A2 D3 G3 B3 E4 (MIDI 40 45 50 55 59 64). **Ukulele** G4 C4 E4 A4 (re-entrant, MIDI 67 60 64 69).
- A voicing is a fret per string (`x` = muted, `0` = open) + fingers + barre. Example C major: `x32010`.
- We keep a **curated table of the common shapes** (open shapes, E-shape and A-shape barres) and **generate** the rest: for every fret window of 4 frets, search string combinations that contain all chord tones, have the root (or slash bass) as the lowest note, need ≤ 4 fingers (a barre counts as one) and no unplayable stretches. Rank by: open strings used, lowest position, fewer fingers.
- Left-handed mode mirrors the diagram.

## 10. Rhythm

- **BPM** from the beat grid; **time signature** from downbeats (beats per bar: 3 → 3/4, 4 → 4/4; 6/8 shown when beats come in 2 groups of 3 at a slow tempo).
- The grid view shows one bar per cell with 4 (or 3) beat slots; a chord takes the slots it covers.
