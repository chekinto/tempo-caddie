import React from 'react';
import { ArrowLeftRight, Pause, Play, Trash2 } from 'lucide-react';
import { getPresetById } from '../../audio/tempo-timing';
import { SongRecord } from '../../types/tempo';
import { formatDuration } from '../../utils';

interface SongRowProps {
  readonly song: SongRecord;
  readonly rowNumber: number;
  readonly isActive: boolean;
  readonly isPlaying: boolean;
  readonly onSelectAndPlaySong: (songId: string) => void;
  readonly onToggleSongCategory: (songId: string) => void;
  readonly onDeleteSong: (songId: string) => void;
}

export const SongRow: React.FC<SongRowProps> = ({
  song,
  rowNumber,
  isActive,
  isPlaying,
  onSelectAndPlaySong,
  onToggleSongCategory,
  onDeleteSong,
}) => {
  const isThreeToOne = song.category === '3:1';
  const preset = getPresetById(song.presetId);
  const isOverridden = song.category !== song.autoCategory;
  const isCurrentlyPlaying = isActive && isPlaying;

  const badgeClass = isActive
    ? isThreeToOne
      ? 'bg-long-game border-long-game-glow text-on-long-game'
      : 'bg-short-game border-short-game-glow text-on-short-game'
    : 'bg-surface-elevated border-border text-ink-muted group-hover:text-ink group-hover:border-border-strong';

  const playActionLabel = isCurrentlyPlaying ? `Pause ${song.title}` : `Play ${song.title}`;
  const moveLabel = isThreeToOne ? '2:1 Short Game' : '3:1 Full Swing';

  return (
    <li
      className={`group px-5 py-3.5 flex items-center justify-between gap-3 transition-colors ${
        isActive ? 'bg-surface-elevated/90' : 'hover:bg-surface-elevated/50'
      }`}
    >
      <button
        type="button"
        aria-label={playActionLabel}
        aria-pressed={isCurrentlyPlaying}
        onClick={() => onSelectAndPlaySong(song.id)}
        className="flex-1 min-w-0 flex items-center gap-3.5 text-left min-h-11 rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
      >
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border transition-colors ${badgeClass}`}
        >
          {isCurrentlyPlaying ? (
            <Pause aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
          ) : isActive ? (
            <Play aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
          ) : (
            <span className="text-xs font-mono tabular-nums">{rowNumber}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-ink truncate">{song.title}</span>
          </div>
          <div className="mt-0.5 text-xs text-ink-muted font-mono tabular-nums truncate">
            {Math.round(song.bpm)} BPM · {song.meterFeel === 'triple' ? '3/4 Triplet' : '4/4 Duple'}{' '}
            · {preset.label} · {formatDuration(song.durationSec)}
            {isOverridden ? ' · Manual category' : ''}
          </div>
        </div>
      </button>

      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`hidden sm:inline-block text-xs font-semibold mr-1 whitespace-nowrap ${
            isThreeToOne ? 'text-long-game-text' : 'text-short-game-text'
          }`}
        >
          {isThreeToOne ? '3:1 Full Swing' : '2:1 Short Game'}
        </span>

        <button
          type="button"
          onClick={() => onToggleSongCategory(song.id)}
          title={`Move to ${moveLabel}`}
          aria-label={`Move ${song.title} to ${moveLabel}`}
          className="min-h-9 px-3 py-1.5 rounded-full border border-border-strong bg-surface-elevated hover:bg-surface-subtle text-xs font-medium text-ink-muted hover:text-ink flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
        >
          <ArrowLeftRight aria-hidden="true" className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{isThreeToOne ? 'Move to 2:1' : 'Move to 3:1'}</span>
          <span className="md:hidden font-mono">{song.category}</span>
        </button>

        <button
          type="button"
          onClick={() => onDeleteSong(song.id)}
          aria-label={`Remove ${song.title}`}
          className="w-9 h-9 flex items-center justify-center rounded-full text-ink-subtle hover:text-danger hover:bg-danger-surface transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
        >
          <Trash2 aria-hidden="true" className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
};
