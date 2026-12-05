import { shownProgress, stagePhrase } from './analysisProgress';

describe('shownProgress', () => {
  test('moves fast at first, then slower and slower', () => {
    const at = (s: number) => shownProgress(s * 1000, 0);
    expect(at(0)).toBe(0);
    const first = at(10) - at(0);
    const later = at(40) - at(30);
    const last = at(70) - at(60);
    expect(first).toBeGreaterThan(later);
    expect(later).toBeGreaterThan(last);
    expect(at(10)).toBeGreaterThan(35);
  });

  test('never says done and never lags behind the worker', () => {
    expect(shownProgress(10 * 60 * 1000, 0)).toBeLessThanOrEqual(96);
    expect(shownProgress(1000, 80)).toBe(80);
    expect(shownProgress(1000, 100)).toBe(96);
  });
});

describe('stagePhrase', () => {
  test('cycles through the phrases of a stage', () => {
    expect(stagePhrase('analysing', 2)).toBe('Extracting chords');
    expect(stagePhrase('saving', 2)).toBe(stagePhrase('saving', 0));
    expect(stagePhrase('something new', 5)).toBe('Working on it');
  });
});
