import React, { useState } from 'react';
import { Plus, Upload } from 'lucide-react';

interface SongDropzoneProps {
  readonly isEmpty: boolean;
  readonly onFilesDropped: (files: FileList) => void;
  readonly onClickSelectFiles: () => void;
}

export const SongDropzone: React.FC<SongDropzoneProps> = ({
  isEmpty,
  onFilesDropped,
  onClickSelectFiles,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (dragEvent: React.DragEvent<HTMLDivElement>) => {
    dragEvent.preventDefault();
    setIsDragOver(true);
  };

  const handleDrop = (dragEvent: React.DragEvent<HTMLDivElement>) => {
    dragEvent.preventDefault();
    setIsDragOver(false);
    if (dragEvent.dataTransfer.files && dragEvent.dataTransfer.files.length > 0) {
      onFilesDropped(dragEvent.dataTransfer.files);
    }
  };

  if (isEmpty) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`instrument-panel instrument-aura-long relative overflow-hidden p-10 sm:p-12 text-center transition-colors ${
          isDragOver ? 'border-long-game-glow' : ''
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 320 320"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 opacity-20"
        >
          <circle
            cx="160"
            cy="160"
            r="90"
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="1"
          />
          <circle
            cx="160"
            cy="160"
            r="130"
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="1"
          />
        </svg>

        <div className="relative flex flex-col items-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-full bg-surface-elevated border border-border-strong flex items-center justify-center text-long-game-text mb-5">
            <Upload aria-hidden="true" className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-display font-semibold text-ink tracking-tight">
            Drop songs to sync with 3:1 or 2:1 tempo
          </h3>
          <p className="mt-2 text-sm text-ink-muted leading-relaxed">
            Add MP3, WAV, M4A, AAC, or OGG files from your library. Each track is analyzed locally
            for BPM, meter feel, and downbeat phase, then automatically routed to{' '}
            <span className="font-medium text-long-game-text">3:1 Full Swing</span> or{' '}
            <span className="font-medium text-short-game-text">2:1 Short Game</span>.
          </p>
          <button
            type="button"
            onClick={onClickSelectFiles}
            className="mt-6 min-h-11 px-6 py-2.5 rounded-full bg-long-game hover:bg-long-game-hover text-on-long-game text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text"
          >
            <Plus aria-hidden="true" className="w-4 h-4" />
            <span>Select Audio Files</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`rounded-2xl border border-dashed px-5 py-4 transition-colors ${
        isDragOver
          ? 'border-long-game-glow bg-long-game/10'
          : 'border-border-strong bg-surface hover:border-border-hover'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-surface-elevated border border-border flex items-center justify-center text-ink-muted shrink-0">
            <Upload aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-ink">Drop audio files here to auto-sync</div>
            <div className="text-xs text-ink-muted">
              Songs are automatically sorted into 3:1 Long Game or 2:1 Short Game
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClickSelectFiles}
          className="min-h-10 px-4 py-2 rounded-full border border-border-strong bg-surface-elevated hover:bg-surface-subtle text-xs font-semibold text-ink flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
        >
          <Plus aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Add More Songs</span>
        </button>
      </div>
    </div>
  );
};
