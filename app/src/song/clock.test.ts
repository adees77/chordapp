import { type Clock, DRIFT, SEEK_SETTLE_MS, applyPoll, clockTime, pollAfterSeek } from './clock';

const running: Clock = { t: 10, at: 1000, rate: 1, running: true };

test('clock runs at the playback rate and stands still when not running', () => {
  expect(clockTime(running, 3000)).toBe(12);
  expect(clockTime({ ...running, rate: 0.5 }, 3000)).toBe(11);
  expect(clockTime({ ...running, running: false }, 3000)).toBe(10);
});

test('polls inside the drift band keep the same clock (animations keep running)', () => {
  // read sent at 2900 ms, answered at 3100 ms: it belongs to 3000 ms, where the clock says 12
  expect(applyPoll(running, 12 + DRIFT / 2, 2900, 3100)).toBe(running);
  const moved = applyPoll(running, 12.5, 2900, 3100);
  expect(moved).not.toBe(running);
  expect(moved).toMatchObject({ t: 12.5, at: 3000, running: true });
});

test('stale reports right after a seek are ignored until the player catches up', () => {
  const seeked: Clock = { t: 60, at: 5000, rate: 1, running: false };
  const target = { t: 60, at: 5000 };
  expect(pollAfterSeek(target, seeked, 12.3, 5200)).toBe('ignore'); // old position
  expect(pollAfterSeek(target, seeked, 60.1, 5400)).toBe('accept');
  expect(pollAfterSeek(target, seeked, 12.3, 5000 + SEEK_SETTLE_MS + 1)).toBe('accept'); // gave up waiting
});
