import { describe, expect, it } from 'vitest';
import { calculateTappedBpm, recordTapTimestamp } from './tap-tempo';

describe('tap tempo calculation', () => {
  it('prunes stale timestamps outside the tap window', () => {
    const updated = recordTapTimestamp([1000, 1500], 5000);
    expect(updated).toEqual([5000]);
  });

  it('calculates BPM from tap intervals and clamps to 45..200 BPM', () => {
    expect(calculateTappedBpm([1000])).toBeNull();
    expect(calculateTappedBpm([1000, 1500, 2000])).toBe(120);
    expect(calculateTappedBpm([1000, 1100])).toBe(200);
    expect(calculateTappedBpm([1000, 3000])).toBe(45);
  });
});
