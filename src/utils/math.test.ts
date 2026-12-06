import { describe, expect, it } from 'vitest';
import { clamp, findNearestIndex, roundToDecimals, roundToIncrement } from './math';

describe('math utilities', () => {
  it('clamps values within lower and upper bounds', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(42, 0, 10)).toBe(10);
  });

  it('rounds values to requested decimal places', () => {
    expect(roundToDecimals(1.23456, 3)).toBe(1.235);
    expect(roundToDecimals(128.56, 1)).toBe(128.6);
    expect(roundToDecimals(3.49, 0)).toBe(3);
  });

  it('rounds values to arbitrary positive increments', () => {
    expect(roundToIncrement(120.04, 0.05)).toBeCloseTo(120.05, 5);
    expect(roundToIncrement(120.12, 0.5)).toBeCloseTo(120, 5);
    expect(roundToIncrement(120.12, 0)).toBe(120.12);
  });

  it('finds the nearest index in an array with optional scan limit', () => {
    const beatTimes = [0.2, 0.7, 1.2, 1.7, 2.2];
    expect(findNearestIndex(beatTimes, 1.15)).toBe(2);
    expect(findNearestIndex(beatTimes, 2.1, 3)).toBe(2);
    expect(findNearestIndex([], 1.0)).toBe(-1);
  });
});
