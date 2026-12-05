/**
 * Playback clock: where the song is at a given moment, without asking the player every frame.
 * Animations (the track, the chord strip) run natively from it; React reads it on a timer.
 */
export interface Clock {
  /** Song time (s) at the moment `at` (ms, Date.now()). */
  t: number;
  at: number;
  rate: number;
  /** True only while the player really plays (not while it loads after Play or a seek). */
  running: boolean;
}

export const STOPPED: Clock = { t: 0, at: 0, rate: 1, running: false };

export function clockTime(c: Clock, now: number): number {
  return c.running ? c.t + ((now - c.at) / 1000) * c.rate : c.t;
}

/** Re-anchor only when the player and the clock disagree by more than this (s): small polls jitter. */
export const DRIFT = 0.12;

/**
 * Apply a time read from the player. The read takes a round trip (the native player answers
 * through a WebView), so the value belongs to the middle of it. Returns the clock to use:
 * the same object when it is close enough, so animations keep running undisturbed.
 */
export function applyPoll(c: Clock, polled: number, sentAt: number, gotAt: number): Clock {
  const at = (sentAt + gotAt) / 2;
  if (Math.abs(clockTime(c, at) - polled) <= DRIFT) return c;
  return { ...c, t: polled, at };
}

/**
 * After a seek the player keeps reporting the old position for a moment. Polls are ignored
 * until one lands near the target (or this long has passed).
 */
export const SEEK_SETTLE_MS = 2500;

export function pollAfterSeek(target: { t: number; at: number }, c: Clock, polled: number, now: number): 'accept' | 'ignore' {
  if (now - target.at > SEEK_SETTLE_MS) return 'accept';
  return Math.abs(polled - clockTime(c, now)) < 0.75 ? 'accept' : 'ignore';
}
