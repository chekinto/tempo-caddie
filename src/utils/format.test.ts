import { describe, expect, it } from 'vitest';
import { formatBpm, formatDuration, formatSignedMilliseconds } from './format';

describe('format utilities', () => {
  it('formats playback durations as minutes and zero-padded seconds', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(-10)).toBe('0:00');
    expect(formatDuration(Number.NaN)).toBe('0:00');
    expect(formatDuration(9.8)).toBe('0:09');
    expect(formatDuration(125.4)).toBe('2:05');
  });

  it('formats integer and fractional BPM values', () => {
    expect(formatBpm(120)).toBe('120');
    expect(formatBpm(128.56)).toBe('128.6');
    expect(formatBpm(Number.NaN)).toBe('0');
  });

  it('formats signed millisecond phase offsets', () => {
    expect(formatSignedMilliseconds(0)).toBe('+0 ms');
    expect(formatSignedMilliseconds(0.025)).toBe('+25 ms');
    expect(formatSignedMilliseconds(-0.05)).toBe('-50 ms');
  });
});
