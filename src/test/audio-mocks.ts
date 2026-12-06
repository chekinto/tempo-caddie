import { vi } from 'vitest';

export interface MockAudioParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
}

export interface MockGainNode {
  gain: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

export interface MockOscillatorNode {
  type: OscillatorType;
  frequency: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

export interface MockBufferSourceNode {
  buffer: AudioBuffer | null;
  playbackRate: MockAudioParam;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

export interface MockBiquadFilterNode {
  type: BiquadFilterType;
  frequency: MockAudioParam;
  Q: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

export interface MockAudioContextInstance {
  currentTime: number;
  sampleRate: number;
  state: AudioContextState;
  destination: object;
  gainNodes: MockGainNode[];
  oscillators: MockOscillatorNode[];
  bufferSources: MockBufferSourceNode[];
  filters: MockBiquadFilterNode[];
  resume: ReturnType<typeof vi.fn>;
  createGain: ReturnType<typeof vi.fn>;
  createOscillator: ReturnType<typeof vi.fn>;
  createBufferSource: ReturnType<typeof vi.fn>;
  createBiquadFilter: ReturnType<typeof vi.fn>;
  createBuffer: ReturnType<typeof vi.fn>;
  decodeAudioData: ReturnType<typeof vi.fn>;
}

function createMockAudioParam(initialValue = 1): MockAudioParam {
  return {
    value: initialValue,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

export function createMockAudioBuffer(options: {
  durationSec: number;
  sampleRate?: number;
  channels?: readonly Float32Array[];
}): AudioBuffer {
  const sampleRate = options.sampleRate ?? 22050;
  const length = Math.max(1, Math.round(options.durationSec * sampleRate));
  const channels = options.channels ?? [new Float32Array(length)];
  return {
    sampleRate,
    length: channels[0].length,
    duration: channels[0].length / sampleRate,
    numberOfChannels: channels.length,
    getChannelData: (channelIndex: number) => channels[channelIndex] ?? channels[0],
    copyFromChannel: vi.fn(),
    copyToChannel: vi.fn(),
  } as unknown as AudioBuffer;
}

export function createSyntheticBeatBuffer(options: {
  bpm: number;
  durationSec: number;
  beatsPerBar?: number;
  sampleRate?: number;
  startOffsetSec?: number;
}): AudioBuffer {
  const sampleRate = options.sampleRate ?? 22050;
  const beatsPerBar = options.beatsPerBar ?? 4;
  const startOffsetSec = options.startOffsetSec ?? 0;
  const totalSamples = Math.round(options.durationSec * sampleRate);
  const channelData = new Float32Array(totalSamples);
  const beatIntervalSec = 60 / options.bpm;
  const totalBeats = Math.floor((options.durationSec - startOffsetSec) / beatIntervalSec);

  for (let beatIndex = 0; beatIndex < totalBeats; beatIndex += 1) {
    const beatStartSample = Math.round((startOffsetSec + beatIndex * beatIntervalSec) * sampleRate);
    const isDownbeat = beatIndex % beatsPerBar === 0;
    const pulseSamples = Math.round(sampleRate * 0.045);
    const freqHz = isDownbeat ? 65 : 140;
    const amplitude = isDownbeat ? 0.95 : 0.55;

    for (let offset = 0; offset < pulseSamples; offset += 1) {
      const sampleIndex = beatStartSample + offset;
      if (sampleIndex >= totalSamples) break;
      const decay = Math.exp(-offset / (sampleRate * 0.014));
      const transient = offset < 80 ? (isDownbeat ? 0.4 : 0.25) : 0;
      channelData[sampleIndex] +=
        (Math.sin((2 * Math.PI * freqHz * offset) / sampleRate) * amplitude + transient) * decay;
    }
  }

  return createMockAudioBuffer({
    durationSec: options.durationSec,
    sampleRate,
    channels: [channelData],
  });
}

export function createMockAudioContext(initialTime = 0): MockAudioContextInstance {
  const gainNodes: MockGainNode[] = [];
  const oscillators: MockOscillatorNode[] = [];
  const bufferSources: MockBufferSourceNode[] = [];
  const filters: MockBiquadFilterNode[] = [];

  const context: MockAudioContextInstance = {
    currentTime: initialTime,
    sampleRate: 44100,
    state: 'running',
    destination: {},
    gainNodes,
    oscillators,
    bufferSources,
    filters,
    resume: vi.fn().mockResolvedValue(undefined),
    createGain: vi.fn(() => {
      const node: MockGainNode = {
        gain: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      gainNodes.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const node: MockOscillatorNode = {
        type: 'sine',
        frequency: createMockAudioParam(440),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(node);
      return node;
    }),
    createBufferSource: vi.fn(() => {
      const node: MockBufferSourceNode = {
        buffer: null,
        playbackRate: createMockAudioParam(1),
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      bufferSources.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => {
      const node: MockBiquadFilterNode = {
        type: 'lowpass',
        frequency: createMockAudioParam(1000),
        Q: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      filters.push(node);
      return node;
    }),
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) =>
      createMockAudioBuffer({
        durationSec: length / sampleRate,
        sampleRate,
        channels: Array.from({ length: channels }, () => new Float32Array(length)),
      })
    ),
    decodeAudioData: vi.fn(async () =>
      createSyntheticBeatBuffer({ bpm: 120, durationSec: 12, beatsPerBar: 4 })
    ),
  };

  return context;
}
