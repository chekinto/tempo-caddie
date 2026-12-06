import { describe, expect, it } from 'vitest';
import {
  DIAL_CENTER_X,
  DIAL_CENTER_Y,
  DIAL_RADIUS,
  buildSubdivisionMarkers,
  computeLitTickCount,
  computeSweepProgress,
  getSwingPhaseLabel,
  toDialPoint,
} from './arc-geometry';

describe('circular dial geometry helpers', () => {
  it('places 0 progress at 12 o-clock and 0.75 progress at 9 o-clock', () => {
    const startPoint = toDialPoint(0);
    expect(startPoint.x).toBeCloseTo(DIAL_CENTER_X, 4);
    expect(startPoint.y).toBeCloseTo(DIAL_CENTER_Y - DIAL_RADIUS, 4);

    const threeQuarterPoint = toDialPoint(0.75);
    expect(threeQuarterPoint.x).toBeCloseTo(DIAL_CENTER_X - DIAL_RADIUS, 4);
    expect(threeQuarterPoint.y).toBeCloseTo(DIAL_CENTER_Y, 4);
  });

  it('computes sweep progress and lit tick bars across swing phases', () => {
    expect(computeSweepProgress('idle', 0, '3:1')).toBe(0);
    expect(computeSweepProgress('backswing', 0.75, '3:1')).toBeCloseTo(0.75, 4);
    expect(computeSweepProgress('top', 0.75, '3:1')).toBeCloseTo(0.75, 4);
    expect(computeSweepProgress('downswing', 1, '3:1')).toBeCloseTo(1, 4);
    expect(computeSweepProgress('impact', 1, '2:1')).toBe(1);

    expect(computeLitTickCount({ isPlaying: false, phase: 'idle', swingProgress: 0 }, '3:1')).toBe(
      0
    );
    expect(
      computeLitTickCount({ isPlaying: true, phase: 'backswing', swingProgress: 0.5 }, '3:1')
    ).toBe(3);
    expect(
      computeLitTickCount({ isPlaying: true, phase: 'impact', swingProgress: 1 }, '2:1')
    ).toBe(3);
  });

  it('builds distinct Takeaway, Top, and Impact markers for both 3:1 and 2:1 ratios', () => {
    const fullSwingMarkers = buildSubdivisionMarkers('3:1');
    expect(fullSwingMarkers.map((marker) => marker.label)).toEqual([
      '1 · Takeaway',
      'Beat 2',
      'Beat 3',
      '2 · Top',
      '3 · Impact',
    ]);
    expect(fullSwingMarkers.map((marker) => marker.cueNumber)).toEqual([1, 0, 0, 2, 3]);

    const shortGameMarkers = buildSubdivisionMarkers('2:1');
    expect(shortGameMarkers.map((marker) => marker.label)).toEqual([
      '1 · Takeaway',
      'Beat 2',
      '2 · Top',
      '3 · Impact',
    ]);
    expect(shortGameMarkers.map((marker) => marker.cueNumber)).toEqual([1, 0, 2, 3]);
  });

  it('maps live snapshot states to human-readable phase labels', () => {
    expect(getSwingPhaseLabel({ phase: 'idle', isPlaying: false })).toBe('Standby');
    expect(getSwingPhaseLabel({ phase: 'idle', isPlaying: true })).toBe('Ready / Setup');
    expect(getSwingPhaseLabel({ phase: 'takeaway', isPlaying: true })).toBe('1 · Takeaway');
    expect(getSwingPhaseLabel({ phase: 'top', isPlaying: true })).toBe('2 · Top');
    expect(getSwingPhaseLabel({ phase: 'impact', isPlaying: true })).toBe('3 · Impact');
  });
});
