import React from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { BreakStyle, TempoCategory } from '../../types/tempo';

interface TransportControlsProps {
  readonly isSongMode: boolean;
  readonly isPlaying: boolean;
  readonly isLoadingTrack: boolean;
  readonly effectiveCategory: TempoCategory;
  readonly breakStyle: BreakStyle;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly onTogglePlay: () => void;
  readonly onPrevTrack: () => void;
  readonly onNextTrack: () => void;
}

function getPlayButtonLabel(options: {
  readonly isPlaying: boolean;
  readonly isLoadingTrack: boolean;
  readonly isSongMode: boolean;
  readonly effectiveCategory: TempoCategory;
  readonly breakStyle: BreakStyle;
}): string {
  if (options.isPlaying) {
    return options.isSongMode ? 'Pause Sync' : 'Stop Beeps';
  }
  if (options.isLoadingTrack) {
    return 'Loading Audio...';
  }
  if (options.isSongMode) {
    return 'Play Synced Track';
  }
  return options.breakStyle !== 'off'
    ? `Start ${options.effectiveCategory} + Break`
    : `Start ${options.effectiveCategory} Beeps`;
}

export const TransportControls: React.FC<TransportControlsProps> = ({
  isSongMode,
  isPlaying,
  isLoadingTrack,
  effectiveCategory,
  breakStyle,
  canPrev,
  canNext,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
}) => {
  const primaryButtonClass = isPlaying
    ? 'bg-pill-active hover:bg-surface-hover text-ink border border-border-strong'
    : effectiveCategory === '3:1'
      ? 'bg-long-game hover:bg-long-game-hover text-on-long-game border border-long-game-glow/40'
      : 'bg-short-game hover:bg-short-game-hover text-on-short-game border border-short-game-glow/40';

  const playLabel = getPlayButtonLabel({
    isPlaying,
    isLoadingTrack,
    isSongMode,
    effectiveCategory,
    breakStyle,
  });

  return (
    <div className="flex items-center justify-center gap-4">
      {isSongMode && (
        <button
          type="button"
          onClick={onPrevTrack}
          disabled={!canPrev}
          aria-label="Previous synced song"
          className="w-11 h-11 flex items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-ink hover:bg-surface-hover hover:border-border-hover disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
        >
          <SkipBack aria-hidden="true" className="w-4 h-4" />
        </button>
      )}

      <button
        type="button"
        onClick={onTogglePlay}
        disabled={isLoadingTrack}
        className={`min-h-12 px-8 py-2.5 rounded-full text-xs font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text ${primaryButtonClass}`}
      >
        {isPlaying ? (
          <Pause aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
        )}
        <span>{playLabel}</span>
      </button>

      {isSongMode && (
        <button
          type="button"
          onClick={onNextTrack}
          disabled={!canNext}
          aria-label="Next synced song"
          className="w-11 h-11 flex items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-ink hover:bg-surface-hover hover:border-border-hover disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
        >
          <SkipForward aria-hidden="true" className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
