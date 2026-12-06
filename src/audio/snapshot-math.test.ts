import { describe, expect, it } from 'vitest';
import { SongRecord } from '../types/tempo';
import {
  ScheduledSwing,
  computeBarBeatPosition,
  computeSwingPhaseSnapshot,
  findActiveSwing,
  findBarSlotIndex,
} from './snapshot-math';

const SAMPLE_SONG: SongRecord = {
  id: 'song-1',
  title: 'Test Groove',
  fileName: 'test-groove.mp3',
  fileSize: 1024,
  mimeType: 'audio/mpeg',
  addedAt: 1000,
  bpm: 120,
  meterFeel: 'duple',
  meterConfidence: 0.9,
  downbeatOffsetSec: 0.5,
  beatTimesSec: [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0],
  durationSec: 180,
  waveform: [0.5],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '21/7',
  phaseNudgeSec: 0,
  syncReason: '120 BPM',
};

describe('snapshot math', () => {
  it('locates bar slot index from tracked beats and downbeat offset', () => {
    expect(findBarSlotIndex([0, 0.5, 1.0, 1.5], 0.52, 4)).toBe(1);
    expect(findBarSlotIndex([], 0, 4)).toBe(0);
  });

  it('computes bar and beat positions for preview break, tracked songs, and grid fallback', () => {
    expect(
      computeBarBeatPosition({
        isPreviewBreakPlaying: true,
        previewElapsedSec: 2.25,
        activeSong: null,
        currentTimeSec: 0,
        anchorSongSec: 0,
        beatSongSec: 0.5,
        beatsPerBar: 4,
      })
    ).toEqual({ currentBar: 2, currentBeatInBar: 1, beatProgress: 0.5 });

    const trackedPosition = computeBarBeatPosition({
      isPreviewBreakPlaying: false,
      previewElapsedSec: 0,
      activeSong: SAMPLE_SONG,
      currentTimeSec: 2.75,
      anchorSongSec: 0.5,
      beatSongSec: 0.5,
      beatsPerBar: 4,
    });
    expect(trackedPosition).toEqual({ currentBar: 2, currentBeatInBar: 1, beatProgress: 0.5 });

    const gridSong: SongRecord = { ...SAMPLE_SONG, beatTimesSec: undefined };
    const gridPosition = computeBarBeatPosition({
      isPreviewBreakPlaying: false,
      previewElapsedSec: 0,
      activeSong: gridSong,
      currentTimeSec: 1.5,
      anchorSongSec: 0.5,
      beatSongSec: 0.5,
      beatsPerBar: 4,
    });
    expect(gridPosition).toEqual({ currentBar: 1, currentBeatInBar: 3, beatProgress: 0 });
  });

  it('computes swing phases, progress, and active cue across takeaway, backswing, top, downswing, impact, and idle', () => {
    const swing: ScheduledSwing = {
      takeawayTime: 10.0,
      topTime: 10.75,
      impactTime: 11.0,
      intervalStart: 10.0,
      intervalEnd: 14.0,
    };

    expect(findActiveSwing([swing], 10.5)).toEqual(swing);
    expect(findActiveSwing([swing], 15.0)).toBeUndefined();

    expect(computeSwingPhaseSnapshot(swing, 10.02)).toMatchObject({
      phase: 'takeaway',
      activeCue: 1,
    });
    expect(computeSwingPhaseSnapshot(swing, 10.4)).toMatchObject({
      phase: 'backswing',
      activeCue: 0,
    });
    expect(computeSwingPhaseSnapshot(swing, 10.76)).toMatchObject({
      phase: 'top',
      activeCue: 2,
    });
    expect(computeSwingPhaseSnapshot(swing, 10.9)).toMatchObject({
      phase: 'downswing',
      activeCue: 0,
    });
    expect(computeSwingPhaseSnapshot(swing, 11.05)).toMatchObject({
      phase: 'impact',
      activeCue: 3,
      swingProgress: 1,
    });
    expect(computeSwingPhaseSnapshot(swing, 12.5)).toMatchObject({
      phase: 'idle',
      activeCue: 0,
      swingProgress: 0,
    });
  });
});
