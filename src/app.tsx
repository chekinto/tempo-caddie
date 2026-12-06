import React, { useCallback, useMemo, useRef, useState } from 'react';
import { AppHeader } from './components/app-header';
import { OfflineIndicator } from './components/offline-indicator';
import { PlaylistPanel } from './components/playlist-panel';
import { PwaInstallButton } from './components/pwa-install-button';
import { TempoDeck } from './components/tempo-deck';
import { TempoReferenceView } from './components/tempo-reference-view';
import { useTempoLibrary } from './hooks/use-tempo-library';
import { useTempoPlayback, useTempoPlaybackEngine } from './hooks/use-tempo-playback';
import { AppView, CategoryFilter, SongRecord, TempoCategory } from './types/tempo';

export default function App() {
  const engine = useTempoPlaybackEngine();
  const headerFileInputRef = useRef<HTMLInputElement | null>(null);
  const syncUpdatedSongRef = useRef<(updatedSong: SongRecord) => void>(() => undefined);

  const [view, setView] = useState<AppView>('playlists');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [globalDragActive, setGlobalDragActive] = useState(false);

  const decodeAudio = useCallback((data: ArrayBuffer) => engine.decodeAudio(data), [engine]);
  const getCurrentSongPosition = useCallback(() => engine.getCurrentSongPosition(), [engine]);
  const handleActiveSongUpdated = useCallback(
    (updatedSong: SongRecord) => syncUpdatedSongRef.current(updatedSong),
    []
  );
  const handleActiveSongDeleted = useCallback(() => engine.stop(), [engine]);
  const handleFilesAccepted = useCallback(() => setView('playlists'), []);

  const library = useTempoLibrary({
    decodeAudio,
    getCurrentSongPosition,
    onActiveSongUpdated: handleActiveSongUpdated,
    onActiveSongDeleted: handleActiveSongDeleted,
    onFilesAccepted: handleFilesAccepted,
  });

  const queueSongs = useMemo(
    () =>
      filter === 'all'
        ? library.songs
        : library.songs.filter((song) => song.category === filter),
    [library.songs, filter]
  );

  const playback = useTempoPlayback(engine, {
    activeSong: library.activeSong,
    activeSongId: library.activeSongId,
    queueSongs,
    songs: library.songs,
    setActiveSongId: library.setActiveSongId,
    getOrDecodeTrackBuffer: library.getOrDecodeTrackBuffer,
  });
  syncUpdatedSongRef.current = playback.syncUpdatedSong;

  const handleSelectPlaylistFilter = useCallback((nextFilter: CategoryFilter) => {
    setView('playlists');
    setFilter(nextFilter);
  }, []);

  const handlePlayCategoryQueue = useCallback(
    (category: TempoCategory) => {
      const categorySongs = library.songs.filter((song) => song.category === category);
      if (categorySongs.length === 0) {
        return;
      }
      setFilter(category);
      void playback.playSongById(categorySongs[0].id);
    },
    [library.songs, playback]
  );

  const handleGlobalDragOver = (dragEvent: React.DragEvent<HTMLDivElement>) => {
    if (dragEvent.dataTransfer.types.includes('Files')) {
      dragEvent.preventDefault();
      setGlobalDragActive(true);
    }
  };

  const handleGlobalDragLeave = (dragEvent: React.DragEvent<HTMLDivElement>) => {
    if (dragEvent.currentTarget === dragEvent.target) {
      setGlobalDragActive(false);
    }
  };

  const handleGlobalDrop = (dragEvent: React.DragEvent<HTMLDivElement>) => {
    dragEvent.preventDefault();
    setGlobalDragActive(false);
    if (dragEvent.dataTransfer.files && dragEvent.dataTransfer.files.length > 0) {
      void library.addFiles(dragEvent.dataTransfer.files);
    }
  };

  const handleHeaderFileChange = (changeEvent: React.ChangeEvent<HTMLInputElement>) => {
    if (changeEvent.target.files && changeEvent.target.files.length > 0) {
      void library.addFiles(changeEvent.target.files);
      changeEvent.target.value = '';
    }
  };

  const trackCountLabel = library.isDbLoaded
    ? `${library.songs.length} ${library.songs.length === 1 ? 'track' : 'tracks'} synced`
    : 'Loading library...';

  return (
    <div
      className="min-h-screen bg-canvas text-ink flex flex-col"
      onDragOver={handleGlobalDragOver}
      onDragLeave={handleGlobalDragLeave}
      onDrop={handleGlobalDrop}
    >
      <input
        ref={headerFileInputRef}
        type="file"
        aria-label="Add audio songs from header"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        multiple
        tabIndex={-1}
        className="sr-only"
        onChange={handleHeaderFileChange}
      />

      <AppHeader
        view={view}
        filter={filter}
        onSelectPlaylistFilter={handleSelectPlaylistFilter}
        onOpenGuide={() => setView('guide')}
        onClickAddSongs={() => headerFileInputRef.current?.click()}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
      >
        {view === 'guide' ? (
          <TempoReferenceView onBackToPlayer={() => setView('playlists')} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <TempoDeck
                deckMode={playback.deckMode}
                onChangeDeckMode={playback.changeDeckMode}
                activeSong={library.activeSong}
                previewCategory={playback.previewCategory}
                previewPresetId={playback.previewPresetId}
                onChangePreviewCategory={playback.changePreviewCategory}
                onChangePreviewPreset={playback.changePreviewPreset}
                snapshot={playback.snapshot}
                isLoadingTrack={playback.isLoadingTrack}
                syncMode={playback.syncMode}
                cadenceInterval={playback.cadenceInterval}
                toneSound={playback.toneSound}
                breakStyle={playback.breakStyle}
                musicVolume={playback.musicVolume}
                toneVolume={playback.toneVolume}
                breakVolume={playback.breakVolume}
                tonesMuted={playback.tonesMuted}
                canPrev={queueSongs.length > 1}
                canNext={queueSongs.length > 1}
                onTogglePlay={() => void playback.togglePlay()}
                onPrevTrack={playback.playPrevTrack}
                onNextTrack={playback.playNextTrack}
                onSeek={playback.seekTo}
                onChangeSyncMode={playback.changeSyncMode}
                onChangeCadenceInterval={playback.changeCadenceInterval}
                onChangeToneSound={playback.changeToneSound}
                onChangeBreakStyle={playback.changeBreakStyle}
                onChangeSongPreset={library.changeSongPreset}
                onNudgePhase={library.nudgeSongPhase}
                onShiftBeat={library.shiftSongOneBeat}
                onResetPhase={library.resetSongPhase}
                onSetBarOneNow={library.setSongBarOneNow}
                onAdjustBpm={(songId, bpm) => void library.adjustSongBpm(songId, bpm)}
                onChangeMusicVolume={playback.changeMusicVolume}
                onChangeToneVolume={playback.changeToneVolume}
                onChangeBreakVolume={playback.changeBreakVolume}
                onToggleMuteTones={playback.toggleMuteTones}
              />
            </div>

            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-ink">
                  Synced Tempo Playlists
                </h1>
                <div className="flex items-center gap-3">
                  <PwaInstallButton />
                  <button
                    type="button"
                    onClick={() => setView('guide')}
                    className="md:hidden text-xs font-medium text-long-game-text underline underline-offset-4 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-long-game-text rounded"
                  >
                    Tempo Guide
                  </button>
                  <span className="text-xs text-ink-muted font-mono tabular-nums">
                    {trackCountLabel}
                  </span>
                </div>
              </div>

              <PlaylistPanel
                songs={library.songs}
                filter={filter}
                onChangeFilter={setFilter}
                activeSongId={library.activeSongId}
                isPlaying={playback.snapshot.isPlaying}
                analysisTasks={library.analysisTasks}
                onFilesAdded={(files) => void library.addFiles(files)}
                onSelectAndPlaySong={(songId) => void playback.selectAndPlaySong(songId)}
                onToggleSongCategory={library.toggleSongCategory}
                onDeleteSong={library.deleteSong}
                onPlayCategoryQueue={handlePlayCategoryQueue}
              />
            </div>
          </div>
        )}
      </main>

      {globalDragActive && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-canvas/75 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="instrument-panel instrument-aura-long border-2 border-dashed border-long-game-glow px-8 py-6 text-center max-w-sm">
            <p className="text-base font-semibold text-ink">Drop audio files to sync</p>
            <p className="mt-1 text-xs text-ink-muted">
              Tracks will automatically sort into 3:1 Full Swing or 2:1 Short Game
            </p>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
