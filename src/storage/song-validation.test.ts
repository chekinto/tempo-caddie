import { describe, expect, it } from 'vitest';
import { validateSongRecord } from './song-validation';

const VALID_RAW_SONG = {
  id: 'track-1',
  title: 'Smooth Tempo',
  fileName: 'smooth-tempo.mp3',
  fileSize: 2048,
  mimeType: 'audio/mpeg',
  addedAt: 1700000000,
  analysisVersion: 3,
  bpm: 120,
  meterFeel: 'duple',
  meterConfidence: 0.9,
  downbeatOffsetSec: 0.25,
  beatTimesSec: [0.25, 0.75, 1.25, 1.75],
  durationSec: 180,
  waveform: [0.2, 0.8, 0.5],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '21/7',
  phaseNudgeSec: 0.025,
  syncReason: '120 BPM · 4/4 Duple feel',
};

describe('song record validation', () => {
  it('accepts and preserves valid song records', () => {
    const validated = validateSongRecord(VALID_RAW_SONG);
    expect(validated).toEqual(VALID_RAW_SONG);
  });

  it('rejects malformed or missing-field records', () => {
    expect(validateSongRecord(null)).toBeNull();
    expect(validateSongRecord({ ...VALID_RAW_SONG, id: '' })).toBeNull();
    expect(validateSongRecord({ ...VALID_RAW_SONG, bpm: -10 })).toBeNull();
    expect(validateSongRecord({ ...VALID_RAW_SONG, bpm: Number.NaN })).toBeNull();
    expect(validateSongRecord({ ...VALID_RAW_SONG, category: '4:1' })).toBeNull();
    expect(validateSongRecord({ ...VALID_RAW_SONG, waveform: [] })).toBeNull();
  });

  it('clamps out-of-range numeric fields and normalizes unknown presets', () => {
    const sanitized = validateSongRecord({
      ...VALID_RAW_SONG,
      bpm: 999,
      phaseNudgeSec: 99,
      presetId: 'non-existent',
    });
    expect(sanitized?.bpm).toBe(220);
    expect(sanitized?.phaseNudgeSec).toBe(10);
    expect(sanitized?.presetId).toBe('21/7');
  });
});
