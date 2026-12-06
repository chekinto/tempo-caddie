import React, { useId, useRef, useState } from 'react';
import { Music2, Play, Search } from 'lucide-react';
import { AnalysisTask, CategoryFilter, SongRecord, TempoCategory } from '../../types/tempo';
import { PlaylistFilterTabs } from './playlist-filter-tabs';
import { SongDropzone } from './song-dropzone';
import { SongRow } from './song-row';

export interface PlaylistPanelProps {
  readonly songs: readonly SongRecord[];
  readonly filter: CategoryFilter;
  readonly onChangeFilter: (filter: CategoryFilter) => void;
  readonly activeSongId: string | null;
  readonly isPlaying: boolean;
  readonly analysisTasks: readonly AnalysisTask[];
  readonly onFilesAdded: (files: FileList | readonly File[]) => void;
  readonly onSelectAndPlaySong: (songId: string) => void;
  readonly onToggleSongCategory: (songId: string) => void;
  readonly onDeleteSong: (songId: string) => void;
  readonly onPlayCategoryQueue: (category: TempoCategory) => void;
}

function songMatchesFilter(
  song: SongRecord,
  filter: CategoryFilter,
  normalizedQuery: string
): boolean {
  const matchesCategory = filter === 'all' || song.category === filter;
  if (!matchesCategory) {
    return false;
  }
  if (normalizedQuery.length === 0) {
    return true;
  }
  return (
    song.title.toLowerCase().includes(normalizedQuery) ||
    song.syncReason.toLowerCase().includes(normalizedQuery)
  );
}

export const PlaylistPanel: React.FC<PlaylistPanelProps> = ({
  songs,
  filter,
  onChangeFilter,
  activeSongId,
  isPlaying,
  analysisTasks,
  onFilesAdded,
  onSelectAndPlaySong,
  onToggleSongCategory,
  onDeleteSong,
  onPlayCategoryQueue,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputId = useId();
  const panelId = useId();
  const [searchQuery, setSearchQuery] = useState('');

  const fullSwingCount = songs.filter((song) => song.category === '3:1').length;
  const shortGameCount = songs.filter((song) => song.category === '2:1').length;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSongs = songs.filter((song) => songMatchesFilter(song, filter, normalizedQuery));

  const handleFileInputChange = (changeEvent: React.ChangeEvent<HTMLInputElement>) => {
    if (changeEvent.target.files && changeEvent.target.files.length > 0) {
      onFilesAdded(changeEvent.target.files);
      changeEvent.target.value = '';
    }
  };

  return (
    <section aria-label="Synced Tour Tempo Playlists" className="flex flex-col gap-5">
      <input
        ref={fileInputRef}
        type="file"
        aria-label="Upload audio files to playlist"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        multiple
        tabIndex={-1}
        className="sr-only"
        onChange={handleFileInputChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PlaylistFilterTabs
          filter={filter}
          totalCount={songs.length}
          fullSwingCount={fullSwingCount}
          shortGameCount={shortGameCount}
          panelId={panelId}
          onChangeFilter={onChangeFilter}
        />

        <div className="flex items-center gap-2">
          {filter !== 'all' && filteredSongs.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayCategoryQueue(filter)}
              className={`min-h-10 px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-[0.1em] flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text ${
                filter === '3:1'
                  ? 'bg-long-game text-on-long-game hover:bg-long-game-hover'
                  : 'bg-short-game text-on-short-game hover:bg-short-game-hover'
              }`}
            >
              <Play aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
              <span>Play {filter} Playlist</span>
            </button>
          )}
        </div>
      </div>

      <SongDropzone
        isEmpty={songs.length === 0}
        onFilesDropped={onFilesAdded}
        onClickSelectFiles={() => fileInputRef.current?.click()}
      />

      {analysisTasks.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="instrument-panel overflow-hidden divide-y divide-border"
        >
          {analysisTasks.map((task) => (
            <div
              key={task.id}
              className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
            >
              <span className="font-medium text-ink truncate">{task.fileName}</span>
              {task.status === 'analyzing' ? (
                <span className="text-long-game-text font-mono whitespace-nowrap">
                  Analyzing BPM &amp; meter...
                </span>
              ) : (
                <span role="alert" className="text-danger whitespace-nowrap">
                  {task.errorMessage ?? 'Unsupported audio file'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {songs.length >= 4 && (
        <div className="relative">
          <label htmlFor={searchInputId} className="sr-only">
            Filter synced songs
          </label>
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            id={searchInputId}
            type="search"
            value={searchQuery}
            onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
            placeholder="Filter synced songs by title, BPM, or preset..."
            className="w-full min-h-11 pl-11 pr-4 py-2 rounded-full bg-surface border border-border text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-long-game-glow focus-visible:outline-2 focus-visible:outline-long-game-text"
          />
        </div>
      )}

      <div id={panelId} role="tabpanel" aria-labelledby={`playlist-tab-${filter}`}>
        {songs.length > 0 && (
          <div className="instrument-panel overflow-hidden">
            {filteredSongs.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-ink">
                  No songs matched {filter === 'all' ? 'your filter' : `the ${filter} category`}.
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Add more audio files or switch categories to view your synced tracks.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filteredSongs.map((song, songIndex) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    rowNumber={songIndex + 1}
                    isActive={song.id === activeSongId}
                    isPlaying={isPlaying}
                    onSelectAndPlaySong={onSelectAndPlaySong}
                    onToggleSongCategory={onToggleSongCategory}
                    onDeleteSong={onDeleteSong}
                  />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {songs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <Music2 aria-hidden="true" className="w-3.5 h-3.5" />
            <span>Saved locally in your browser across sessions</span>
          </div>
          <span className="font-mono tabular-nums">
            {fullSwingCount} in 3:1 · {shortGameCount} in 2:1
          </span>
        </div>
      )}
    </section>
  );
};
