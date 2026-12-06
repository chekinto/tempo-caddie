import {
  MeterFeel,
  SongAnalysis,
  TOUR_TEMPO_PRESETS,
  TempoCategory,
  TempoPreset,
} from '../types/tempo';
import {
  clamp,
  createSequence,
  findMaxBy,
  findMinBy,
  formatBpm,
  roundToDecimals,
  roundToIncrement,
} from '../utils';

interface OnsetPeak {
  readonly timeSec: number;
  readonly strength: number;
  readonly lowStrength: number;
}

interface LagScore {
  readonly bpm: number;
  readonly score: number;
}

interface RefinedBpmCandidate {
  readonly bpm: number;
  readonly energy: number;
  readonly halfBeatRatio: number;
}

interface TempoClassification {
  readonly category: TempoCategory;
  readonly preset: TempoPreset;
  readonly unitSec: number;
  readonly cycleSec: number;
  readonly reason: string;
}

interface GrooveWindow {
  readonly startFrame: number;
  readonly endFrame: number;
}

interface DualBandEnvelope {
  readonly combinedEnv: Float32Array;
  readonly lowEnv: Float32Array;
  readonly actualEnvRate: number;
}

const TARGET_ENVELOPE_RATE_HZ = 200;
const MIN_ANALYZABLE_DURATION_SEC = 2.0;
const MIN_BPM = 58;
const MAX_BPM = 186;
const WAVEFORM_BIN_COUNT = 96;

function buildFallbackAnalysis(durationSec: number, waveform: readonly number[]): SongAnalysis {
  const fallbackPreset = TOUR_TEMPO_PRESETS[1];
  return {
    bpm: 120,
    meterFeel: 'duple',
    meterConfidence: 0.5,
    downbeatOffsetSec: 0,
    beatTimesSec: [0, 0.5, 1.0, 1.5],
    unitSec: 0.25,
    cycleSec: 1.0,
    recommendedCategory: '3:1',
    recommendedPresetId: fallbackPreset.id,
    syncReason: '120 BPM · Short clip · Assigned to 3:1 (21/7)',
    waveform,
    durationSec,
  };
}

function validateAudioBuffer(buffer: AudioBuffer): void {
  if (
    !Number.isFinite(buffer.sampleRate) ||
    buffer.sampleRate <= 0 ||
    !Number.isFinite(buffer.duration) ||
    buffer.duration <= 0 ||
    buffer.numberOfChannels <= 0
  ) {
    throw new Error('Invalid audio buffer metadata');
  }
}

export function analyzeAudioBuffer(buffer: AudioBuffer): SongAnalysis {
  validateAudioBuffer(buffer);

  const leftChannel = buffer.getChannelData(0);
  const rightChannel = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const waveform = extractWaveform(leftChannel, rightChannel, WAVEFORM_BIN_COUNT);

  if (buffer.duration < MIN_ANALYZABLE_DURATION_SEC) {
    return buildFallbackAnalysis(buffer.duration, waveform);
  }

  const envelope = computeBufferEnvelope(leftChannel, rightChannel, buffer.sampleRate);
  const grooveWindow = findBestGrooveWindow(
    envelope.combinedEnv,
    envelope.lowEnv,
    envelope.actualEnvRate,
    75
  );
  const bodyEnv = envelope.combinedEnv.subarray(grooveWindow.startFrame, grooveWindow.endFrame);
  const bodyLow = envelope.lowEnv.subarray(grooveWindow.startFrame, grooveWindow.endFrame);
  const bodyStartSec = grooveWindow.startFrame / envelope.actualEnvRate;

  const autocorrelation = computeAutocorrelation(bodyEnv, envelope.actualEnvRate);
  const lagScores = scoreHarmonicLags(autocorrelation, envelope.actualEnvRate);
  const candidateBpms = collectCandidateBpms(lagScores);
  const bodyPeaks = extractOnsetPeaks(bodyEnv, bodyLow, envelope.actualEnvRate, bodyStartSec);
  const refinedCandidates = candidateBpms.map((candidateBpm) =>
    refineSingleBpmCandidate(bodyPeaks, candidateBpm)
  );
  const finalBpm = selectWinningBpm(refinedCandidates);

  const meterDetection = detectMeterFeel(autocorrelation, finalBpm, envelope.actualEnvRate);
  const beatsPerBar = meterDetection.meterFeel === 'triple' ? 3 : 4;
  const beatTimesSec = trackBeatsDP(
    envelope.combinedEnv,
    envelope.lowEnv,
    envelope.actualEnvRate,
    finalBpm
  );
  const barSlot = estimateBarOneSlotFromTrackedBeats(
    beatTimesSec,
    envelope.combinedEnv,
    envelope.lowEnv,
    envelope.actualEnvRate,
    beatsPerBar
  );
  const downbeatOffsetSec =
    beatTimesSec.length > barSlot ? roundToDecimals(beatTimesSec[barSlot], 3) : 0;
  const classification = classifyTempoCategory(finalBpm, meterDetection.meterFeel);

  return {
    bpm: finalBpm,
    meterFeel: meterDetection.meterFeel,
    meterConfidence: meterDetection.meterConfidence,
    downbeatOffsetSec,
    beatTimesSec,
    unitSec: classification.unitSec,
    cycleSec: classification.cycleSec,
    recommendedCategory: classification.category,
    recommendedPresetId: classification.preset.id,
    syncReason: classification.reason,
    waveform,
    durationSec: buffer.duration,
  };
}

export function recomputeBeatsForBpm(
  buffer: AudioBuffer,
  bpm: number,
  meterFeel: MeterFeel
): { readonly downbeatOffsetSec: number; readonly beatTimesSec: readonly number[] } {
  validateAudioBuffer(buffer);
  const safeBpm = clamp(bpm, 45, 200);
  const leftChannel = buffer.getChannelData(0);
  const rightChannel = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const envelope = computeBufferEnvelope(leftChannel, rightChannel, buffer.sampleRate);

  const beatsPerBar = meterFeel === 'triple' ? 3 : 4;
  const beatTimesSec = trackBeatsDP(
    envelope.combinedEnv,
    envelope.lowEnv,
    envelope.actualEnvRate,
    safeBpm
  );
  const barSlot = estimateBarOneSlotFromTrackedBeats(
    beatTimesSec,
    envelope.combinedEnv,
    envelope.lowEnv,
    envelope.actualEnvRate,
    beatsPerBar
  );
  const downbeatOffsetSec =
    beatTimesSec.length > barSlot ? roundToDecimals(beatTimesSec[barSlot], 3) : 0;
  return { downbeatOffsetSec, beatTimesSec };
}

function computeBufferEnvelope(
  leftChannel: Float32Array,
  rightChannel: Float32Array | null,
  sampleRate: number
): DualBandEnvelope {
  const hopSize = Math.max(64, Math.round(sampleRate / TARGET_ENVELOPE_RATE_HZ));
  const actualEnvRate = sampleRate / hopSize;
  const { combinedEnv, lowEnv } = computeDualBandEnvelope(
    leftChannel,
    rightChannel,
    sampleRate,
    hopSize
  );
  return { combinedEnv, lowEnv, actualEnvRate };
}

function computeAutocorrelation(bodyEnv: Float32Array, envRate: number): Float32Array {
  const frameCount = bodyEnv.length;
  const minLag = Math.floor((60 / MAX_BPM) * envRate);
  const maxLag = Math.ceil((60 / MIN_BPM) * envRate);
  const maxSearchLag = Math.min(frameCount - 1, maxLag * 4 + 2);
  const autocorrelation = new Float32Array(maxSearchLag + 1);

  for (let lag = minLag; lag <= maxSearchLag; lag += 1) {
    let dotSum = 0;
    const samplePairs = frameCount - lag;
    for (let frameIndex = 0; frameIndex < samplePairs; frameIndex += 1) {
      dotSum += bodyEnv[frameIndex] * bodyEnv[frameIndex + lag];
    }
    autocorrelation[lag] = samplePairs > 0 ? dotSum / samplePairs : 0;
  }
  return autocorrelation;
}

function scoreHarmonicLags(autocorrelation: Float32Array, envRate: number): readonly LagScore[] {
  const minLag = Math.floor((60 / MAX_BPM) * envRate);
  const maxLag = Math.min(autocorrelation.length - 1, Math.ceil((60 / MIN_BPM) * envRate));
  const maxSearchLag = autocorrelation.length - 1;
  const lags = createSequence(Math.max(0, maxLag - minLag + 1), minLag);

  return lags.map((lag) => {
    const doubleLag = lag * 2;
    const tripleLag = lag * 3;
    const quadrupleLag = lag * 4;
    const baseCorr = autocorrelation[lag];
    const doubleCorr = doubleLag <= maxSearchLag ? autocorrelation[doubleLag] : 0;
    const tripleCorr = tripleLag <= maxSearchLag ? autocorrelation[tripleLag] : 0;
    const quadrupleCorr = quadrupleLag <= maxSearchLag ? autocorrelation[quadrupleLag] : 0;
    const combScore = baseCorr + doubleCorr * 0.72 + Math.max(quadrupleCorr * 0.55, tripleCorr * 0.5);
    return { bpm: (60 * envRate) / lag, score: combScore };
  });
}

function collectCandidateBpms(lagScores: readonly LagScore[]): readonly number[] {
  const sortedScores = [...lagScores].sort((first, second) => second.score - first.score);
  const collected = sortedScores.reduce<readonly number[]>((acc, item) => {
    if (acc.length >= 10) {
      return acc;
    }
    const roundedBpm = roundToIncrement(item.bpm, 0.5);
    const hasNearby = acc.some((existingBpm) => Math.abs(existingBpm - roundedBpm) < 2.2);
    if (hasNearby) {
      return acc;
    }
    const harmonics = [
      roundedBpm,
      ...(roundedBpm * 2 <= 184 ? [roundedBpm * 2] : []),
      ...(roundedBpm * 0.5 >= 60 ? [roundedBpm * 0.5] : []),
    ];
    const uniqueHarmonics = harmonics.filter((bpmValue) => !acc.includes(bpmValue));
    return [...acc, ...uniqueHarmonics];
  }, []);

  return collected.length > 0 ? collected : [120];
}

function sweepBestBpmInRange(
  peaks: readonly OnsetPeak[],
  startBpm: number,
  endBpm: number,
  stepBpm: number
): { readonly bpm: number; readonly score: number } {
  const stepCount = Math.max(1, Math.floor((endBpm - startBpm) / stepBpm) + 1);
  const gridBpms = createSequence(stepCount).map((stepIndex) => startBpm + stepIndex * stepBpm);
  const scored = gridBpms.map((candidateBpm) => ({
    bpm: candidateBpm,
    score: scorePhaseFoldedConstantMs(peaks, candidateBpm),
  }));
  return findMaxBy(scored, (entry) => entry.score) ?? { bpm: startBpm, score: 0 };
}

function refineSingleBpmCandidate(
  peaks: readonly OnsetPeak[],
  candidateBpm: number
): RefinedBpmCandidate {
  const coarseStart = Math.max(MIN_BPM, candidateBpm - 2.4);
  const coarseEnd = Math.min(MAX_BPM, candidateBpm + 2.4);
  const coarseWinner = sweepBestBpmInRange(peaks, coarseStart, coarseEnd, 0.15);
  const fineWinner = sweepBestBpmInRange(
    peaks,
    coarseWinner.bpm - 0.3,
    coarseWinner.bpm + 0.3,
    0.02
  );
  return {
    bpm: fineWinner.bpm,
    energy: fineWinner.score,
    halfBeatRatio: measureHalfBeatStrength(peaks, fineWinner.bpm),
  };
}

function getBpmRangePrior(bpm: number): number {
  if (bpm >= 84 && bpm <= 156) return 1.12;
  if (bpm >= 70 && bpm < 84) return 0.96;
  if (bpm > 156 && bpm <= 176) return 1.02;
  return 0.88;
}

function selectWinningBpm(candidates: readonly RefinedBpmCandidate[]): number {
  const initialWinner =
    findMaxBy(candidates, (candidate) => candidate.energy * getBpmRangePrior(candidate.bpm)) ??
    candidates[0];
  const resolvedWinner = resolveOctaveCandidate(initialWinner, candidates);
  const nearestInteger = Math.round(resolvedWinner.bpm);
  return Math.abs(resolvedWinner.bpm - nearestInteger) <= 0.09
    ? nearestInteger
    : roundToIncrement(resolvedWinner.bpm, 0.05);
}

function resolveOctaveCandidate(
  winner: RefinedBpmCandidate,
  candidates: readonly RefinedBpmCandidate[]
): RefinedBpmCandidate {
  if (winner.bpm >= 84) {
    return winner;
  }
  const doubleCandidate = candidates.find(
    (candidate) => Math.abs(candidate.bpm - winner.bpm * 2) < 1.5
  );
  if (doubleCandidate && doubleCandidate.energy >= winner.energy * 0.88) {
    return doubleCandidate;
  }
  return winner;
}

function detectMeterFeel(
  autocorrelation: Float32Array,
  bpm: number,
  envRate: number
): { readonly meterFeel: MeterFeel; readonly meterConfidence: number } {
  const beatLag = (60 / bpm) * envRate;
  const dupleSub = sampleFraction(autocorrelation, beatLag * 0.5);
  const dupleBar = sampleFraction(autocorrelation, beatLag * 4);
  const tripleSub = sampleFraction(autocorrelation, beatLag / 3);
  const tripleBar = sampleFraction(autocorrelation, beatLag * 3);
  const sextupleBar = sampleFraction(autocorrelation, beatLag * 6);

  const dupleEnergy = dupleSub * 0.55 + dupleBar * 0.45;
  const tripleEnergy = tripleSub * 0.45 + Math.max(tripleBar, sextupleBar) * 0.55;

  const meterFeel: MeterFeel = tripleEnergy > dupleEnergy * 1.08 ? 'triple' : 'duple';
  const totalMeter = Math.max(1e-6, dupleEnergy + tripleEnergy);
  const meterConfidence = clamp(Math.abs(dupleEnergy - tripleEnergy) / totalMeter + 0.52, 0.52, 0.98);
  return { meterFeel, meterConfidence };
}

function computeSmoothedOnsetScores(
  combinedEnv: Float32Array,
  lowEnv: Float32Array
): Float32Array {
  const frameCount = combinedEnv.length;
  const localScore = new Float32Array(frameCount);
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    localScore[frameIndex] = combinedEnv[frameIndex] * 0.65 + lowEnv[frameIndex] * 0.35;
  }

  const smoothed = new Float32Array(frameCount);
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    const prevWeighted = frameIndex > 0 ? localScore[frameIndex - 1] * 0.45 : 0;
    const currentScore = localScore[frameIndex];
    const nextWeighted = frameIndex + 1 < frameCount ? localScore[frameIndex + 1] * 0.45 : 0;
    smoothed[frameIndex] = Math.max(
      currentScore,
      prevWeighted + currentScore * 0.6,
      currentScore * 0.6 + nextWeighted
    );
  }
  return smoothed;
}

function runBeatDynamicProgramming(
  smoothed: Float32Array,
  beatFrames: number
): { readonly cumScore: Float32Array; readonly backLink: Int32Array } {
  const frameCount = smoothed.length;
  const minPrevGap = Math.max(4, Math.round(beatFrames * 0.82));
  const maxPrevGap = Math.round(beatFrames * 1.18);
  const tightness = 36.0;

  const cumScore = new Float32Array(frameCount);
  const backLink = new Int32Array(frameCount).fill(-1);

  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    let bestPrevScore = smoothed[frameIndex];
    let bestPrevIndex = -1;
    const startPrev = Math.max(0, frameIndex - maxPrevGap);
    const endPrev = frameIndex - minPrevGap;

    for (let prevIndex = startPrev; prevIndex <= endPrev; prevIndex += 1) {
      const intervalFrames = frameIndex - prevIndex;
      const logRatio = Math.log(intervalFrames / beatFrames);
      const candidateScore = cumScore[prevIndex] - tightness * logRatio * logRatio + smoothed[frameIndex];
      if (candidateScore > bestPrevScore) {
        bestPrevScore = candidateScore;
        bestPrevIndex = prevIndex;
      }
    }
    cumScore[frameIndex] = bestPrevScore;
    backLink[frameIndex] = bestPrevIndex;
  }
  return { cumScore, backLink };
}

function backtrackAndPadBeats(
  cumScore: Float32Array,
  backLink: Int32Array,
  envRate: number,
  beatFrames: number,
  bpm: number
): readonly number[] {
  const frameCount = cumScore.length;
  const tailStart = Math.max(0, frameCount - Math.round(beatFrames * 2.2));
  const tailIndices = createSequence(Math.max(1, frameCount - tailStart), tailStart);
  const bestEndIndex = findMaxBy(tailIndices, (index) => cumScore[index]) ?? frameCount - 1;

  const reversedBeats: number[] = [];
  let cursor = bestEndIndex;
  while (cursor >= 0) {
    reversedBeats.push(cursor / envRate);
    cursor = backLink[cursor];
  }
  const coreBeats = [...reversedBeats].reverse();
  if (coreBeats.length === 0) {
    return [];
  }

  const periodSec = 60 / bpm;
  const leadingCount = Math.max(0, Math.floor((coreBeats[0] - 0.02) / periodSec));
  const leadingBeats = createSequence(leadingCount, 1)
    .map((step) => coreBeats[0] - step * periodSec)
    .reverse();

  const totalDurationSec = frameCount / envRate;
  const lastCoreBeat = coreBeats[coreBeats.length - 1];
  const trailingCount = Math.max(
    0,
    Math.floor((totalDurationSec - 0.05 - lastCoreBeat) / periodSec)
  );
  const trailingBeats = createSequence(trailingCount, 1).map(
    (step) => lastCoreBeat + step * periodSec
  );

  return [...leadingBeats, ...coreBeats, ...trailingBeats].map((beatSec) =>
    roundToDecimals(beatSec, 3)
  );
}

function trackBeatsDP(
  combinedEnv: Float32Array,
  lowEnv: Float32Array,
  envRate: number,
  bpm: number
): readonly number[] {
  const beatFrames = (60 / Math.max(40, bpm)) * envRate;
  const smoothed = computeSmoothedOnsetScores(combinedEnv, lowEnv);
  const { cumScore, backLink } = runBeatDynamicProgramming(smoothed, beatFrames);
  return backtrackAndPadBeats(cumScore, backLink, envRate, beatFrames, bpm);
}

function estimateBarOneSlotFromTrackedBeats(
  beatTimesSec: readonly number[],
  combinedEnv: Float32Array,
  lowEnv: Float32Array,
  envRate: number,
  beatsPerBar: number
): number {
  if (beatTimesSec.length < beatsPerBar) {
    return 0;
  }

  const slotScores = new Float32Array(beatsPerBar);
  const windowHalfFrames = Math.max(2, Math.round(envRate * 0.025));

  for (let beatIndex = 0; beatIndex < beatTimesSec.length; beatIndex += 1) {
    const centerFrame = Math.round(beatTimesSec[beatIndex] * envRate);
    const rangeStart = Math.max(0, centerFrame - windowHalfFrames);
    const rangeEnd = Math.min(combinedEnv.length - 1, centerFrame + windowHalfFrames);

    let peakLow = 0;
    let peakCombined = 0;
    for (let frameIndex = rangeStart; frameIndex <= rangeEnd; frameIndex += 1) {
      if (lowEnv[frameIndex] > peakLow) peakLow = lowEnv[frameIndex];
      if (combinedEnv[frameIndex] > peakCombined) peakCombined = combinedEnv[frameIndex];
    }
    const slotIndex = beatIndex % beatsPerBar;
    slotScores[slotIndex] += peakLow * 1.6 + peakCombined * 0.6;
  }

  const slotIndices = createSequence(beatsPerBar);
  return findMaxBy(slotIndices, (slotIndex) => slotScores[slotIndex]) ?? 0;
}

function findBestGrooveWindow(
  combinedEnv: Float32Array,
  lowEnv: Float32Array,
  envRate: number,
  windowSec: number
): GrooveWindow {
  const totalFrames = combinedEnv.length;
  const windowFrames = Math.floor(windowSec * envRate);
  if (totalFrames <= windowFrames) {
    return { startFrame: 0, endFrame: totalFrames };
  }

  const stepFrames = Math.floor(4 * envRate);
  const candidateStarts = createSequence(
    Math.floor((totalFrames - windowFrames) / stepFrames) + 1
  ).map((stepIndex) => stepIndex * stepFrames);

  const scoreWindow = (startFrame: number): number => {
    let windowEnergy = 0;
    const endFrame = startFrame + windowFrames;
    for (let frameIndex = startFrame; frameIndex < endFrame; frameIndex += 2) {
      windowEnergy += combinedEnv[frameIndex] * 0.6 + lowEnv[frameIndex] * 0.4;
    }
    return windowEnergy;
  };

  const bestStart = findMaxBy(candidateStarts, scoreWindow) ?? 0;
  return { startFrame: bestStart, endFrame: bestStart + windowFrames };
}

function computeDualBandEnvelope(
  leftChannel: Float32Array,
  rightChannel: Float32Array | null,
  sampleRate: number,
  hopSize: number
): { readonly combinedEnv: Float32Array; readonly lowEnv: Float32Array } {
  const totalSamples = leftChannel.length;
  const frameCount = Math.max(1, Math.floor(totalSamples / hopSize));
  const rawCombined = new Float32Array(frameCount);
  const rawLow = new Float32Array(frameCount);

  const sampleStepSec = 1 / sampleRate;
  const rcConstant = 1 / (2 * Math.PI * 160);
  const lowpassAlpha = sampleStepSec / (rcConstant + sampleStepSec);
  let lowpassState = 0;
  let prevLowRms = 0;
  let prevFlux = 0;
  let prevSample = 0;

  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    const startOffset = frameIndex * hopSize;
    const endOffset = Math.min(totalSamples, startOffset + hopSize);
    const sampleCount = Math.max(1, endOffset - startOffset);
    let lowSumSquares = 0;
    let fluxSum = 0;

    for (let sampleIndex = startOffset; sampleIndex < endOffset; sampleIndex += 1) {
      const monoSample = rightChannel
        ? (leftChannel[sampleIndex] + rightChannel[sampleIndex]) * 0.5
        : leftChannel[sampleIndex];
      lowpassState += lowpassAlpha * (monoSample - lowpassState);
      lowSumSquares += lowpassState * lowpassState;
      fluxSum += Math.abs(monoSample - prevSample);
      prevSample = monoSample;
    }

    const lowRms = Math.sqrt(lowSumSquares / sampleCount);
    const highFlux = fluxSum / sampleCount;
    const deltaLow = Math.max(0, lowRms - prevLowRms);
    const deltaHigh = Math.max(0, highFlux - prevFlux);

    rawLow[frameIndex] = deltaLow;
    rawCombined[frameIndex] = deltaLow * 0.6 + deltaHigh * 0.4;
    prevLowRms = prevLowRms * 0.72 + lowRms * 0.28;
    prevFlux = prevFlux * 0.72 + highFlux * 0.28;
  }

  return {
    combinedEnv: normalizeEnvelopeCopy(rawCombined),
    lowEnv: normalizeEnvelopeCopy(rawLow),
  };
}

function extractOnsetPeaks(
  combinedEnv: Float32Array,
  lowEnv: Float32Array,
  envRate: number,
  offsetSec: number
): readonly OnsetPeak[] {
  const windowFrames = Math.max(2, Math.round(envRate * 0.045));
  let energySum = 0;
  for (let frameIndex = 0; frameIndex < combinedEnv.length; frameIndex += 1) {
    energySum += combinedEnv[frameIndex];
  }
  const meanEnergy = energySum / Math.max(1, combinedEnv.length);
  const minThreshold = Math.max(0.03, meanEnergy * 1.15);

  const peaks: OnsetPeak[] = [];
  for (let frameIndex = windowFrames; frameIndex < combinedEnv.length - windowFrames; frameIndex += 1) {
    const value = combinedEnv[frameIndex];
    if (value < minThreshold) continue;
    if (isLocalMaximum(combinedEnv, frameIndex, windowFrames, value)) {
      peaks.push({
        timeSec: offsetSec + frameIndex / envRate,
        strength: value,
        lowStrength: lowEnv[frameIndex],
      });
    }
  }
  return peaks;
}

function isLocalMaximum(
  values: Float32Array,
  centerIndex: number,
  halfWindow: number,
  centerValue: number
): boolean {
  for (
    let neighborIndex = centerIndex - halfWindow;
    neighborIndex <= centerIndex + halfWindow;
    neighborIndex += 1
  ) {
    if (neighborIndex !== centerIndex && values[neighborIndex] > centerValue) {
      return false;
    }
  }
  return true;
}

function scorePhaseFoldedConstantMs(peaks: readonly OnsetPeak[], bpm: number): number {
  if (peaks.length === 0) {
    return 0;
  }
  const periodSec = 60 / bpm;
  const binWidthSec = 0.008;
  const binCount = Math.max(24, Math.round(periodSec / binWidthSec));
  const histogram = new Float32Array(binCount);

  for (const peak of peaks) {
    const phase = ((peak.timeSec % periodSec) + periodSec) % periodSec;
    const binPosition = (phase / periodSec) * binCount;
    const lowerBin = Math.floor(binPosition) % binCount;
    const upperBin = (lowerBin + 1) % binCount;
    const fraction = binPosition - Math.floor(binPosition);
    const weight = peak.strength * 0.65 + peak.lowStrength * 0.35;
    histogram[lowerBin] += weight * (1 - fraction);
    histogram[upperBin] += weight * fraction;
  }

  const binIndices = createSequence(binCount);
  const scoreBin = (binIndex: number): number => {
    const prevOne = histogram[(binIndex - 1 + binCount) % binCount];
    const nextOne = histogram[(binIndex + 1) % binCount];
    const prevTwo = histogram[(binIndex - 2 + binCount) % binCount];
    const nextTwo = histogram[(binIndex + 2) % binCount];
    return histogram[binIndex] + (prevOne + nextOne) * 0.6 + (prevTwo + nextTwo) * 0.25;
  };
  const bestBin = findMaxBy(binIndices, scoreBin) ?? 0;
  return scoreBin(bestBin);
}

function measureHalfBeatStrength(peaks: readonly OnsetPeak[], bpm: number): number {
  const periodSec = 60 / bpm;
  const halfPeriodSec = periodSec * 0.5;
  let onBeatEnergy = 0;
  let offBeatEnergy = 0;

  for (const peak of peaks) {
    const phase = ((peak.timeSec % periodSec) + periodSec) % periodSec;
    const onBeatDistance = Math.min(phase, periodSec - phase);
    const offBeatDistance = Math.abs(phase - halfPeriodSec);
    if (onBeatDistance < 0.03) {
      onBeatEnergy += peak.strength;
    } else if (offBeatDistance < 0.03) {
      offBeatEnergy += peak.strength;
    }
  }
  return onBeatEnergy > 0 ? Math.min(1, offBeatEnergy / onBeatEnergy) : 0;
}

function findBestPresetMatch(
  presets: readonly TempoPreset[],
  unitCandidates: readonly number[],
  ratioUnits: number,
  fallbackPreset: TempoPreset,
  fallbackUnitSec: number
): { readonly preset: TempoPreset; readonly diff: number; readonly unitSec: number } {
  const combinations = unitCandidates.flatMap((unitSec) =>
    presets.map((preset) => ({
      preset,
      unitSec,
      diff: Math.abs(unitSec * ratioUnits - preset.cycleSec) / preset.cycleSec,
    }))
  );
  return (
    findMinBy(combinations, (match) => match.diff) ?? {
      preset: fallbackPreset,
      diff: Number.POSITIVE_INFINITY,
      unitSec: fallbackUnitSec,
    }
  );
}

function classifyTempoCategory(bpm: number, meterFeel: MeterFeel): TempoClassification {
  const beatSec = 60 / bpm;
  const presetsFullSwing = TOUR_TEMPO_PRESETS.filter((preset) => preset.category === '3:1');
  const presetsShortGame = TOUR_TEMPO_PRESETS.filter((preset) => preset.category === '2:1');

  const fullSwingUnits = [
    ...(bpm >= 145 ? [beatSec] : []),
    ...(bpm >= 75 && bpm <= 165 ? [beatSec * 0.5] : []),
    ...(bpm <= 76 ? [beatSec * 0.25] : []),
  ];
  const resolvedFullSwingUnits = fullSwingUnits.length > 0 ? fullSwingUnits : [beatSec * 0.5];
  const bestFullSwing = findBestPresetMatch(
    presetsFullSwing,
    resolvedFullSwingUnits,
    4,
    presetsFullSwing[1],
    beatSec * 0.5
  );

  const shortGameUnits = [beatSec, beatSec * 0.5, beatSec / 3].filter((unitSec) => {
    const cycleSec = unitSec * 3;
    return cycleSec >= 0.62 && cycleSec <= 1.24;
  });
  const bestShortGame = findBestPresetMatch(
    presetsShortGame,
    shortGameUnits,
    3,
    presetsShortGame[2],
    beatSec / 3
  );

  const chosenCategory = selectRecommendedCategory(
    bpm,
    meterFeel,
    bestFullSwing.diff,
    bestShortGame.diff
  );
  const displayBpm = formatBpm(bpm);

  if (chosenCategory === '2:1') {
    const feelLabel = meterFeel === 'triple' ? '3/4 · Triplet feel' : 'Slow groove · 2:1 pocket';
    return {
      category: '2:1',
      preset: bestShortGame.preset,
      unitSec: bestShortGame.unitSec,
      cycleSec: bestShortGame.unitSec * 3,
      reason: `${displayBpm} BPM · ${feelLabel} · Synced to ${bestShortGame.preset.label}`,
    };
  }

  const feelLabel = meterFeel === 'duple' ? '4/4 Duple feel' : 'Driving cadence';
  return {
    category: '3:1',
    preset: bestFullSwing.preset,
    unitSec: bestFullSwing.unitSec,
    cycleSec: bestFullSwing.unitSec * 4,
    reason: `${displayBpm} BPM · ${feelLabel} · Synced to ${bestFullSwing.preset.label}`,
  };
}

function selectRecommendedCategory(
  bpm: number,
  meterFeel: MeterFeel,
  fullSwingDiff: number,
  shortGameDiff: number
): TempoCategory {
  if (meterFeel === 'triple') return '2:1';
  if (bpm <= 87) return fullSwingDiff < 0.035 && shortGameDiff > 0.06 ? '3:1' : '2:1';
  return '3:1';
}

function sampleFraction(values: Float32Array, indexFloat: number): number {
  const baseIndex = Math.floor(indexFloat);
  if (baseIndex <= 0 || baseIndex + 1 >= values.length) {
    return 0;
  }
  const fraction = indexFloat - baseIndex;
  return values[baseIndex] * (1 - fraction) + values[baseIndex + 1] * fraction;
}

function normalizeEnvelopeCopy(envelope: Float32Array): Float32Array {
  let maxValue = 0;
  for (let frameIndex = 0; frameIndex < envelope.length; frameIndex += 1) {
    if (envelope[frameIndex] > maxValue) {
      maxValue = envelope[frameIndex];
    }
  }
  const normalized = new Float32Array(envelope.length);
  if (maxValue <= 1e-6) {
    return normalized;
  }
  for (let frameIndex = 0; frameIndex < envelope.length; frameIndex += 1) {
    normalized[frameIndex] = envelope[frameIndex] / maxValue;
  }
  return normalized;
}

function extractWaveform(
  leftChannel: Float32Array,
  rightChannel: Float32Array | null,
  binCount: number
): readonly number[] {
  const sampleCount = leftChannel.length;
  const binSize = Math.max(1, Math.floor(sampleCount / binCount));
  const rawPeaks = createSequence(binCount).map((binIndex) =>
    measureBinPeak(leftChannel, rightChannel, binIndex * binSize, binSize, sampleCount)
  );
  const maxPeak = rawPeaks.reduce((largest, peak) => Math.max(largest, peak), 0);

  if (maxPeak > 1e-6) {
    return rawPeaks.map((peak) => Math.max(0.08, roundToDecimals(peak / maxPeak, 3)));
  }
  return rawPeaks.map(() => 0.15);
}

function measureBinPeak(
  leftChannel: Float32Array,
  rightChannel: Float32Array | null,
  startSample: number,
  binSize: number,
  totalSamples: number
): number {
  const endSample = Math.min(totalSamples, startSample + binSize);
  const stride = Math.max(1, Math.floor((endSample - startSample) / 120));
  let peak = 0;
  for (let sampleIndex = startSample; sampleIndex < endSample; sampleIndex += stride) {
    const sampleAmp = rightChannel
      ? Math.abs((leftChannel[sampleIndex] + rightChannel[sampleIndex]) * 0.5)
      : Math.abs(leftChannel[sampleIndex]);
    if (sampleAmp > peak) {
      peak = sampleAmp;
    }
  }
  return peak;
}
