import { describe, expect, it } from 'vitest';
import { SongRecord } from '../types/tempo';
import {
  alignSongBarOneRecord,
  applyAnalysisUpgrade,
  nudgeSongPhaseRecord,
  shiftSongOneBeatRecord,
  toggleSongCategoryRecord,
} from './song-mutations';

const BASE_SONG: SongRecord = {
  id: 'song-1',
  title: 'Links Groove',
  fileName: 'links-groove.wav',
  fileSize: 4096,
  mimeType: 'audio/wav',
  addedAt: 1000,
  analysisVersion: 2,
  bpm: 120,
  meterFeel: 'duple',
  meterConfidence: 0.9,
  downbeatOffsetSec: 0,
  beatTimesSec: [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5],
  durationSec: 120,
  waveform: [0.5],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '21/7',
  phaseNudgeSec: 0,
  syncReason: '120 BPM',
};

describe('song mutation helpers', () => {
  it('toggles category and selects closest preset for target category', () => {
    const toggled = toggleSongCategoryRecord(BASE_SONG);
    expect(toggled.category).toBe('2:1');
    expect(toggled.presetId).toBe('16/8');
  });

  it('nudges phase and clamps within +/- 10 seconds', () => {
    expect(nudgeSongPhaseRecord(BASE_SONG, 0.025).phaseNudgeSec).toBe(0.025);
    expect(nudgeSongPhaseRecord(BASE_SONG, 50).phaseNudgeSec).toBe(10);
  });

  it('aligns bar one to nearest tracked beat and shifts beat slot cyclically', () => {
    const aligned = alignSongBarOneRecord(BASE_SONG, 1.02);
    expect(aligned.downbeatOffsetSec).toBe(1);
    expect(aligned.phaseNudgeSec).toBe(0);

    const shifted = shiftSongOneBeatRecord(aligned);
    expect(shifted.downbeatOffsetSec).toBe(1.5);
  });

  it('preserves manual category override during v3 analysis upgrade', () => {
    const manualSong: SongRecord = { ...BASE_SONG, category: '2:1', presetId: '20/10' };
    const upgraded = applyAnalysisUpgrade(manualSong, {
      bpm: 122,
      meterFeel: 'duple',
      meterConfidence: 0.95,
      downbeatOffsetSec: 0.1,
      beatTimesSec: [0.1, 0.6, 1.1, 1.6],
      unitSec: 0.25,
      cycleSec: 1.0,
      recommendedCategory: '3:1',
      recommendedPresetId: '21/7',
      syncReason: '122 BPM',
      waveform: [0.6],
      durationSec: 120,
    });
    expect(upgraded.analysisVersion).toBe(3);
    expect(upgraded.category).toBe('2:1');
    expect(upgraded.presetId).toBe('20/10');
    expect(upgraded.bpm).toBe(122);
  });
});
