import React from 'react';
import { TempoCategory, TempoPreset } from '../../types/tempo';

interface PresetSelectorProps {
  readonly category: TempoCategory;
  readonly presets: readonly TempoPreset[];
  readonly activePreset: TempoPreset;
  readonly onSelectPreset: (presetId: string) => void;
}

export const PresetSelector: React.FC<PresetSelectorProps> = ({
  category,
  presets,
  activePreset,
  onSelectPreset,
}) => {
  const isThreeToOne = category === '3:1';
  const activeButtonClass = isThreeToOne
    ? 'bg-long-game text-on-long-game border-long-game-glow'
    : 'bg-short-game text-on-short-game border-short-game-glow';

  return (
    <div className="pt-5 border-t border-border flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
          Tour Tempo Speed ({category})
        </span>
        <span className="text-xs text-ink-muted truncate">{activePreset.feelNote}</span>
      </div>

      <div
        role="group"
        aria-label={`Tour Tempo ${category} speed presets`}
        className="grid grid-cols-5 gap-1.5"
      >
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={preset.id === activePreset.id}
            onClick={() => onSelectPreset(preset.id)}
            className={`min-h-10 px-1.5 py-2 rounded-xl border text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text ${
              preset.id === activePreset.id
                ? activeButtonClass
                : 'bg-surface-elevated text-ink border-border hover:bg-surface-subtle hover:border-border-hover'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};
