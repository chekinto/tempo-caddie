import { describe, expect, it } from 'vitest';
import {
  computeTrackSyncTiming,
  findClosestPresetByBpm,
  getPresetById,
  getPresetsForCategory,
} from './tempo-timing';

describe('tempo timing calculations', () => {
  it('returns presets filtered by category and falls back to 21/7 for unknown IDs', () => {
    expect(getPresetsForCategory('3:1')).toHaveLength(5);
    expect(getPresetsForCategory('2:1')).toHaveLength(5);
    expect(getPresetById('18/9').label).toBe('18 / 9');
    expect(getPresetById('unknown-id').id).toBe('21/7');
  });

  it('finds the closest preset by reference BPM', () => {
    expect(findClosestPresetByBpm('3:1', 128).id).toBe('21/7');
    expect(findClosestPresetByBpm('3:1', 152).id).toBe('18/6');
    expect(findClosestPresetByBpm('2:1', 91).id).toBe('20/10');
  });

  it('computes 3:1 follow-song timing using natural eighth-note subdivision at 120 BPM', () => {
    const timing = computeTrackSyncTiming(
      { bpm: 120, category: '3:1', presetId: '24/8', meterFeel: 'duple' },
      'follow-song'
    );
    expect(timing.playbackRate).toBe(1);
    expect(timing.subdivisionLabel).toBe('1/8 note');
    expect(timing.unitSec).toBeCloseTo(0.25, 4);
    expect(timing.backswingSec).toBeCloseTo(0.75, 4);
    expect(timing.downswingSec).toBeCloseTo(0.25, 4);
    expect(timing.cycleSec).toBeCloseTo(1.0, 4);
  });

  it('uses quarter-note subdivision for fast 170 BPM tracks and sixteenth-note for 68 BPM tracks', () => {
    const fastTiming = computeTrackSyncTiming(
      { bpm: 170, category: '3:1', presetId: '30/10', meterFeel: 'duple' },
      'follow-song'
    );
    expect(fastTiming.subdivisionLabel).toBe('1/4 note');

    const slowTiming = computeTrackSyncTiming(
      { bpm: 68, category: '3:1', presetId: '24/8', meterFeel: 'duple' },
      'follow-song'
    );
    expect(slowTiming.subdivisionLabel).toBe('1/16 note');
  });

  it('stretches playback rate within musical bounds in lock-preset mode', () => {
    const lockedTiming = computeTrackSyncTiming(
      { bpm: 120, category: '3:1', presetId: '21/7', meterFeel: 'duple' },
      'lock-preset'
    );
    expect(lockedTiming.playbackRate).toBeCloseTo(0.25 / (7 / 30), 4);
    expect(lockedTiming.cycleSec).toBeCloseTo(28 / 30, 4);

    const clampedTiming = computeTrackSyncTiming(
      { bpm: 90, category: '3:1', presetId: '18/6', meterFeel: 'duple' },
      'lock-preset'
    );
    expect(clampedTiming.playbackRate).toBe(1.18);
  });

  it('computes 2:1 short game timing across subdivisions', () => {
    const shortGameTiming = computeTrackSyncTiming(
      { bpm: 100, category: '2:1', presetId: '18/9', meterFeel: 'triple' },
      'follow-song'
    );
    expect(shortGameTiming.cycleSec).toBeCloseTo(0.9, 4);
    expect(shortGameTiming.backswingSec).toBeCloseTo(0.6, 4);
    expect(shortGameTiming.downswingSec).toBeCloseTo(0.3, 4);
  });
});
