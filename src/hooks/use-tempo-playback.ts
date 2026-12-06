import { useCallback, useEffect, useRef, useState } from 'react';
import { TempoSyncEngine } from '../audio/tempo-player';
import { getPresetById } from '../audio/tempo-timing';
import {
  BreakStyle,
  CadenceInterval,
  DeckMode,
  INITIAL_TEMPO_SNAPSHOT,
  LiveTempoSnapshot,
  SongRecord,
  SyncMode,
  TempoCategory,
  ToneSound,
} from '../types/tempo';

interface UseTempoPlaybackOptions {
  readonly activeSong: SongRecord | null;
  readonly activeSongId: string | null;
  readonly queueSongs: readonly SongRecord[];
  readonly songs: readonly SongRecord[];
  readonly setActiveSongId: (songId: string | null) => void;
  readonly getOrDecodeTrackBuffer: (songId: string) => Promise<AudioBuffer | null>;
}

export function useTempoPlaybackEngine() {
  const engineRef = useRef<TempoSyncEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new TempoSyncEngine();
  }
  return engineRef.current;
}

export function useTempoPlayback(
  engine: TempoSyncEngine,
  options: UseTempoPlaybackOptions
) {
  const {
    activeSong,
    activeSongId,
    queueSongs,
    songs,
    setActiveSongId,
    getOrDecodeTrackBuffer,
  } = options;

  const [deckMode, setDeckMode] = useState<DeckMode>('song-sync');
  const [previewCategory, setPreviewCategory] = useState<TempoCategory>('3:1');
  const [previewPresetId, setPreviewPresetId] = useState<string>('21/7');
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);

  const [syncMode, setSyncMode] = useState<SyncMode>('follow-song');
  const [cadenceInterval, setCadenceInterval] = useState<CadenceInterval>('2-bars');
  const [toneSound, setToneSound] = useState<ToneSound>('tour-tempo');
  const [breakStyle, setBreakStyle] = useState<BreakStyle>('boom-bap');
  const [musicVolume, setMusicVolume] = useState(0.82);
  const [toneVolume, setToneVolume] = useState(0.85);
  const [breakVolume, setBreakVolume] = useState(0.72);
  const [tonesMuted, setTonesMuted] = useState(false);
  const [snapshot, setSnapshot] = useState<LiveTempoSnapshot>(INITIAL_TEMPO_SNAPSHOT);

  useEffect(() => {
    const syncSnapshot = () => setSnapshot(engine.getSnapshot());
    const unsubscribe = engine.subscribe(syncSnapshot);
    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [engine]);

  // Only poll animation frames while playback is active to avoid idle 60fps re-renders
  useEffect(() => {
    if (!snapshot.isPlaying) {
      return;
    }
    let frameId = 0;
    const pollFrame = () => {
      setSnapshot(engine.getSnapshot());
      frameId = window.requestAnimationFrame(pollFrame);
    };
    frameId = window.requestAnimationFrame(pollFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, [engine, snapshot.isPlaying]);

  const playSongById = useCallback(
    async (songId: string) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (!targetSong) {
        return;
      }
      setDeckMode('song-sync');
      setActiveSongId(songId);
      setIsLoadingTrack(true);
      try {
        const buffer = await getOrDecodeTrackBuffer(songId);
        if (!buffer) {
          return;
        }
        engine.playTrack(targetSong, buffer, syncMode, cadenceInterval, 0);
      } finally {
        setIsLoadingTrack(false);
      }
    },
    [songs, setActiveSongId, getOrDecodeTrackBuffer, engine, syncMode, cadenceInterval]
  );

  const activeQueueIndex = activeSongId
    ? queueSongs.findIndex((song) => song.id === activeSongId)
    : -1;

  useEffect(() => {
    const playNextOnEnd = () => {
      const nextIndex = activeQueueIndex + 1;
      if (nextIndex >= 0 && nextIndex < queueSongs.length) {
        void playSongById(queueSongs[nextIndex].id);
      }
    };
    engine.setOnTrackEnded(playNextOnEnd);
    return () => engine.setOnTrackEnded(null);
  }, [engine, queueSongs, activeQueueIndex, playSongById]);

  const changeDeckMode = useCallback(
    (nextMode: DeckMode) => {
      if (nextMode === deckMode) {
        return;
      }
      engine.stop();
      setDeckMode(nextMode);
    },
    [deckMode, engine]
  );

  const togglePlay = useCallback(async () => {
    if (snapshot.isPlaying) {
      engine.pause();
      return;
    }
    if (deckMode === 'song-sync' && activeSong) {
      setIsLoadingTrack(true);
      try {
        const buffer = await getOrDecodeTrackBuffer(activeSong.id);
        if (!buffer) {
          return;
        }
        const resumeFromSec =
          snapshot.currentTimeSec > 0 && snapshot.currentTimeSec < activeSong.durationSec - 0.1
            ? snapshot.currentTimeSec
            : 0;
        engine.playTrack(activeSong, buffer, syncMode, cadenceInterval, resumeFromSec);
      } finally {
        setIsLoadingTrack(false);
      }
      return;
    }

    const preset = getPresetById(previewPresetId);
    engine.setBreakStyle(breakStyle);
    engine.setBreakVolume(breakVolume);
    engine.startTonePreview(preset, cadenceInterval);
  }, [
    snapshot.isPlaying,
    snapshot.currentTimeSec,
    deckMode,
    activeSong,
    getOrDecodeTrackBuffer,
    engine,
    syncMode,
    cadenceInterval,
    previewPresetId,
    breakStyle,
    breakVolume,
  ]);

  const selectAndPlaySong = useCallback(
    async (songId: string) => {
      if (deckMode === 'song-sync' && songId === activeSongId && snapshot.isPlaying) {
        engine.pause();
        return;
      }
      if (
        deckMode === 'song-sync' &&
        songId === activeSongId &&
        !snapshot.isPlaying &&
        snapshot.currentTimeSec > 0
      ) {
        await togglePlay();
        return;
      }
      await playSongById(songId);
    },
    [deckMode, activeSongId, snapshot.isPlaying, snapshot.currentTimeSec, engine, togglePlay, playSongById]
  );

  const playPrevTrack = useCallback(() => {
    if (queueSongs.length === 0) {
      return;
    }
    const prevIndex = activeQueueIndex > 0 ? activeQueueIndex - 1 : queueSongs.length - 1;
    void playSongById(queueSongs[prevIndex].id);
  }, [queueSongs, activeQueueIndex, playSongById]);

  const playNextTrack = useCallback(() => {
    if (queueSongs.length === 0) {
      return;
    }
    const nextIndex =
      activeQueueIndex >= 0 && activeQueueIndex < queueSongs.length - 1 ? activeQueueIndex + 1 : 0;
    void playSongById(queueSongs[nextIndex].id);
  }, [queueSongs, activeQueueIndex, playSongById]);

  const changePreviewCategory = useCallback(
    (category: TempoCategory) => {
      const defaultPresetId = category === '3:1' ? '21/7' : '18/9';
      setPreviewCategory(category);
      setPreviewPresetId(defaultPresetId);
      if (snapshot.isPlaying && snapshot.isPreviewMode) {
        engine.startTonePreview(getPresetById(defaultPresetId), cadenceInterval);
      }
    },
    [snapshot.isPlaying, snapshot.isPreviewMode, engine, cadenceInterval]
  );

  const changePreviewPreset = useCallback(
    (presetId: string) => {
      setPreviewPresetId(presetId);
      if (snapshot.isPlaying && snapshot.isPreviewMode) {
        engine.startTonePreview(getPresetById(presetId), cadenceInterval);
      }
    },
    [snapshot.isPlaying, snapshot.isPreviewMode, engine, cadenceInterval]
  );

  const changeSyncMode = useCallback(
    (nextMode: SyncMode) => {
      setSyncMode(nextMode);
      if (activeSong) {
        engine.updateSongSettings(activeSong, nextMode, cadenceInterval);
      }
    },
    [activeSong, engine, cadenceInterval]
  );

  const changeCadenceInterval = useCallback(
    (nextInterval: CadenceInterval) => {
      setCadenceInterval(nextInterval);
      if (deckMode === 'song-sync' && activeSong) {
        engine.updateSongSettings(activeSong, syncMode, nextInterval);
      } else if (snapshot.isPlaying && snapshot.isPreviewMode) {
        engine.startTonePreview(getPresetById(previewPresetId), nextInterval);
      }
    },
    [deckMode, activeSong, engine, syncMode, snapshot.isPlaying, snapshot.isPreviewMode, previewPresetId]
  );

  const changeToneSound = useCallback(
    (nextSound: ToneSound) => {
      setToneSound(nextSound);
      engine.setToneSound(nextSound);
    },
    [engine]
  );

  const changeBreakStyle = useCallback(
    (nextStyle: BreakStyle) => {
      setBreakStyle(nextStyle);
      engine.setBreakStyle(nextStyle);
    },
    [engine]
  );

  const changeMusicVolume = useCallback(
    (volume: number) => {
      setMusicVolume(volume);
      engine.setMusicVolume(volume);
    },
    [engine]
  );

  const changeToneVolume = useCallback(
    (volume: number) => {
      setToneVolume(volume);
      if (tonesMuted && volume > 0) {
        setTonesMuted(false);
        engine.setTonesMuted(false);
      }
      engine.setToneVolume(volume);
    },
    [tonesMuted, engine]
  );

  const changeBreakVolume = useCallback(
    (volume: number) => {
      setBreakVolume(volume);
      engine.setBreakVolume(volume);
    },
    [engine]
  );

  const toggleMuteTones = useCallback(() => {
    const nextMuted = !tonesMuted;
    setTonesMuted(nextMuted);
    engine.setTonesMuted(nextMuted);
  }, [tonesMuted, engine]);

  const seekTo = useCallback((seconds: number) => engine.seek(seconds), [engine]);

  const syncUpdatedSong = useCallback(
    (updatedSong: SongRecord) => engine.updateSongSettings(updatedSong, syncMode, cadenceInterval),
    [engine, syncMode, cadenceInterval]
  );

  return {
    deckMode,
    previewCategory,
    previewPresetId,
    isLoadingTrack,
    syncMode,
    cadenceInterval,
    toneSound,
    breakStyle,
    musicVolume,
    toneVolume,
    breakVolume,
    tonesMuted,
    snapshot,
    playSongById,
    changeDeckMode,
    togglePlay,
    selectAndPlaySong,
    playPrevTrack,
    playNextTrack,
    seekTo,
    changePreviewCategory,
    changePreviewPreset,
    changeSyncMode,
    changeCadenceInterval,
    changeToneSound,
    changeBreakStyle,
    changeMusicVolume,
    changeToneVolume,
    changeBreakVolume,
    toggleMuteTones,
    syncUpdatedSong,
  };
}
