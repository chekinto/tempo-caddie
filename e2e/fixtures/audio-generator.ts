export interface WavUploadPayload {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

export function createBeatWavUpload(options: {
  readonly name: string;
  readonly bpm: number;
  readonly durationSec: number;
  readonly beatsPerBar: number;
  readonly sampleRate?: number;
}): WavUploadPayload {
  const sampleRate = options.sampleRate ?? 16000;
  const totalSamples = Math.round(options.durationSec * sampleRate);
  const pcmDataSize = totalSamples * 2;
  const wavBuffer = Buffer.alloc(44 + pcmDataSize);

  wavBuffer.write('RIFF', 0);
  wavBuffer.writeUInt32LE(36 + pcmDataSize, 4);
  wavBuffer.write('WAVE', 8);
  wavBuffer.write('fmt ', 12);
  wavBuffer.writeUInt32LE(16, 16);
  wavBuffer.writeUInt16LE(1, 20);
  wavBuffer.writeUInt16LE(1, 22);
  wavBuffer.writeUInt32LE(sampleRate, 24);
  wavBuffer.writeUInt32LE(sampleRate * 2, 28);
  wavBuffer.writeUInt16LE(2, 32);
  wavBuffer.writeUInt16LE(16, 34);
  wavBuffer.write('data', 36);
  wavBuffer.writeUInt32LE(pcmDataSize, 40);

  const floatSamples = new Float32Array(totalSamples);
  const beatIntervalSec = 60 / options.bpm;
  const totalBeats = Math.floor(options.durationSec / beatIntervalSec);

  for (let beatIndex = 0; beatIndex < totalBeats; beatIndex += 1) {
    const startSample = Math.round(beatIndex * beatIntervalSec * sampleRate);
    const isDownbeat = beatIndex % options.beatsPerBar === 0;
    const pulseSamples = Math.round(sampleRate * 0.045);
    const freqHz = isDownbeat ? 65 : 145;
    const amplitude = isDownbeat ? 0.9 : 0.5;

    for (let offset = 0; offset < pulseSamples; offset += 1) {
      const sampleIndex = startSample + offset;
      if (sampleIndex >= totalSamples) break;
      const decay = Math.exp(-offset / (sampleRate * 0.015));
      const transient = offset < 60 ? (isDownbeat ? 0.35 : 0.2) : 0;
      floatSamples[sampleIndex] +=
        (Math.sin((2 * Math.PI * freqHz * offset) / sampleRate) * amplitude + transient) * decay;
    }
  }

  for (let sampleIndex = 0; sampleIndex < totalSamples; sampleIndex += 1) {
    const clampedSample = Math.max(-1, Math.min(1, floatSamples[sampleIndex]));
    wavBuffer.writeInt16LE(Math.round(clampedSample * 32767), 44 + sampleIndex * 2);
  }

  return {
    name: options.name,
    mimeType: 'audio/wav',
    buffer: wavBuffer,
  };
}

export function createCorruptAudioUpload(name = 'corrupt-track.wav'): WavUploadPayload {
  return {
    name,
    mimeType: 'audio/wav',
    buffer: Buffer.from('not-a-valid-audio-stream'),
  };
}
