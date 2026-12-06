import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MockAudioContextInstance,
  createMockAudioBuffer,
  createMockAudioContext,
} from '../test/audio-mocks';
import { SongRecord } from '../types/tempo';
import { getPresetById } from './tempo-timing';
import { TempoSyncEngine } from './tempo-player';

const TEST_SONG: SongRecord = {
  id: 'song-1',
  title: 'Fairway Groove',
  fileName: 'fairway-groove.wav',
  fileSize: 4096,
  mimeType: 'audio/wav',
  addedAt: 1000,
  bpm: 120,
  meterFeel: 'duple',
  meterConfidence: 0.92,
  downbeatOffsetSec: 0,
  beatTimesSec: [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0],
  durationSec: 20,
  waveform: [0.4, 0.8, 0.5],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '21/7',
  phaseNudgeSec: 0,
  syncReason: '120 BPM · 4/4 Duple feel',
};

describe('TempoSyncEngine', () => {
  let mockAudioContext: MockAudioContextInstance;
  let originalAudioContext: typeof window.AudioContext;

  beforeEach(() => {
    vi.useFakeTimers();
    mockAudioContext = createMockAudioContext(0);
    originalAudioContext = window.AudioContext;
    window.AudioContext = vi.fn(function MockAudioContextConstructor() {
      return mockAudioContext;
    }) as unknown as typeof AudioContext;
  });

  afterEach(() => {
    vi.useRealTimers();
    window.AudioContext = originalAudioContext;
  });

  it('starts and stops preview mode with tour-tempo beeps and drum break backing', () => {
    const engine = new TempoSyncEngine();
    const stateSpy = vi.fn();
    engine.subscribe(stateSpy);

    engine.setBreakStyle('boom-bap');
    engine.startTonePreview(getPresetById('21/7'), '1-bar');

    expect(stateSpy).toHaveBeenCalled();
    expect(mockAudioContext.oscillators.length).toBeGreaterThanOrEqual(6);
    expect(engine.getSnapshot().isPlaying).toBe(true);
    expect(engine.getSnapshot().isPreviewMode).toBe(true);

    mockAudioContext.currentTime = 0.08;
    expect(engine.getSnapshot().phase).toBe('takeaway');

    engine.pause();
    expect(engine.getSnapshot().isPlaying).toBe(false);
    engine.stop();
  });

  it('plays a synced track, seeks, updates playback rate in lock-preset mode, and fires onTrackEnded', () => {
    const engine = new TempoSyncEngine();
    const buffer = createMockAudioBuffer({ durationSec: 20, sampleRate: 44100 });
    const endedSpy = vi.fn();
    engine.setOnTrackEnded(endedSpy);
    engine.setToneSound('single-beep');

    engine.playTrack(TEST_SONG, buffer, 'follow-song', '2-bars', 0);
    expect(engine.getSnapshot().isPlaying).toBe(true);
    expect(mockAudioContext.bufferSources).toHaveLength(1);

    mockAudioContext.currentTime = 2.03;
    expect(engine.getCurrentSongPosition()).toBeCloseTo(2.0, 2);

    engine.updateSongSettings(TEST_SONG, 'lock-preset', '1-bar');
    expect(engine.getSnapshot().effectivePlaybackRate).not.toBe(1);

    engine.seek(8);
    expect(engine.getCurrentSongPosition()).toBeCloseTo(8, 1);

    // Simulate natural end of track
    const latestSource = mockAudioContext.bufferSources[mockAudioContext.bufferSources.length - 1];
    mockAudioContext.currentTime = 30;
    latestSource.onended?.();
    expect(endedSpy).toHaveBeenCalledTimes(1);
    expect(engine.getSnapshot().isPlaying).toBe(false);
  });

  it('applies volume and mute updates safely to gain nodes', () => {
    const engine = new TempoSyncEngine();
    engine.ensureContext();
    engine.setMusicVolume(0.5);
    engine.setToneVolume(0.4);
    engine.setBreakVolume(0.3);
    engine.setTonesMuted(true);

    expect(mockAudioContext.gainNodes[0].gain.setTargetAtTime).toHaveBeenCalledWith(0.5, 0, 0.015);
    expect(mockAudioContext.gainNodes[1].gain.setTargetAtTime).toHaveBeenCalledWith(0, 0, 0.015);
    expect(mockAudioContext.gainNodes[2].gain.setTargetAtTime).toHaveBeenCalledWith(0.3, 0, 0.015);
  });
});
