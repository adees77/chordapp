# Chord engine: how we extract chords from audio

This document fixes the methodology for the core feature. Code in `server/` (analysis) and `app/src/music/` (theory on the device) must follow it.

## 1. What the engine outputs

One analysis per song, computed once and cached by source id:

```json
{
  "source": { "type": "youtube", "id": "dQw4w9WgXcQ" },
  "duration": 213.4,
  "bpm": 92.1,
  "timeSignature": 4,
  "key": { "tonic": "A", "mode": "minor", "confidence": 0.81 },
  "beats":     [0.42, 1.07, 1.72],
  "downbeats": [0.42, 3.02],
  "chords": [
    { "start": 0.42, "end": 2.60, "root": "A", "quality": "min7", "bass": null, "confidence": 0.86 }
  ],
  "loop": { "chords": ["Am", "F", "C", "G"], "bars": 4, "coverage": 0.72 },
  "engine": "chordino-1+beatthis-1"
}
```

The server always returns the **richest** chords it can find ("Hard" level). Simplification (Easy/Medium), transposition, capo and spelling are done on the phone (`app/src/music/`), so they cost nothing and work offline.

## 2. Licensing rules (commercial app)

Code licence and **model weights licence are different things**. We only ship what is cleared for commercial use.

| Component | Use | Code | Weights | Decision |
|---|---|---|---|---|
| NNLS Chroma + Chordino (QMUL) | chroma + chord decoding | GPL-2.0+ | no NN weights | ✅ server-side only (we do not distribute it). Credit QMUL in the About screen, as the authors ask |
| Beat This! (CPJKU, ISMIR 2024) | beats, downbeats, BPM | MIT | MIT | ✅ |
| librosa | audio I/O, HPSS, CQT | ISC | – | ✅ |
| BTC-ISMIR19 | chord transformer | MIT | reported CC BY-NC-SA | ❌ weights. Architecture can be reused with **our own** weights |
| madmom | chords/beats | BSD | CC BY-NC-SA | ❌ weights |
| Essentia | key/chords | AGPL | mostly non-commercial | ❌ |
| Demucs / HTDemucs | stem separation | MIT | unclear (trained on MUSDB, "research purpose") | ⚠️ not in v1. Revisit if the weight terms are confirmed |

Sources: [BTC](https://github.com/jayg996/BTC-ISMIR19), [BTC weights note](https://huggingface.co/cstr/btc-chords-GGUF), [Beat This!](https://pypi.org/project/beat-this/), [NNLS Chroma](https://code.soundsoftware.ac.uk/projects/nnls-chroma), [Demucs weights question](https://huggingface.co/adefossez/HTDemucs/discussions/1).

## 3. Pipeline v1 (MVP)

```
audio (any source) ──► decode to mono 44.1 kHz (ffmpeg)
   ├─► Beat This!      → beats, downbeats → BPM, time signature
   └─► HPSS (librosa)  → harmonic part (drums removed)
           └─► NNLS Chroma → bass + treble chroma, 12 bins each, ~46 ms frames
                   └─► Chordino decoding (HMM, Viterbi) → raw chord segments
                           └─► post-processing (section 4) → final JSON
audio file deleted
```

Why this stack:
- **Chordino is a proven baseline**: NNLS Chroma is the approach Chordify started from. It works on full mixes without a neural net and runs on CPU (no GPU bill).
- **HPSS instead of Demucs**: removing drums gives most of the gain for hip-hop beats, with no licence risk and on CPU.
- **Beat This!** is the current open state of the art for beats and downbeats and is MIT end to end.

## 4. Post-processing (where quality is won)

1. **Beat sync.** Snap every chord change to the nearest beat. Inside one beat keep the chord with the most frames. Chord players think in beats, not milliseconds.
2. **Minimum duration.** Merge chords shorter than one beat into their neighbour (unless the song is slow, BPM < 70, then half a beat).
3. **Key estimation.** Krumhansl–Schmuckler: correlate the duration-weighted pitch-class histogram (from chords and chroma) with the 24 major/minor key profiles. Take the best key and keep the confidence (gap to the second best).
4. **Key-aware cleanup.** A chord that lasts under 2 beats, is outside the key, and has low confidence is replaced by the most similar diatonic chord (most shared notes).
5. **Bass / slash chords.** If bass chroma shows a strong chord tone other than the root (for example the 3rd), output a slash chord (C/E). Non-chord-tone bass is ignored.
6. **"No chord" (N).** Silence, intros with only drums, a cappella parts: confidence below a threshold gives `N`. The app shows a rest, not a fake chord.
7. **Loop detection (hip-hop feature).** Group chords by bar (downbeats), find the most frequent repeating sequence of 1, 2, 4 or 8 bars. If it covers ≥ 50 % of the song, return it as `loop`. The app shows "Loop: Am – F – C – G" as the main view for such songs.
8. **Weak harmony (808 only).** If treble chroma is flat but the bass is clear, build the chord from the bass note and the key: diatonic triad on that bass note (minor in a minor key context). Mark it with lower confidence.

## 5. Quality evaluation

- Test set of 50 songs: 20 pop, 10 rock, 10 hip-hop, 10 R&B/electronic. Ground truth from carefully checked chord charts aligned to the audio.
- Metrics (the standard `mir_eval` chord metrics): **root**, **majmin** (Easy level), **sevenths** (Medium), weighted by duration. Plus **segmentation** (over/under-segmentation), because a correct but jittery chart is unplayable.
- Targets for v1: majmin ≥ 0.80 on pop/rock, ≥ 0.65 on hip-hop, segmentation ≥ 0.80.
- Every engine change is checked against this set before release.

## 6. Pipeline v2 (after launch): our own neural model

The best models today are transformer/conformer chord recognisers (BTC, ChordFormer). Their public weights are non-commercial, so we train our own:
- **Data we are allowed to use:** synthetic songs rendered from MIDI with free soundfonts and real-instrument samples (this works in research: [Majchrzak & Mańdziuk 2025](https://arxiv.org/abs/2508.05878), [IDMT chord sequences](https://www.idmt.fraunhofer.de/en/publications/datasets/chords.html)), plus user corrections from the "Report wrong chord" button (anonymised labels, no stored audio).
- **Architecture:** BTC-style bidirectional transformer on CQT, MIT code, our weights.
- **Release rule:** ship only if it beats Chordino on the test set (section 5). Chordino stays as a fallback.

## 7. Hard cases and how the app handles them

| Case | Behaviour |
|---|---|
| Tuning not at A440 (old records, pitched beats) | NNLS Chroma estimates tuning; we store the offset and correct |
| Key change mid-song | Key estimated per section (sliding window, 16 bars); the app shows a key change marker |
| Spoken / rap vocals | HPSS plus chroma median filtering reduce vocal noise; loop detection does the rest |
| Very dense jazz harmony | "Hard" shows what was found; Easy collapses to triads |
| Live versions with tempo drift | Beats are tracked frame by frame, so the grid follows the drift |

## 8. Status (v0.1, native recogniser)

Implemented in `server/engine/`: our own Chordino-style recogniser (HPSS → tuning-corrected
bass/treble chroma → beat-synchronous medians → overtone-aware chord templates → HMM Viterbi),
plus key estimation with relative-key disambiguation, key-aware cleanup, slash bass and loop detection.
Chordino itself is compared later on the Linux server, where it can be built from source.

Synthetic test set (10 songs, `python -m engine.evaluate`):

| metric | mean |
|---|---|
| root | 0.976 |
| majmin (Easy) | 0.975 |
| sevenths (Medium) | 0.969 |
| segmentation | 0.975 |

Lessons so far:
- **Overtones matter.** Plain binary templates turned every triad into a maj7 (3rd harmonic of the
  third). Templates that include the harmonic series raised sevenths accuracy from 0.36 to 0.96.
- **Tuning units.** `librosa.estimate_tuning` is in semitones; the 36-bin CQT expects thirds of a semitone.
- **Chroma compression.** log1p(100x) looked fine on synthetic audio but flattened a real recording
  (vocals and noise lifted to the level of chord tones). Square root is better on both.
- **Chord length in seconds.** The HMM self-loop is derived from the beat length, so double-tempo
  beat tracking does not make the chart jumpier.
- **Relative keys** (C / Am) need a tie-break by where the music rests (tonic duration, first/last chord).

Known weak spots:
- Modal music (e.g. Caucasian/Middle-Eastern "Hijaz": A – B♭ – Gm) is reported as A major, the closest
  of our 24 keys. Chords are fine; the key label and roman numerals will look odd. Planned: modal keys.
- Synthetic audio is easier than real mixes. **Real-song evaluation (section 5) is the next gate.**

## 9. Real songs (December 2026) and the backend decision

Six well-known songs fetched from YouTube for testing only (audio not stored), compared with public
charts converted to sounding pitch (Ultimate Guitar, Fender, Hooktheory; references in
`server/tests/real_songs.json`). Metric: share of chord time whose Easy-level chord is in the reference set.

| song | native | CREMA |
|---|---|---|
| Ed Sheeran – Perfect | 98 % | 100 % |
| Adele – Someone Like You | 90 % | 98 % |
| Oasis – Wonderwall | 96 % | 100 % |
| Coldplay – Viva La Vida | 95 % | 100 % |
| Juice WRLD – Lucid Dreams | 54 % | 45 % |
| Post Malone – Circles | 89 % | 99 % |
| **mean** | **87 %** | **90 %** |

Both backends report D for much of Lucid Dreams, where sources disagree (Bm vs F#m readings), so the
reference itself is uncertain. On a bard recording in D minor (Dm – Gm – A – B♭) CREMA was right and the
native recogniser mislabelled Dm as B♭maj7 (a minor triad is contained in the maj7 chord a third below).

**Decision:** CREMA ([McFee & Bello, ISMIR 2017](https://github.com/bmcfee/crema), ISC licence, weights
shipped in the package) is the primary chord model; the native recogniser stays as a fallback and for
environments without TensorFlow. Beats, key, cleanup and loops are shared by both.

Operational notes:
- CREMA needs an older stack (Python 3.10, TensorFlow/Keras 2.13, librosa 0.10), so it runs in its own
  virtualenv (`server/requirements-crema.txt`) and is called as a subprocess. Production: one Docker image
  with both environments.
- ~20 s of CPU per song plus ~5 s TensorFlow start-up; acceptable with the per-song cache.
- Downloading from YouTube worked from a residential IP; the server will need proxies (PLAN.md risk 1).

## 10. Beat-level decoding of CREMA (December 2026)

**Problem.** On loop-based songs CREMA's own decoder drops one-beat chords. Yeat – "Poppin" loops
Bm (3 beats) + G (1 beat) every bar; the app showed Bm for 10–12 s at a time and then a sudden G.
CREMA's frame probabilities do contain the G; its frame-level Viterbi smooths it away.

**Now.** `crema_runner.py` returns CREMA's frame probabilities (`chord_tag`, `chord_bass`), and
`engine/crema_decode.py` decodes them on our beat grid:
1. geometric mean of the frames inside each beat;
2. each bar averaged with the bars most similar to it (cosine ≥ 0.8, up to 8), beat by beat;
3. Viterbi over beats with a fixed cost per chord change (0.3);
4. bar-pattern prior: a bar may take a pattern that other bars have when that costs little
   evidence, frequent patterns get a bonus of 0.5 · log(count) (fixes a quiet intro where the
   G is faint in every bar);
5. slash chord only when the bass note is ≥ 1.5× as likely as the root (no Bm ↔ Bm/F# flicker).

**Measured** (same audio, production code before → after):

| | before | after |
|---|---|---|
| 9 Beatles songs vs Isophonics, majmin | 0.890 | 0.897 |
| sevenths | 0.809 | 0.815 |
| triads with inversions | 0.840 | 0.847 |
| segmentation | 0.815 | 0.819 |
| "Poppin", bars 0–115 s with the G (of ~36), 50 kbps audio | 22 | 35 |
| "Poppin", 130 kbps audio | 26 | 36 |
| 6 real songs, coverage (section 9) | 0.899 | 0.899 |

CREMA was trained on Isophonics, so the Beatles numbers are optimistic in absolute terms; the
before/after difference is what counts. Norwegian Wood (3/4 at 176 bpm) loses some
segmentation to the bar prior; its segmentation was already poor (0.49).

**Tried and rejected:** Demucs (MIT) to strip vocals and drums first: 250 s per song on CPU and
worse chords; frame-level recurrence smoothing (Cho & Bello) on pitch features: −2 points majmin;
half-beat grid: no gain. No free commercial-friendly chord API exists; the commercial ones
(Chordify, Chord ai) have no public API.
