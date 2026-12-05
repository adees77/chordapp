/**
 * What the "Analyzing…" screen shows while the worker runs: a progress number that moves
 * fast at first and slows down near the end, and short phrases for the current stage.
 */

/** Seconds in which the shown progress covers about two thirds of the way (1 - 1/e). */
const TAU_SECONDS = 18;
/** The bar never claims to be finished before the song really is. */
const CEILING = 96;

/**
 * Shown progress (0..96) after `elapsedMs` on this screen, given the worker's own number.
 * An exponential ease-out: quick at the start, slower and slower towards the end, and never
 * behind what the worker reports.
 */
export function shownProgress(elapsedMs: number, reported: number): number {
  const t = Math.max(0, elapsedMs) / 1000;
  const eased = CEILING * (1 - Math.exp(-t / TAU_SECONDS));
  return Math.min(CEILING, Math.max(eased, reported));
}

/** Phrases per worker stage, shown in turn. */
const PHRASES: Record<string, readonly string[]> = {
  connecting: ['Connecting', 'Saying hello to the server'],
  queued: ['Waiting in line', 'Saving you a seat'],
  starting: ['Tuning up', 'Warming up the fingers'],
  fetching: ['Fetching the audio', 'Listening closely', 'Turning it up'],
  analysing: [
    'Finding the beat',
    'Counting the bars',
    'Extracting chords',
    'Hearing the bass line',
    'Spelling every chord',
    'Checking the key',
    'Picking easy shapes',
  ],
  saving: ['Writing the chart', 'Almost ready'],
};

const FALLBACK = ['Working on it'];

/** The phrase to show `tick` steps into a stage (wraps around). */
export function stagePhrase(stage: string, tick: number): string {
  const list = PHRASES[stage] ?? FALLBACK;
  return list[((tick % list.length) + list.length) % list.length];
}
