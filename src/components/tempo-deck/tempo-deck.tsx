import React from 'react';
import { getPresetById, getPresetsForCategory } from '../../audio/tempo-timing';
import {
  BreakStyle,
  CadenceInterval,
  DeckMode,
  LiveTempoSnapshot,
  SongRecord,
  SyncMode,
  TempoCategory,
  ToneSound,
} from '../../types/tempo';
import { formatBpm } from '../../utils';
import { BeatMonitor } from '../beat-monitor';
import { CalibrationControls } from '../calibration-controls';
import { MixControls } from '../mix-controls';
import { SegmentedControl, SegmentedOption } from '../segmented-control';
import { TempoVisualizer } from '../tempo-visualizer';
import { WaveformScrubber } from '../waveform-scrubber';
import { PresetSelector } from './preset-selector';
import { TransportControls } from './transport-controls';

export interface TempoDeckProps {
  readonly deckMode: DeckMode;
  readonly onChangeDeckMode: (mode: DeckMode) => void;
  readonly activeSong: SongRecord | null;
  readonly previewCategory: TempoCategory;
  readonly previewPresetId: string;
  readonly onChangePreviewCategory: (category: TempoCategory) => void;
  readonly onChangePreviewPreset: (presetId: string) => void;
  readonly snapshot: LiveTempoSnapshot;
  readonly isLoadingTrack: boolean;
  readonly syncMode: SyncMode;
  readonly cadenceInterval: CadenceInterval;
  readonly toneSound: ToneSound;
  readonly breakStyle: BreakStyle;
  readonly musicVolume: number;
  readonly toneVolume: number;
  readonly breakVolume: number;
  readonly tonesMuted: boolean;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly onTogglePlay: () => void;
  readonly onPrevTrack: () => void;
  readonly onNextTrack: () => void;
  readonly onSeek: (seconds: number) => void;
  readonly onChangeSyncMode: (mode: SyncMode) => void;
  readonly onChangeCadenceInterval: (interval: CadenceInterval) => void;
  readonly onChangeToneSound: (sound: ToneSound) => void;
  readonly onChangeBreakStyle: (style: BreakStyle) => void;
  readonly onChangeSongPreset: (songId: string, presetId: string) => void;
  readonly onNudgePhase: (songId: string, deltaSec: number) => void;
  readonly onShiftBeat: (songId: string) => void;
  readonly onResetPhase: (songId: string) => void;
  readonly onSetBarOneNow: (songId: string) => void;
  readonly onAdjustBpm: (songId: string, nextBpm: number) => void;
  readonly onChangeMusicVolume: (volume: number) => void;
  readonly onChangeToneVolume: (volume: number) => void;
  readonly onChangeBreakVolume: (volume: number) => void;
  readonly onToggleMuteTones: () => void;
}

const PREVIEW_CATEGORY_OPTIONS: readonly SegmentedOption<TempoCategory>[] = [
  { id: '3:1', label: '3:1 Full Swing', activeTone: 'long-game' },
  { id: '2:1', label: '2:1 Short Game', activeTone: 'short-game' },
];

const BREAK_STYLE_OPTIONS: readonly SegmentedOption<BreakStyle>[] = [
  { id: 'off', label: 'Off' },
  { id: 'boom-bap', label: 'Boom Bap' },
  { id: 'clean-pocket', label: 'Clean' },
  { id: 'lofi-brush', label: 'Lo-Fi' },
];

const SYNC_MODE_OPTIONS: readonly SegmentedOption<SyncMode>[] = [
  { id: 'follow-song', label: 'Follow Song BPM' },
  { id: 'lock-preset', label: 'Lock to Preset Speed' },
];

function buildCadenceOptions(
  isSongMode: boolean,
  breakStyle: BreakStyle
): readonly SegmentedOption<CadenceInterval>[] {
  if (isSongMode) {
    return [
      { id: 'continuous', label: 'Continuous' },
      { id: '1-bar', label: '1 Bar' },
      { id: '2-bars', label: '2 Bars' },
      { id: '4-bars', label: '4 Bars' },
    ];
  }
  if (breakStyle !== 'off') {
    return [
      { id: 'continuous', label: '1 Bar' },
      { id: '1-bar', label: '2 Bars' },
      { id: '2-bars', label: '3 Bars' },
      { id: '4-bars', label: '4 Bars' },
    ];
  }
  return [
    { id: 'continuous', label: '0.9s' },
    { id: '1-bar', label: '1.6s' },
    { id: '2-bars', label: '2.4s' },
    { id: '4-bars', label: '4.0s' },
  ];
}

export const TempoDeck: React.FC<TempoDeckProps> = ({
  deckMode,
  onChangeDeckMode,
  activeSong,
  previewCategory,
  previewPresetId,
  onChangePreviewCategory,
  onChangePreviewPreset,
  snapshot,
  isLoadingTrack,
  syncMode,
  cadenceInterval,
  toneSound,
  breakStyle,
  musicVolume,
  toneVolume,
  breakVolume,
  tonesMuted,
  canPrev,
  canNext,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onChangeSyncMode,
  onChangeCadenceInterval,
  onChangeToneSound,
  onChangeBreakStyle,
  onChangeSongPreset,
  onNudgePhase,
  onShiftBeat,
  onResetPhase,
  onSetBarOneNow,
  onAdjustBpm,
  onChangeMusicVolume,
  onChangeToneVolume,
  onChangeBreakVolume,
  onToggleMuteTones,
}) => {
  const isSongMode = deckMode === 'song-sync' && activeSong !== null;
  const effectiveCategory: TempoCategory = isSongMode ? activeSong.category : previewCategory;
  const effectivePresetId = isSongMode ? activeSong.presetId : previewPresetId;
  const activePreset = getPresetById(effectivePresetId);
  const categoryPresets = getPresetsForCategory(effectiveCategory);
  const isThreeToOne = effectiveCategory === '3:1';

  const deckModeOptions: readonly SegmentedOption<DeckMode>[] = [
    { id: 'song-sync', label: 'Song Sync', disabled: !activeSong },
    { id: 'standard-tempo', label: 'Standard Beep' },
  ];
  const effectiveDeckMode: DeckMode = isSongMode ? 'song-sync' : 'standard-tempo';
  const cadenceOptions = buildCadenceOptions(isSongMode, breakStyle);

  const subtitleText = isSongMode
    ? `${formatBpm(activeSong.bpm)} BPM · ${
        activeSong.meterFeel === 'triple' ? '3/4 / Triplet Feel' : '4/4 Duple Feel'
      } · ${activePreset.label} Preset`
    : breakStyle !== 'off'
      ? `${activePreset.label} frames · ${activePreset.referenceBpm} BPM · ${
          isThreeToOne ? '4/4' : '6/8'
        } Break loop`
      : `${activePreset.label} frames · ${activePreset.cycleSec.toFixed(2)}s cycle · Beep tones only`;

  const handleSelectPreset = (presetId: string) => {
    if (isSongMode && activeSong) {
      onChangeSongPreset(activeSong.id, presetId);
    } else {
      onChangePreviewPreset(presetId);
    }
  };

  return (
    <section
      aria-label="Active Tour Tempo Deck"
      className={`instrument-panel ${
        isThreeToOne ? 'instrument-aura-long' : 'instrument-aura-short'
      } p-6 flex flex-col gap-6`}
    >
      <SegmentedControl
        groupLabel="Deck playback mode"
        options={deckModeOptions}
        selectedValue={effectiveDeckMode}
        onSelect={onChangeDeckMode}
      />

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-4">
          <span
            className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
              isThreeToOne ? 'text-long-game-text' : 'text-short-game-text'
            }`}
          >
            {isThreeToOne ? '3:1 Long Game · Full Swing' : '2:1 Short Game · Chip & Putt'}
          </span>
          {isSongMode && (
            <span className="text-xs text-ink-muted font-mono tabular-nums whitespace-nowrap">
              {snapshot.effectivePlaybackRate !== 1
                ? `${snapshot.effectivePlaybackRate.toFixed(2)}x tempo lock`
                : '1.00x native tempo'}
            </span>
          )}
        </div>

        <h2 className="text-xl font-semibold tracking-tight text-ink truncate">
          {isSongMode ? activeSong.title : 'Standard Tour Tempo'}
        </h2>

        <p className="text-xs text-ink-muted font-mono tabular-nums">{subtitleText}</p>
      </div>

      {!isSongMode && (
        <SegmentedControl
          groupLabel="Standard tempo category"
          options={PREVIEW_CATEGORY_OPTIONS}
          selectedValue={previewCategory}
          onSelect={onChangePreviewCategory}
        />
      )}

      <div className="pt-2 border-t border-border">
        <TempoVisualizer
          category={effectiveCategory}
          preset={activePreset}
          snapshot={snapshot}
          bpm={isSongMode ? activeSong.bpm : undefined}
        />
      </div>

      <TransportControls
        isSongMode={isSongMode}
        isPlaying={snapshot.isPlaying}
        isLoadingTrack={isLoadingTrack}
        effectiveCategory={effectiveCategory}
        breakStyle={breakStyle}
        canPrev={canPrev}
        canNext={canNext}
        onTogglePlay={onTogglePlay}
        onPrevTrack={onPrevTrack}
        onNextTrack={onNextTrack}
      />

      {isSongMode && (
        <div className="pt-4 border-t border-border flex flex-col gap-3">
          <WaveformScrubber
            waveform={activeSong.waveform}
            currentTimeSec={snapshot.currentTimeSec}
            durationSec={activeSong.durationSec}
            category={activeSong.category}
            onSeek={onSeek}
          />
          <BeatMonitor
            currentBar={snapshot.currentBar}
            currentBeatInBar={snapshot.currentBeatInBar}
            beatsPerBar={snapshot.beatsPerBar}
            isPlaying={snapshot.isPlaying}
            category={activeSong.category}
            groupLabel="Beat in bar"
            trailingContent={
              <button
                type="button"
                onClick={() => onSetBarOneNow(activeSong.id)}
                disabled={!snapshot.isPlaying}
                title="Tap on Beat 1 of a bar to lock the bar grid here"
                className="min-h-8 px-3.5 py-1 rounded-full border border-border-strong bg-surface-elevated hover:bg-surface-subtle disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-ink transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
              >
                Set Bar 1 Here
              </button>
            }
          />
        </div>
      )}

      {!isSongMode && breakStyle !== 'off' && (
        <div className="pt-4 border-t border-border">
          <BeatMonitor
            currentBar={snapshot.currentBar}
            currentBeatInBar={snapshot.currentBeatInBar}
            beatsPerBar={isThreeToOne ? 4 : 6}
            isPlaying={snapshot.isPlaying}
            category={effectiveCategory}
            groupLabel="Beat in break bar"
            trailingContent={
              <span className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
                {activePreset.referenceBpm} BPM · {isThreeToOne ? '4/4' : '6/8'}
              </span>
            }
          />
        </div>
      )}

      <PresetSelector
        category={effectiveCategory}
        presets={categoryPresets}
        activePreset={activePreset}
        onSelectPreset={handleSelectPreset}
      />

      <div className="pt-5 border-t border-border flex flex-col gap-4">
        {!isSongMode && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Drum Break Backing
              </span>
              <span className="text-xs text-ink-muted">Loops to {activePreset.label}</span>
            </div>
            <SegmentedControl
              groupLabel="Drum break backing style"
              options={BREAK_STYLE_OPTIONS}
              selectedValue={breakStyle}
              onSelect={onChangeBreakStyle}
              columnsClass="grid-cols-4"
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              {isSongMode
                ? 'Swing Cue Cadence'
                : breakStyle !== 'off'
                  ? 'Break Loop Cadence'
                  : 'Reset Gap Between Beeps'}
            </span>
            <span className="text-xs text-ink-muted">
              {isSongMode ? 'Bar interval' : breakStyle !== 'off' ? 'Bars per swing' : 'Pause duration'}
            </span>
          </div>
          <SegmentedControl
            groupLabel="Swing cue cadence"
            options={cadenceOptions}
            selectedValue={cadenceInterval}
            onSelect={onChangeCadenceInterval}
            columnsClass="grid-cols-4"
          />
        </div>

        {isSongMode && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Tempo Sync Behavior
              </span>
              <span className="text-xs text-ink-muted font-mono tabular-nums">
                {syncMode === 'follow-song'
                  ? 'Tones match song BPM'
                  : `Song stretched to ${activePreset.label}`}
              </span>
            </div>
            <SegmentedControl
              groupLabel="Tempo sync behavior"
              options={SYNC_MODE_OPTIONS}
              selectedValue={syncMode}
              onSelect={onChangeSyncMode}
            />
          </div>
        )}
      </div>

      {isSongMode && (
        <CalibrationControls
          activeSong={activeSong}
          onNudgePhase={onNudgePhase}
          onShiftBeat={onShiftBeat}
          onResetPhase={onResetPhase}
          onAdjustBpm={onAdjustBpm}
        />
      )}

      <MixControls
        isSongMode={isSongMode}
        toneSound={toneSound}
        breakStyle={breakStyle}
        musicVolume={musicVolume}
        toneVolume={toneVolume}
        breakVolume={breakVolume}
        tonesMuted={tonesMuted}
        onChangeToneSound={onChangeToneSound}
        onChangeMusicVolume={onChangeMusicVolume}
        onChangeToneVolume={onChangeToneVolume}
        onChangeBreakVolume={onChangeBreakVolume}
        onToggleMuteTones={onToggleMuteTones}
      />
    </section>
  );
};
