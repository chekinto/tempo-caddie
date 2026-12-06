import { describe, expect, it } from 'vitest';
import { createSequence, findMaxBy, findMinBy } from './collections';

describe('collection utilities', () => {
  it('creates an immutable numeric sequence from a start value', () => {
    expect(createSequence(4, 1)).toEqual([1, 2, 3, 4]);
    expect(createSequence(3)).toEqual([0, 1, 2]);
    expect(createSequence(0)).toEqual([]);
    expect(createSequence(-2)).toEqual([]);
  });

  it('finds minimum and maximum items by selector score', () => {
    const presets = [
      { id: 'fast', bpm: 150 },
      { id: 'mid', bpm: 112.5 },
      { id: 'slow', bpm: 90 },
    ];
    expect(findMinBy(presets, (preset) => preset.bpm)).toEqual({ id: 'slow', bpm: 90 });
    expect(findMaxBy(presets, (preset) => preset.bpm)).toEqual({ id: 'fast', bpm: 150 });
    expect(findMinBy([], (value: number) => value)).toBeUndefined();
    expect(findMaxBy([], (value: number) => value)).toBeUndefined();
  });
});
