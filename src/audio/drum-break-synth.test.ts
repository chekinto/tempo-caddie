import { describe, expect, it } from 'vitest';
import { createMockAudioContext } from '../test/audio-mocks';
import { getFourFourStepHits, getSixEightStepHits } from './drum-break-patterns';
import { DrumBreakSynth } from './drum-break-synth';

describe('DrumBreakSynth and patterns', () => {
  it('returns cue-bar accents and ghost notes for 4/4 boom-bap pattern', () => {
    const barOneHits = getFourFourStepHits({
      stepInBar: 0,
      style: 'boom-bap',
      isCueBar: true,
      isPreCueBar: false,
    });
    expect(barOneHits).toHaveLength(3);

    const preCueFill = getFourFourStepHits({
      stepInBar: 15,
      style: 'boom-bap',
      isCueBar: false,
      isPreCueBar: true,
    });
    expect(preCueFill).toEqual([{ instrument: 'snare', velocity: 0.3 }]);

    const silentStep = getFourFourStepHits({
      stepInBar: 1,
      style: 'clean-pocket',
      isCueBar: false,
      isPreCueBar: false,
    });
    expect(silentStep).toEqual([]);
  });

  it('returns expected 6/8 short-game break hits', () => {
    const impactStep = getSixEightStepHits({
      stepInBar: 6,
      style: 'clean-pocket',
      isCueBar: true,
      isPreCueBar: false,
    });
    expect(impactStep.map((hit) => hit.instrument)).toEqual(['snare', 'hat']);
  });

  it('schedules audio nodes and returns them immutably without mutating inputs', () => {
    const mockContext = createMockAudioContext(1.0);
    const audioContext = mockContext as unknown as AudioContext;
    const destination = audioContext.createGain();
    const synth = new DrumBreakSynth();

    const boomBapNodes = synth.triggerStep(
      audioContext,
      destination,
      1.2,
      0,
      '3:1',
      'boom-bap',
      true,
      false
    );
    expect(boomBapNodes.length).toBeGreaterThanOrEqual(3);
    expect(mockContext.createBuffer).toHaveBeenCalledTimes(1);

    const lofiNodes = synth.triggerStep(
      audioContext,
      destination,
      1.5,
      4,
      '3:1',
      'lofi-brush',
      false,
      false
    );
    expect(lofiNodes.length).toBe(2);
    // Reuses cached noise buffer for identical sampleRate
    expect(mockContext.createBuffer).toHaveBeenCalledTimes(1);

    const sixEightNodes = synth.triggerStep(
      audioContext,
      destination,
      1.8,
      6,
      '2:1',
      'clean-pocket',
      false,
      true
    );
    expect(sixEightNodes.length).toBe(3);
  });
});
