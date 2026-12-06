import {
  BreakStyle,
  CadenceInterval,
  LiveTempoSnapshot,
  SongRecord,
  SyncMode,
  TempoPreset,
  ToneSound,
} from '../types/tempo';
import { clamp } from '../utils';
import { DrumBreakSynth, ScheduledBreakNode } from './drum-break-synth';
import {
  ScheduledSwing,
  computeBarBeatPosition,
  computeSwingPhaseSnapshot,
  findActiveSwing,
  findBarSlotIndex,
} from './snapshot-math';
import { computeTrackSyncTiming } from './tempo-timing';

interface ScheduledToneNode {
  readonly when: number;
  readonly osc: OscillatorNode;
  readonly env: GainNode;
}

interface CadenceTimingSpec {
  readonly intervalSongSec: number;
  readonly anchorSongSec: number;
  readonly beatSongSec: number;
  readonly beatsPerBar: number;
  readonly beatsPerCadence: number;
  readonly backswingSec: number;
  readonly downswingSec: number;
  readonly cycleSec: number;
  readonly playbackRate: number;
  readonly subdivisionLabel: string;
}

const PREVIEW_PAUSE_SECONDS: Readonly<Record<CadenceInterval, number>> = {
  continuous: 0.9,
  '1-bar': 1.6,
  '2-bars': 2.4,
  '4-bars': 4.0,
};

const PREVIEW_BREAK_BARS: Readonly<Record<CadenceInterval, number>> = {
  continuous: 1,
  '1-bar': 2,
  '2-bars': 3,
  '4-bars': 4,
};

const DEFAULT_TIMING_SPEC: CadenceTimingSpec = {
  intervalSongSec: 2.0,
  anchorSongSec: 0,
  beatSongSec: 0.5,
  beatsPerBar: 4,
  beatsPerCadence: 4,
  backswingSec: 0.7,
  downswingSec: 0.233,
  cycleSec: 0.933,
  playbackRate: 1.0,
  subdivisionLabel: '1/8 note',
};

const SCHEDULER_LOOKAHEAD_SEC = 0.14;
const SCHEDULER_INTERVAL_MS = 25;

export class TempoSyncEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private toneGain: GainNode | null = null;
  private breakGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;

  private activeBuffer: AudioBuffer | null = null;
  private activeSong: SongRecord | null = null;
  private syncMode: SyncMode = 'follow-song';
  private cadenceInterval: CadenceInterval = '2-bars';

  private musicVolume = 0.8;
  private toneVolume = 0.85;
  private breakVolume = 0.72;
  private tonesMuted = false;
  private toneSound: ToneSound = 'tour-tempo';
  private breakStyle: BreakStyle = 'off';

  private isPlaying = false;
  private isPreviewMode = false;
  private previewPreset: TempoPreset | null = null;

  private startedAtCtxTime = 0;
  private startedOffsetSongSec = 0;
  private currentPlaybackRate = 1.0;

  private schedulerTimer: number | null = null;
  private lastScheduledCycleIndex = Number.NEGATIVE_INFINITY;
  private lastScheduledBreakStep = -1;
  private recentSwings: readonly ScheduledSwing[] = [];
  private scheduledToneNodes: readonly ScheduledToneNode[] = [];
  private scheduledBreakNodes: readonly ScheduledBreakNode[] = [];
  private readonly breakSynth = new DrumBreakSynth();
  private onTrackEnded: (() => void) | null = null;
  private readonly stateListeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notifyStateChange(): void {
    this.stateListeners.forEach((listener) => listener());
  }

  public setOnTrackEnded(callback: (() => void) | null): void {
    this.onTrackEnded = callback;
  }

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioConstructor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioConstructor();
      this.musicGain = this.ctx.createGain();
      this.toneGain = this.ctx.createGain();
      this.breakGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.toneGain.gain.value = this.tonesMuted ? 0 : this.toneVolume;
      this.breakGain.gain.value = this.breakVolume;
      this.musicGain.connect(this.ctx.destination);
      this.toneGain.connect(this.ctx.destination);
      this.breakGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
    const audioContext = this.ensureContext();
    return audioContext.decodeAudioData(data.slice(0));
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = clamp(volume, 0, 1);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setToneVolume(volume: number): void {
    this.toneVolume = clamp(volume, 0, 1);
    if (this.toneGain && this.ctx && !this.tonesMuted) {
      this.toneGain.gain.setTargetAtTime(this.toneVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setBreakVolume(volume: number): void {
    this.breakVolume = clamp(volume, 0, 1);
    if (this.breakGain && this.ctx) {
      this.breakGain.gain.setTargetAtTime(this.breakVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setTonesMuted(muted: boolean): void {
    this.tonesMuted = muted;
    if (this.toneGain && this.ctx) {
      this.toneGain.gain.setTargetAtTime(muted ? 0 : this.toneVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setToneSound(sound: ToneSound): void {
    this.toneSound = sound;
  }

  public setBreakStyle(style: BreakStyle): void {
    const wasOff = this.breakStyle === 'off';
    const willBeOff = style === 'off';
    this.breakStyle = style;

    if (this.isPlaying && this.isPreviewMode && this.previewPreset) {
      if (wasOff !== willBeOff) {
        this.startTonePreview(this.previewPreset, this.cadenceInterval);
      } else {
        this.cancelFutureBreakNodes();
        this.lastScheduledBreakStep = -1;
        this.schedulerTick();
      }
    }
    this.notifyStateChange();
  }

  public getCurrentSongPosition(): number {
    return this.getCurrentSongPositionSec();
  }

  public updateSongSettings(
    song: SongRecord,
    syncMode: SyncMode,
    cadenceInterval: CadenceInterval
  ): void {
    const wasPlaying = this.isPlaying && !this.isPreviewMode;
    const currentPosition = wasPlaying
      ? this.getCurrentSongPositionSec()
      : this.startedOffsetSongSec;

    this.activeSong = song;
    this.syncMode = syncMode;
    this.cadenceInterval = cadenceInterval;

    if (wasPlaying && this.activeBuffer && this.ctx) {
      const timing = computeTrackSyncTiming(song, syncMode);
      if (this.sourceNode && Math.abs(timing.playbackRate - this.currentPlaybackRate) > 0.0005) {
        this.startedOffsetSongSec = currentPosition;
        this.startedAtCtxTime = this.ctx.currentTime;
        this.currentPlaybackRate = timing.playbackRate;
        this.sourceNode.playbackRate.setValueAtTime(timing.playbackRate, this.ctx.currentTime);
      }
      this.cancelFutureScheduledTones();
      this.lastScheduledCycleIndex = Number.NEGATIVE_INFINITY;
      const nowTime = this.ctx.currentTime;
      this.recentSwings = this.recentSwings.filter((swing) => swing.takeawayTime <= nowTime);
      this.schedulerTick();
    }
    this.notifyStateChange();
  }

  public loadTrack(song: SongRecord, buffer: AudioBuffer, startOffsetSec = 0): void {
    this.stop();
    this.activeSong = song;
    this.activeBuffer = buffer;
    this.startedOffsetSongSec = clamp(startOffsetSec, 0, buffer.duration);
    this.isPreviewMode = false;
    this.notifyStateChange();
  }

  public playTrack(
    song: SongRecord,
    buffer: AudioBuffer,
    syncMode: SyncMode,
    cadenceInterval: CadenceInterval,
    fromSec?: number
  ): void {
    const audioContext = this.ensureContext();
    this.stopSourceOnly();
    this.stopScheduler();
    this.cancelFutureScheduledTones();

    this.activeSong = song;
    this.activeBuffer = buffer;
    this.syncMode = syncMode;
    this.cadenceInterval = cadenceInterval;
    this.isPreviewMode = false;

    const timing = computeTrackSyncTiming(song, syncMode);
    this.currentPlaybackRate = timing.playbackRate;
    const startOffset = this.resolveStartOffset(buffer.duration, fromSec);

    const source = this.createTrackSource(audioContext, buffer, startOffset);
    const startTime = audioContext.currentTime + 0.03;
    source.start(startTime, startOffset);

    this.sourceNode = source;
    this.startedAtCtxTime = startTime;
    this.startedOffsetSongSec = startOffset;
    this.isPlaying = true;
    this.lastScheduledCycleIndex = Number.NEGATIVE_INFINITY;
    this.recentSwings = [];

    this.startScheduler();
    this.notifyStateChange();
  }

  private resolveStartOffset(durationSec: number, fromSec?: number): number {
    const maxOffset = Math.max(0, durationSec - 0.05);
    if (fromSec !== undefined) {
      return clamp(fromSec, 0, maxOffset);
    }
    return this.startedOffsetSongSec >= maxOffset ? 0 : this.startedOffsetSongSec;
  }

  private createTrackSource(
    audioContext: AudioContext,
    buffer: AudioBuffer,
    _startOffset: number
  ): AudioBufferSourceNode {
    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = this.currentPlaybackRate;
    if (this.musicGain) {
      source.connect(this.musicGain);
    }
    source.onended = () => this.handleSourceEnded(source, audioContext, buffer.duration);
    return source;
  }

  private handleSourceEnded(
    source: AudioBufferSourceNode,
    audioContext: AudioContext,
    durationSec: number
  ): void {
    if (this.sourceNode !== source || !this.isPlaying) {
      return;
    }
    const elapsedSong = (audioContext.currentTime - this.startedAtCtxTime) * this.currentPlaybackRate;
    const finalPosition = this.startedOffsetSongSec + elapsedSong;
    if (finalPosition >= durationSec - 0.25) {
      this.stop();
      this.startedOffsetSongSec = 0;
      this.onTrackEnded?.();
    }
  }

  public startTonePreview(preset: TempoPreset, cadenceInterval: CadenceInterval): void {
    const audioContext = this.ensureContext();
    this.stop();

    this.isPreviewMode = true;
    this.previewPreset = preset;
    this.cadenceInterval = cadenceInterval;
    this.startedAtCtxTime = audioContext.currentTime + 0.05;
    this.startedOffsetSongSec = 0;
    this.currentPlaybackRate = 1.0;
    this.isPlaying = true;
    this.lastScheduledCycleIndex = Number.NEGATIVE_INFINITY;
    this.lastScheduledBreakStep = -1;
    this.recentSwings = [];

    this.startScheduler();
    this.notifyStateChange();
  }

  public pause(): void {
    if (!this.isPlaying) {
      return;
    }
    if (!this.isPreviewMode) {
      this.startedOffsetSongSec = this.getCurrentSongPositionSec();
    }
    this.stopSourceOnly();
    this.stopScheduler();
    this.cancelFutureScheduledTones();
    this.cancelFutureBreakNodes();
    this.isPlaying = false;
    this.notifyStateChange();
  }

  public seek(targetSec: number): void {
    if (!this.activeBuffer || !this.activeSong) {
      return;
    }
    const clampedTarget = clamp(targetSec, 0, Math.max(0, this.activeBuffer.duration - 0.05));
    this.startedOffsetSongSec = clampedTarget;
    if (this.isPlaying && !this.isPreviewMode) {
      this.playTrack(
        this.activeSong,
        this.activeBuffer,
        this.syncMode,
        this.cadenceInterval,
        clampedTarget
      );
      return;
    }
    this.notifyStateChange();
  }

  public stop(): void {
    this.stopSourceOnly();
    this.stopScheduler();
    this.cancelFutureScheduledTones();
    this.cancelFutureBreakNodes();
    this.isPlaying = false;
    this.isPreviewMode = false;
    this.recentSwings = [];
    this.lastScheduledCycleIndex = Number.NEGATIVE_INFINITY;
    this.lastScheduledBreakStep = -1;
    this.notifyStateChange();
  }

  private cancelFutureScheduledTones(): void {
    if (!this.ctx) {
      this.scheduledToneNodes = [];
      return;
    }
    const nowTime = this.ctx.currentTime;
    const retainedNodes: ScheduledToneNode[] = [];
    for (const scheduled of this.scheduledToneNodes) {
      if (scheduled.when > nowTime + 0.008) {
        this.safelyStopNode(scheduled.osc, scheduled.env);
      } else if (scheduled.when > nowTime - 0.3) {
        retainedNodes.push(scheduled);
      }
    }
    this.scheduledToneNodes = retainedNodes;
  }

  private cancelFutureBreakNodes(): void {
    if (!this.ctx) {
      this.scheduledBreakNodes = [];
      return;
    }
    const nowTime = this.ctx.currentTime;
    const retainedNodes: ScheduledBreakNode[] = [];
    for (const scheduled of this.scheduledBreakNodes) {
      if (scheduled.when > nowTime + 0.008) {
        this.safelyStopNode(scheduled.node, scheduled.gain);
      } else if (scheduled.when > nowTime - 0.35) {
        retainedNodes.push(scheduled);
      }
    }
    this.scheduledBreakNodes = retainedNodes;
  }

  private safelyStopNode(sourceNode: AudioScheduledSourceNode, gainNode: GainNode): void {
    try {
      sourceNode.stop();
      sourceNode.disconnect();
      gainNode.disconnect();
    } catch {
      // Node already stopped
    }
  }

  private stopSourceOnly(): void {
    if (!this.sourceNode) {
      return;
    }
    try {
      this.sourceNode.onended = null;
      this.sourceNode.stop();
      this.sourceNode.disconnect();
    } catch {
      // Source already stopped
    }
    this.sourceNode = null;
  }

  private stopScheduler(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private getCurrentSongPositionSec(): number {
    if (!this.ctx || !this.isPlaying || this.isPreviewMode) {
      return this.startedOffsetSongSec;
    }
    const elapsedSec = Math.max(0, this.ctx.currentTime - this.startedAtCtxTime);
    const songPosition = this.startedOffsetSongSec + elapsedSec * this.currentPlaybackRate;
    return this.activeBuffer ? Math.min(this.activeBuffer.duration, songPosition) : songPosition;
  }

  private getCadenceTiming(): CadenceTimingSpec {
    if (this.isPreviewMode && this.previewPreset) {
      return this.getPreviewCadenceTiming(this.previewPreset);
    }
    if (!this.activeSong) {
      return DEFAULT_TIMING_SPEC;
    }
    return this.getSongCadenceTiming(this.activeSong);
  }

  private getPreviewCadenceTiming(preset: TempoPreset): CadenceTimingSpec {
    if (this.breakStyle !== 'off') {
      const barsPerCycle = PREVIEW_BREAK_BARS[this.cadenceInterval];
      const barSec = preset.category === '3:1' ? preset.unitSec * 8 : preset.unitSec * 6;
      const beatsPerBar = preset.category === '3:1' ? 4 : 6;
      const beatSongSec = preset.category === '3:1' ? preset.unitSec * 2 : preset.unitSec;
      return {
        intervalSongSec: barSec * barsPerCycle,
        anchorSongSec: 0,
        beatSongSec,
        beatsPerBar,
        beatsPerCadence: beatsPerBar * barsPerCycle,
        backswingSec: preset.backswingSec,
        downswingSec: preset.downswingSec,
        cycleSec: preset.cycleSec,
        playbackRate: 1.0,
        subdivisionLabel: preset.label,
      };
    }

    const pauseSec = PREVIEW_PAUSE_SECONDS[this.cadenceInterval];
    const beatsPerBar = preset.category === '2:1' ? 3 : 4;
    return {
      intervalSongSec: preset.cycleSec + pauseSec,
      anchorSongSec: 0,
      beatSongSec: preset.unitSec * 2,
      beatsPerBar,
      beatsPerCadence: beatsPerBar,
      backswingSec: preset.backswingSec,
      downswingSec: preset.downswingSec,
      cycleSec: preset.cycleSec,
      playbackRate: 1.0,
      subdivisionLabel: preset.label,
    };
  }

  private getSongCadenceTiming(song: SongRecord): CadenceTimingSpec {
    const timing = computeTrackSyncTiming(song, this.syncMode);
    const beatSongSec = 60 / Math.max(40, song.bpm);
    const beatsPerBar = song.meterFeel === 'triple' ? 3 : 4;
    const barSongSec = beatSongSec * beatsPerBar;
    const nativeCycleSongSec = timing.cycleSec * timing.playbackRate;
    const beatsPerCadence = this.resolveSongBeatsPerCadence(
      beatsPerBar,
      beatSongSec,
      barSongSec,
      nativeCycleSongSec
    );

    return {
      intervalSongSec: beatSongSec * beatsPerCadence,
      anchorSongSec: song.downbeatOffsetSec + song.phaseNudgeSec,
      beatSongSec,
      beatsPerBar,
      beatsPerCadence,
      backswingSec: timing.backswingSec,
      downswingSec: timing.downswingSec,
      cycleSec: timing.cycleSec,
      playbackRate: timing.playbackRate,
      subdivisionLabel: timing.subdivisionLabel,
    };
  }

  private resolveSongBeatsPerCadence(
    beatsPerBar: number,
    beatSongSec: number,
    barSongSec: number,
    nativeCycleSongSec: number
  ): number {
    if (this.cadenceInterval === 'continuous') {
      if (beatsPerBar === 4 && nativeCycleSongSec <= beatSongSec * 1.92) return 2;
      if (nativeCycleSongSec <= barSongSec * 0.96) return beatsPerBar;
      return beatsPerBar * 2;
    }
    if (this.cadenceInterval === '1-bar') {
      return nativeCycleSongSec <= barSongSec * 0.96 ? beatsPerBar : beatsPerBar * 2;
    }
    if (this.cadenceInterval === '2-bars') {
      return beatsPerBar * 2;
    }
    return beatsPerBar * 4;
  }

  private startScheduler(): void {
    this.stopScheduler();
    this.schedulerTick();
    this.schedulerTimer = window.setInterval(() => this.schedulerTick(), SCHEDULER_INTERVAL_MS);
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.isPlaying) {
      return;
    }
    const nowTime = this.ctx.currentTime;
    const spec = this.getCadenceTiming();

    if (this.isPreviewMode) {
      this.schedulePreviewTones(nowTime, spec);
      this.schedulePreviewBreakSteps(nowTime);
      return;
    }
    if (!this.activeBuffer || !this.activeSong) {
      return;
    }

    const currentSongPos = this.getCurrentSongPositionSec();
    const trackedBeats = this.activeSong.beatTimesSec;
    if (trackedBeats && trackedBeats.length >= 4) {
      this.scheduleTrackedSongCues(nowTime, currentSongPos, trackedBeats, spec);
      return;
    }
    this.scheduleGridSongCues(nowTime, currentSongPos, spec);
  }

  private schedulePreviewTones(nowTime: number, spec: CadenceTimingSpec): void {
    const elapsedSec = nowTime - this.startedAtCtxTime;
    const currentCycle = Math.max(0, Math.floor(elapsedSec / spec.intervalSongSec));
    for (let cycleIndex = currentCycle; cycleIndex <= currentCycle + 2; cycleIndex += 1) {
      if (cycleIndex <= this.lastScheduledCycleIndex) continue;
      const takeawayTime = this.startedAtCtxTime + cycleIndex * spec.intervalSongSec;
      if (takeawayTime <= nowTime + SCHEDULER_LOOKAHEAD_SEC && takeawayTime >= nowTime - 0.02) {
        this.scheduleThreeTones(
          takeawayTime,
          spec.backswingSec,
          spec.downswingSec,
          spec.intervalSongSec
        );
        this.lastScheduledCycleIndex = cycleIndex;
      }
    }
  }

  private schedulePreviewBreakSteps(nowTime: number): void {
    if (this.breakStyle === 'off' || !this.previewPreset || !this.breakGain || !this.ctx) {
      return;
    }
    const preset = this.previewPreset;
    const stepSec = preset.unitSec * 0.5;
    const stepsPerBar = preset.category === '3:1' ? 16 : 12;
    const barsPerCycle = PREVIEW_BREAK_BARS[this.cadenceInterval];
    const swingFactor =
      this.breakStyle === 'boom-bap' ? 0.09 : this.breakStyle === 'lofi-brush' ? 0.07 : 0;

    const elapsedSec = nowTime - this.startedAtCtxTime;
    const minStep = Math.max(0, Math.floor(elapsedSec / stepSec));
    const maxStep = Math.ceil((elapsedSec + SCHEDULER_LOOKAHEAD_SEC) / stepSec);
    const newlyScheduled: ScheduledBreakNode[] = [];

    for (let stepIndex = minStep; stepIndex <= maxStep; stepIndex += 1) {
      if (stepIndex <= this.lastScheduledBreakStep) continue;
      const stepInBar = stepIndex % stepsPerBar;
      const barInCycle = Math.floor(stepIndex / stepsPerBar) % barsPerCycle;
      const swingOffset = stepInBar % 2 === 1 ? stepSec * swingFactor : 0;
      const stepTime = this.startedAtCtxTime + stepIndex * stepSec + swingOffset;

      if (stepTime >= nowTime - 0.015 && stepTime <= nowTime + SCHEDULER_LOOKAHEAD_SEC) {
        const clampedStepTime = Math.max(nowTime + 0.002, stepTime);
        const stepNodes = this.breakSynth.triggerStep(
          this.ctx,
          this.breakGain,
          clampedStepTime,
          stepInBar,
          preset.category,
          this.breakStyle,
          barInCycle === 0,
          barInCycle === barsPerCycle - 1
        );
        newlyScheduled.push(...stepNodes);
        this.lastScheduledBreakStep = stepIndex;
      }
    }

    if (newlyScheduled.length > 0) {
      const merged = [...this.scheduledBreakNodes, ...newlyScheduled];
      this.scheduledBreakNodes = merged.length > 96 ? merged.slice(-64) : merged;
    }
  }

  private scheduleTrackedSongCues(
    nowTime: number,
    currentSongPos: number,
    trackedBeats: readonly number[],
    spec: CadenceTimingSpec
  ): void {
    if (!this.activeBuffer || !this.activeSong || spec.beatsPerCadence <= 0) {
      return;
    }
    const lookaheadSongSec = SCHEDULER_LOOKAHEAD_SEC * spec.playbackRate;
    const nudgeSec = this.activeSong.phaseNudgeSec;
    const barSlot = findBarSlotIndex(
      trackedBeats,
      this.activeSong.downbeatOffsetSec,
      spec.beatsPerBar
    );
    const maxCycles = Math.ceil(trackedBeats.length / spec.beatsPerCadence);

    for (let cycleIndex = 0; cycleIndex <= maxCycles; cycleIndex += 1) {
      const beatIndex = barSlot + cycleIndex * spec.beatsPerCadence;
      if (beatIndex >= trackedBeats.length) break;

      const takeawaySongSec = trackedBeats[beatIndex] + nudgeSec;
      if (takeawaySongSec > currentSongPos + lookaheadSongSec) break;
      if (cycleIndex <= this.lastScheduledCycleIndex) continue;
      if (
        takeawaySongSec < 0 ||
        takeawaySongSec >= this.activeBuffer.duration - spec.cycleSec * 0.5
      ) {
        continue;
      }

      const takeawayCtxTime =
        this.startedAtCtxTime + (takeawaySongSec - this.startedOffsetSongSec) / spec.playbackRate;
      if (
        takeawayCtxTime >= nowTime - 0.015 &&
        takeawayCtxTime <= nowTime + SCHEDULER_LOOKAHEAD_SEC
      ) {
        const localScale = this.computeLocalBeatScale(trackedBeats, beatIndex, spec);
        const nextBeatIndex = beatIndex + spec.beatsPerCadence;
        const intervalRealSec =
          nextBeatIndex < trackedBeats.length
            ? Math.max(
                0.2,
                (trackedBeats[nextBeatIndex] - trackedBeats[beatIndex]) / spec.playbackRate
              )
            : spec.intervalSongSec / spec.playbackRate;

        this.scheduleThreeTones(
          Math.max(nowTime + 0.002, takeawayCtxTime),
          spec.backswingSec * localScale,
          spec.downswingSec * localScale,
          intervalRealSec
        );
        this.lastScheduledCycleIndex = cycleIndex;
      }
    }
  }

  private computeLocalBeatScale(
    trackedBeats: readonly number[],
    beatIndex: number,
    spec: CadenceTimingSpec
  ): number {
    if (this.syncMode !== 'follow-song') {
      return 1.0;
    }
    const span = Math.min(spec.beatsPerBar, trackedBeats.length - 1 - beatIndex);
    if (span < 1) {
      return 1.0;
    }
    const localBeatSec = (trackedBeats[beatIndex + span] - trackedBeats[beatIndex]) / span;
    return clamp(localBeatSec / spec.beatSongSec, 0.86, 1.14);
  }

  private scheduleGridSongCues(
    nowTime: number,
    currentSongPos: number,
    spec: CadenceTimingSpec
  ): void {
    if (!this.activeBuffer || spec.intervalSongSec <= 0) {
      return;
    }
    const lookaheadSongSec = SCHEDULER_LOOKAHEAD_SEC * spec.playbackRate;
    const minCycle = Math.floor((currentSongPos - spec.anchorSongSec) / spec.intervalSongSec);
    const maxCycle = Math.ceil(
      (currentSongPos + lookaheadSongSec - spec.anchorSongSec) / spec.intervalSongSec
    );

    for (let cycleIndex = minCycle; cycleIndex <= maxCycle; cycleIndex += 1) {
      if (cycleIndex <= this.lastScheduledCycleIndex) continue;
      const takeawaySongSec = spec.anchorSongSec + cycleIndex * spec.intervalSongSec;
      if (
        takeawaySongSec < 0 ||
        takeawaySongSec >= this.activeBuffer.duration - spec.cycleSec * 0.5
      ) {
        continue;
      }

      const takeawayCtxTime =
        this.startedAtCtxTime + (takeawaySongSec - this.startedOffsetSongSec) / spec.playbackRate;
      if (
        takeawayCtxTime >= nowTime - 0.015 &&
        takeawayCtxTime <= nowTime + SCHEDULER_LOOKAHEAD_SEC
      ) {
        this.scheduleThreeTones(
          Math.max(nowTime + 0.002, takeawayCtxTime),
          spec.backswingSec,
          spec.downswingSec,
          spec.intervalSongSec / spec.playbackRate
        );
        this.lastScheduledCycleIndex = cycleIndex;
      }
    }
  }

  private scheduleThreeTones(
    takeawayTime: number,
    backswingSec: number,
    downswingSec: number,
    intervalRealSec: number
  ): void {
    const topTime = takeawayTime + backswingSec;
    const impactTime = topTime + downswingSec;

    if (this.toneSound === 'tour-tempo') {
      this.triggerTourTempoBeep(takeawayTime, 587.33, 0.062, 0.78);
      this.triggerTourTempoBeep(topTime, 880.0, 0.062, 0.86);
      this.triggerTourTempoBeep(impactTime, 1318.51, 0.082, 0.96);
    } else {
      this.triggerTone(takeawayTime, 880.0, 0.055, 0.85, 'sine');
      this.triggerTone(topTime, 880.0, 0.055, 0.85, 'sine');
      this.triggerTone(impactTime, 880.0, 0.07, 0.95, 'sine');
    }

    const nextSwing: ScheduledSwing = {
      takeawayTime,
      topTime,
      impactTime,
      intervalStart: takeawayTime,
      intervalEnd: takeawayTime + intervalRealSec,
    };
    const updatedSwings = [...this.recentSwings, nextSwing];
    this.recentSwings = updatedSwings.length > 8 ? updatedSwings.slice(-8) : updatedSwings;
  }

  private triggerTourTempoBeep(
    when: number,
    frequencyHz: number,
    durationSec: number,
    peakAmplitude: number
  ): void {
    if (!this.ctx || !this.toneGain) {
      return;
    }
    const fundamentalOsc = this.ctx.createOscillator();
    const harmonicOsc = this.ctx.createOscillator();
    const harmonicGain = this.ctx.createGain();
    const envelope = this.ctx.createGain();

    fundamentalOsc.type = 'sine';
    fundamentalOsc.frequency.setValueAtTime(frequencyHz, when);

    harmonicOsc.type = 'sine';
    harmonicOsc.frequency.setValueAtTime(frequencyHz * 2, when);
    harmonicGain.gain.setValueAtTime(0.16, when);

    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.linearRampToValueAtTime(peakAmplitude, when + 0.004);
    envelope.gain.exponentialRampToValueAtTime(peakAmplitude * 0.55, when + durationSec * 0.55);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + durationSec);

    fundamentalOsc.connect(envelope);
    harmonicOsc.connect(harmonicGain);
    harmonicGain.connect(envelope);
    envelope.connect(this.toneGain);

    fundamentalOsc.start(when);
    harmonicOsc.start(when);
    fundamentalOsc.stop(when + durationSec + 0.02);
    harmonicOsc.stop(when + durationSec + 0.02);

    this.appendScheduledToneNodes([
      { when, osc: fundamentalOsc, env: envelope },
      { when, osc: harmonicOsc, env: harmonicGain },
    ]);
  }

  private triggerTone(
    when: number,
    frequencyHz: number,
    durationSec: number,
    peakAmplitude: number,
    waveType: OscillatorType
  ): void {
    if (!this.ctx || !this.toneGain) {
      return;
    }
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    oscillator.type = waveType;
    oscillator.frequency.setValueAtTime(frequencyHz, when);

    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(peakAmplitude, when + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + durationSec);

    oscillator.connect(envelope);
    envelope.connect(this.toneGain);
    oscillator.start(when);
    oscillator.stop(when + durationSec + 0.02);

    this.appendScheduledToneNodes([{ when, osc: oscillator, env: envelope }]);
  }

  private appendScheduledToneNodes(newNodes: readonly ScheduledToneNode[]): void {
    const merged = [...this.scheduledToneNodes, ...newNodes];
    this.scheduledToneNodes = merged.length > 48 ? merged.slice(-32) : merged;
  }

  public getSnapshot(): LiveTempoSnapshot {
    const spec = this.getCadenceTiming();
    const durationSec = this.isPreviewMode ? 0 : (this.activeBuffer?.duration ?? 0);
    const currentTimeSec = this.getCurrentSongPositionSec();

    const barBeat = computeBarBeatPosition({
      isPreviewBreakPlaying: Boolean(
        this.isPreviewMode && this.previewPreset && this.breakStyle !== 'off' && this.ctx && this.isPlaying
      ),
      previewElapsedSec: this.ctx ? this.ctx.currentTime - this.startedAtCtxTime : 0,
      activeSong: this.isPreviewMode ? null : this.activeSong,
      currentTimeSec,
      anchorSongSec: spec.anchorSongSec,
      beatSongSec: spec.beatSongSec,
      beatsPerBar: spec.beatsPerBar,
    });

    const baseSnapshot = {
      isPlaying: this.isPlaying,
      isPreviewMode: this.isPreviewMode,
      currentTimeSec,
      durationSec,
      effectiveCycleSec: spec.cycleSec,
      effectivePlaybackRate: spec.playbackRate,
      subdivisionLabel: spec.subdivisionLabel,
      currentBar: barBeat.currentBar,
      currentBeatInBar: barBeat.currentBeatInBar,
      beatsPerBar: spec.beatsPerBar,
      beatProgress: barBeat.beatProgress,
    };

    if (!this.ctx || !this.isPlaying) {
      return {
        ...baseSnapshot,
        isPlaying: false,
        phase: 'idle',
        swingProgress: 0,
        cadenceProgress: 0,
        activeCue: 0,
        nextSwingInSec: 0,
      };
    }

    const activeSwing = findActiveSwing(this.recentSwings, this.ctx.currentTime);
    if (!activeSwing) {
      return {
        ...baseSnapshot,
        phase: 'idle',
        swingProgress: 0,
        cadenceProgress: 0,
        activeCue: 0,
        nextSwingInSec: 0,
      };
    }

    const swingSnapshot = computeSwingPhaseSnapshot(activeSwing, this.ctx.currentTime);
    return { ...baseSnapshot, ...swingSnapshot };
  }
}
