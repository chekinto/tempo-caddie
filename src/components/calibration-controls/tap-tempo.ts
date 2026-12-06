import { clamp, roundToDecimals } from '../../utils';

export const TAP_WINDOW_MS = 2400;

export function recordTapTimestamp(
  previousTimestampsMs: readonly number[],
  nowMs: number
): readonly number[] {
  const recentTaps = previousTimestampsMs.filter((timestampMs) => nowMs - timestampMs < TAP_WINDOW_MS);
  return [...recentTaps, nowMs];
}

export function calculateTappedBpm(timestampsMs: readonly number[]): number | null {
  if (timestampsMs.length < 2) {
    return null;
  }
  const intervalsSec = timestampsMs
    .slice(1)
    .map((timestampMs, offset) => (timestampMs - timestampsMs[offset]) / 1000)
    .filter((intervalSec) => intervalSec > 0);
  if (intervalsSec.length === 0) {
    return null;
  }
  const averageIntervalSec =
    intervalsSec.reduce((totalSec, intervalSec) => totalSec + intervalSec, 0) / intervalsSec.length;
  return clamp(roundToDecimals(60 / averageIntervalSec, 1), 45, 200);
}
