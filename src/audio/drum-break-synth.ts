import { TempoCategory } from '../types/tempo';
import {
  ActiveBreakStyle,
  DrumHitSpec,
  getFourFourStepHits,
  getSixEightStepHits,
} from './drum-break-patterns';

export interface ScheduledBreakNode {
  readonly when: number;
  readonly node: AudioScheduledSourceNode;
  readonly gain: GainNode;
}

interface KickToneProfile {
  readonly startFreq: number;
  readonly endFreq: number;
  readonly decaySec: number;
  readonly gainScale: number;
}

const KICK_PROFILES: Readonly<Record<ActiveBreakStyle, KickToneProfile>> = {
  'boom-bap': { startFreq: 148, endFreq: 43, decaySec: 0.24, gainScale: 0.85 },
  'clean-pocket': { startFreq: 135, endFreq: 50, decaySec: 0.18, gainScale: 0.85 },
  'lofi-brush': { startFreq: 114, endFreq: 46, decaySec: 0.21, gainScale: 0.72 },
};

const HAT_CUTOFF_HZ: Readonly<Record<ActiveBreakStyle, number>> = {
  'boom-bap': 6800,
  'clean-pocket': 7600,
  'lofi-brush': 5200,
};

const SNARE_NOISE_DECAY_SEC: Readonly<Record<ActiveBreakStyle, number>> = {
  'boom-bap': 0.14,
  'clean-pocket': 0.105,
  'lofi-brush': 0.12,
};

export class DrumBreakSynth {
  private noiseBuffer: AudioBuffer | null = null;

  private ensureNoiseBuffer(audioContext: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === audioContext.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleCount = Math.floor(audioContext.sampleRate * 0.5);
    const buffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += 1) {
      samples[sampleIndex] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public triggerStep(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    stepInBar: number,
    category: TempoCategory,
    style: ActiveBreakStyle,
    isCueBar: boolean,
    isPreCueBar: boolean
  ): readonly ScheduledBreakNode[] {
    const context = { stepInBar, style, isCueBar, isPreCueBar };
    const hits = category === '3:1' ? getFourFourStepHits(context) : getSixEightStepHits(context);
    return hits.flatMap((hit) => this.scheduleHit(audioContext, destination, when, hit, style));
  }

  private scheduleHit(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    hit: DrumHitSpec,
    style: ActiveBreakStyle
  ): readonly ScheduledBreakNode[] {
    if (hit.instrument === 'kick') {
      return this.scheduleKick(audioContext, destination, when, hit.velocity, style);
    }
    if (hit.instrument === 'snare') {
      return this.scheduleSnare(audioContext, destination, when, hit.velocity, style);
    }
    return this.scheduleHat(
      audioContext,
      destination,
      when,
      Boolean(hit.isOpenHat),
      hit.velocity,
      style
    );
  }

  private scheduleKick(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    velocity: number,
    style: ActiveBreakStyle
  ): readonly ScheduledBreakNode[] {
    const profile = KICK_PROFILES[style];
    const bodyOscillator = audioContext.createOscillator();
    const bodyEnvelope = audioContext.createGain();
    const peakGain = velocity * profile.gainScale;

    bodyOscillator.type = 'sine';
    bodyOscillator.frequency.setValueAtTime(profile.startFreq, when);
    bodyOscillator.frequency.exponentialRampToValueAtTime(profile.endFreq, when + 0.055);

    bodyEnvelope.gain.setValueAtTime(0.0001, when);
    bodyEnvelope.gain.linearRampToValueAtTime(peakGain, when + 0.004);
    bodyEnvelope.gain.exponentialRampToValueAtTime(0.0001, when + profile.decaySec);

    bodyOscillator.connect(bodyEnvelope);
    bodyEnvelope.connect(destination);
    bodyOscillator.start(when);
    bodyOscillator.stop(when + profile.decaySec + 0.02);

    const bodyNode: ScheduledBreakNode = { when, node: bodyOscillator, gain: bodyEnvelope };
    if (style === 'lofi-brush' || velocity <= 0.5) {
      return [bodyNode];
    }

    const clickNode = this.scheduleKickClick(audioContext, destination, when, velocity);
    return [bodyNode, clickNode];
  }

  private scheduleKickClick(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    velocity: number
  ): ScheduledBreakNode {
    const clickOscillator = audioContext.createOscillator();
    const clickEnvelope = audioContext.createGain();
    clickOscillator.type = 'triangle';
    clickOscillator.frequency.setValueAtTime(240, when);
    clickOscillator.frequency.exponentialRampToValueAtTime(75, when + 0.018);

    clickEnvelope.gain.setValueAtTime(0.0001, when);
    clickEnvelope.gain.linearRampToValueAtTime(velocity * 0.22, when + 0.002);
    clickEnvelope.gain.exponentialRampToValueAtTime(0.0001, when + 0.022);

    clickOscillator.connect(clickEnvelope);
    clickEnvelope.connect(destination);
    clickOscillator.start(when);
    clickOscillator.stop(when + 0.03);
    return { when, node: clickOscillator, gain: clickEnvelope };
  }

  private scheduleSnare(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    velocity: number,
    style: ActiveBreakStyle
  ): readonly ScheduledBreakNode[] {
    const bodyNodes =
      style === 'lofi-brush'
        ? []
        : [this.scheduleSnareBody(audioContext, destination, when, velocity, style)];
    const noiseNode = this.scheduleSnareNoise(audioContext, destination, when, velocity, style);
    return [...bodyNodes, noiseNode];
  }

  private scheduleSnareBody(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    velocity: number,
    style: ActiveBreakStyle
  ): ScheduledBreakNode {
    const bodyOscillator = audioContext.createOscillator();
    const toneEnvelope = audioContext.createGain();
    bodyOscillator.type = 'triangle';
    bodyOscillator.frequency.setValueAtTime(style === 'boom-bap' ? 186 : 204, when);
    bodyOscillator.frequency.exponentialRampToValueAtTime(112, when + 0.055);

    toneEnvelope.gain.setValueAtTime(0.0001, when);
    toneEnvelope.gain.linearRampToValueAtTime(velocity * 0.34, when + 0.003);
    toneEnvelope.gain.exponentialRampToValueAtTime(0.0001, when + 0.08);

    bodyOscillator.connect(toneEnvelope);
    toneEnvelope.connect(destination);
    bodyOscillator.start(when);
    bodyOscillator.stop(when + 0.095);
    return { when, node: bodyOscillator, gain: toneEnvelope };
  }

  private scheduleSnareNoise(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    velocity: number,
    style: ActiveBreakStyle
  ): ScheduledBreakNode {
    const noiseSource = audioContext.createBufferSource();
    noiseSource.buffer = this.ensureNoiseBuffer(audioContext);

    const filter = this.createSnareFilter(audioContext, when, style);
    const noiseDecaySec = SNARE_NOISE_DECAY_SEC[style];
    const noiseEnvelope = audioContext.createGain();
    const peakGain = velocity * (style === 'lofi-brush' ? 0.34 : 0.46);

    noiseEnvelope.gain.setValueAtTime(0.0001, when);
    noiseEnvelope.gain.linearRampToValueAtTime(peakGain, when + 0.003);
    noiseEnvelope.gain.exponentialRampToValueAtTime(0.0001, when + noiseDecaySec);

    noiseSource.connect(filter);
    filter.connect(noiseEnvelope);
    noiseEnvelope.connect(destination);
    noiseSource.start(when);
    noiseSource.stop(when + noiseDecaySec + 0.02);
    return { when, node: noiseSource, gain: noiseEnvelope };
  }

  private createSnareFilter(
    audioContext: AudioContext,
    when: number,
    style: ActiveBreakStyle
  ): BiquadFilterNode {
    const filter = audioContext.createBiquadFilter();
    if (style === 'lofi-brush') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1250, when);
      filter.Q.setValueAtTime(0.9, when);
      return filter;
    }
    if (style === 'boom-bap') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2100, when);
      filter.Q.setValueAtTime(0.65, when);
      return filter;
    }
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, when);
    return filter;
  }

  private scheduleHat(
    audioContext: AudioContext,
    destination: AudioNode,
    when: number,
    isOpen: boolean,
    velocity: number,
    style: ActiveBreakStyle
  ): readonly ScheduledBreakNode[] {
    const noiseSource = audioContext.createBufferSource();
    noiseSource.buffer = this.ensureNoiseBuffer(audioContext);

    const filter = audioContext.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(HAT_CUTOFF_HZ[style], when);

    const decaySec = isOpen ? 0.125 : style === 'lofi-brush' ? 0.048 : 0.036;
    const peakGain = velocity * (style === 'lofi-brush' ? 0.16 : 0.21);
    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.linearRampToValueAtTime(peakGain, when + 0.002);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + decaySec);

    noiseSource.connect(filter);
    filter.connect(envelope);
    envelope.connect(destination);
    noiseSource.start(when);
    noiseSource.stop(when + decaySec + 0.02);
    return [{ when, node: noiseSource, gain: envelope }];
  }
}
