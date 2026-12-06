import React, { useId } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { BreakStyle, ToneSound } from '../../types/tempo';
import { SegmentedControl, SegmentedOption } from '../segmented-control';

interface MixControlsProps {
  readonly isSongMode: boolean;
  readonly toneSound: ToneSound;
  readonly breakStyle: BreakStyle;
  readonly musicVolume: number;
  readonly toneVolume: number;
  readonly breakVolume: number;
  readonly tonesMuted: boolean;
  readonly onChangeToneSound: (sound: ToneSound) => void;
  readonly onChangeMusicVolume: (volume: number) => void;
  readonly onChangeToneVolume: (volume: number) => void;
  readonly onChangeBreakVolume: (volume: number) => void;
  readonly onToggleMuteTones: () => void;
}

const CUE_SOUND_OPTIONS: readonly SegmentedOption<ToneSound>[] = [
  { id: 'tour-tempo', label: 'Tour Tempo' },
  { id: 'single-beep', label: 'Single Beep' },
];

export const MixControls: React.FC<MixControlsProps> = ({
  isSongMode,
  toneSound,
  breakStyle,
  musicVolume,
  toneVolume,
  breakVolume,
  tonesMuted,
  onChangeToneSound,
  onChangeMusicVolume,
  onChangeToneVolume,
  onChangeBreakVolume,
  onToggleMuteTones,
}) => {
  const musicSliderId = useId();
  const breakSliderId = useId();
  const toneSliderId = useId();

  const displayedToneVolume = tonesMuted ? 0 : toneVolume;
  const displayedTonePercent = Math.round(displayedToneVolume * 100);

  return (
    <div className="pt-5 border-t border-border flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium text-ink-muted shrink-0">Cue Sound</span>
        <div className="flex-1 max-w-58">
          <SegmentedControl
            groupLabel="Cue sound"
            options={CUE_SOUND_OPTIONS}
            selectedValue={toneSound}
            onSelect={onChangeToneSound}
            compact
          />
        </div>
      </div>

      {isSongMode ? (
        <VolumeSliderRow
          id={musicSliderId}
          label="Song Volume"
          value={musicVolume}
          onChange={onChangeMusicVolume}
        />
      ) : (
        breakStyle !== 'off' && (
          <VolumeSliderRow
            id={breakSliderId}
            label="Break Vol"
            value={breakVolume}
            onChange={onChangeBreakVolume}
          />
        )
      )}

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-28 shrink-0">
          <button
            type="button"
            onClick={onToggleMuteTones}
            aria-pressed={tonesMuted}
            aria-label={tonesMuted ? 'Unmute tempo tones' : 'Mute tempo tones'}
            className="w-8 h-8 flex items-center justify-center rounded-full border border-border bg-surface-elevated text-ink-muted hover:text-ink hover:border-border-strong transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
          >
            {tonesMuted ? (
              <VolumeX aria-hidden="true" className="w-3.5 h-3.5" />
            ) : (
              <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
            )}
          </button>
          <label htmlFor={toneSliderId} className="text-xs font-medium text-ink-muted">
            {isSongMode ? 'Cues' : 'Beep Vol'}
          </label>
        </div>
        <input
          id={toneSliderId}
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={displayedToneVolume}
          aria-valuetext={`${displayedTonePercent}%`}
          onChange={(changeEvent) => onChangeToneVolume(parseFloat(changeEvent.target.value))}
          className="tempo-slider flex-1"
        />
        <span className="text-xs font-mono tabular-nums text-ink w-9 text-right">
          {displayedTonePercent}%
        </span>
      </div>
    </div>
  );
};

interface VolumeSliderRowProps {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly onChange: (volume: number) => void;
}

const VolumeSliderRow: React.FC<VolumeSliderRowProps> = ({ id, label, value, onChange }) => {
  const percent = Math.round(value * 100);
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="text-xs font-medium text-ink-muted w-28 shrink-0">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={value}
        aria-valuetext={`${percent}%`}
        onChange={(changeEvent) => onChange(parseFloat(changeEvent.target.value))}
        className="tempo-slider flex-1"
      />
      <span className="text-xs font-mono tabular-nums text-ink w-9 text-right">{percent}%</span>
    </div>
  );
};
