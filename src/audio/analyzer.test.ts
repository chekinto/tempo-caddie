import { describe, expect, it } from 'vitest';
import { createMockAudioBuffer, createSyntheticBeatBuffer } from '../test/audio-mocks';
import { analyzeAudioBuffer, recomputeBeatsForBpm } from './analyzer';

describe('audio analyzer', () => {
  it('returns safe fallback metadata for clips shorter than 2 seconds', () => {
    const shortBuffer = createMockAudioBuffer({ durationSec: 1.2, sampleRate: 22050 });
    const analysis = analyzeAudioBuffer(shortBuffer);

    expect(analysis.bpm).toBe(120);
    expect(analysis.recommendedCategory).toBe('3:1');
    expect(analysis.recommendedPresetId).toBe('21/7');
    expect(analysis.waveform).toHaveLength(96);
    expect(analysis.durationSec).toBeCloseTo(1.2, 2);
  });

  it('throws on invalid audio buffer metadata', () => {
    const invalidBuffer = {
      sampleRate: 0,
      duration: 0,
      numberOfChannels: 0,
      length: 0,
      getChannelData: () => new Float32Array(0),
    } as unknown as AudioBuffer;

    expect(() => analyzeAudioBuffer(invalidBuffer)).toThrow('Invalid audio buffer metadata');
  });

  it('detects a 120 BPM 4/4 groove and routes it to 3:1 Full Swing', () => {
    const buffer = createSyntheticBeatBuffer({
      bpm: 120,
      durationSec: 12,
      beatsPerBar: 4,
      sampleRate: 22050,
    });
    const analysis = analyzeAudioBuffer(buffer);

    expect(analysis.bpm).toBeGreaterThanOrEqual(118);
    expect(analysis.bpm).toBeLessThanOrEqual(122);
    expect(analysis.recommendedCategory).toBe('3:1');
    expect(analysis.beatTimesSec.length).toBeGreaterThan(18);
    expect(analysis.waveform).toHaveLength(96);
    expect(analysis.syncReason).toContain('BPM');
  });

  it('routes a slow 76 BPM 3/4 groove to 2:1 Short Game', () => {
    const buffer = createSyntheticBeatBuffer({
      bpm: 76,
      durationSec: 14,
      beatsPerBar: 3,
      sampleRate: 22050,
    });
    const analysis = analyzeAudioBuffer(buffer);

    expect(analysis.recommendedCategory).toBe('2:1');
    expect(analysis.beatTimesSec.length).toBeGreaterThan(10);
  });

  it('recomputes tracked beats when BPM is manually adjusted', () => {
    const buffer = createSyntheticBeatBuffer({
      bpm: 110,
      durationSec: 10,
      beatsPerBar: 4,
      sampleRate: 22050,
    });
    const recomputed = recomputeBeatsForBpm(buffer, 110, 'duple');

    expect(recomputed.beatTimesSec.length).toBeGreaterThan(14);
    expect(recomputed.downbeatOffsetSec).toBeGreaterThanOrEqual(0);
    expect(recomputed.downbeatOffsetSec).toBeLessThan(3);
  });
});
