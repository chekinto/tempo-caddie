import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeAudioBuffer, recomputeBeatsForBpm } from '../audio/analyzer';
import {
  deleteSongById,
  loadAllSongs,
  loadSongAudioData,
  saveSongWithAudio,
  updateSongRecord,
} from '../storage/song-db';
import { AnalysisTask, SongRecord } from '../types/tempo';
import {
  MAX_UPLOAD_BATCH_FILES,
  clamp,
  createUniqueId,
  roundToDecimals,
  validateAudioFile,
} from '../utils';
import {
  alignSongBarOneRecord,
  applyAnalysisUpgrade,
  buildSongRecord,
  nudgeSongPhaseRecord,
  shiftSongOneBeatRecord,
  toggleSongCategoryRecord,
} from './song-mutations';

interface UseTempoLibraryOptions {
  readonly decodeAudio: (data: ArrayBuffer) => Promise<AudioBuffer>;
  readonly getCurrentSongPosition: () => number;
  readonly onActiveSongUpdated: (updatedSong: SongRecord) => void;
  readonly onActiveSongDeleted: () => void;
  readonly onFilesAccepted?: () => void;
}

function needsV3Upgrade(song: SongRecord): boolean {
  return (song.analysisVersion ?? 1) < 3 || !song.beatTimesSec || song.beatTimesSec.length < 4;
}

export function useTempoLibrary(options: UseTempoLibraryOptions) {
  const {
    decodeAudio,
    getCurrentSongPosition,
    onActiveSongUpdated,
    onActiveSongDeleted,
    onFilesAccepted,
  } = options;

  const bufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const errorClearTimerRef = useRef<number | null>(null);

  const [songs, setSongs] = useState<readonly SongRecord[]>([]);
  const [isDbLoaded, setIsDbLoaded] = useState(false);
  const [activeSongId, setActiveSongId] = useState<string | null>(null);
  const [analysisTasks, setAnalysisTasks] = useState<readonly AnalysisTask[]>([]);

  useEffect(() => {
    let isMounted = true;

    const upgradeLegacySongs = async (loadedSongs: readonly SongRecord[]) => {
      const songsToUpgrade = loadedSongs.filter(needsV3Upgrade);
      for (const oldSong of songsToUpgrade) {
        if (!isMounted) break;
        try {
          const rawAudio = await loadSongAudioData(oldSong.id);
          if (!rawAudio) continue;
          const decoded = await decodeAudio(rawAudio);
          bufferCacheRef.current.set(oldSong.id, decoded);
          const upgraded = applyAnalysisUpgrade(oldSong, analyzeAudioBuffer(decoded));
          await updateSongRecord(upgraded);
          if (isMounted) {
            setSongs((previousSongs) =>
              previousSongs.map((song) => (song.id === upgraded.id ? upgraded : song))
            );
          }
        } catch {
          // Skip legacy track if decode fails
        }
      }
    };

    const loadInitialLibrary = async () => {
      try {
        const loadedSongs = await loadAllSongs();
        if (!isMounted) return;
        setSongs(loadedSongs);
        if (loadedSongs.length > 0) {
          setActiveSongId(loadedSongs[0].id);
        }
        setIsDbLoaded(true);
        await upgradeLegacySongs(loadedSongs);
      } catch {
        if (isMounted) {
          setIsDbLoaded(true);
        }
      }
    };

    void loadInitialLibrary();

    return () => {
      isMounted = false;
      if (errorClearTimerRef.current !== null) {
        window.clearTimeout(errorClearTimerRef.current);
      }
    };
  }, [decodeAudio]);

  const activeSong = useMemo(
    () => songs.find((song) => song.id === activeSongId) ?? null,
    [songs, activeSongId]
  );

  const getOrDecodeTrackBuffer = useCallback(
    async (songId: string): Promise<AudioBuffer | null> => {
      const cached = bufferCacheRef.current.get(songId);
      if (cached) {
        return cached;
      }
      const rawAudio = await loadSongAudioData(songId);
      if (!rawAudio) {
        return null;
      }
      const decoded = await decodeAudio(rawAudio);
      bufferCacheRef.current.set(songId, decoded);
      return decoded;
    },
    [decodeAudio]
  );

  const persistSongUpdate = useCallback(
    (updatedSong: SongRecord) => {
      setSongs((previousSongs) =>
        previousSongs.map((song) => (song.id === updatedSong.id ? updatedSong : song))
      );
      void updateSongRecord(updatedSong);
      if (updatedSong.id === activeSongId) {
        onActiveSongUpdated(updatedSong);
      }
    },
    [activeSongId, onActiveSongUpdated]
  );

  const scheduleErrorTaskCleanup = useCallback(() => {
    if (errorClearTimerRef.current !== null) {
      window.clearTimeout(errorClearTimerRef.current);
    }
    errorClearTimerRef.current = window.setTimeout(() => {
      setAnalysisTasks((previousTasks) =>
        previousTasks.filter((task) => task.status === 'analyzing')
      );
      errorClearTimerRef.current = null;
    }, 4000);
  }, []);

  const addFiles = useCallback(
    async (fileList: FileList | readonly File[]) => {
      const incomingFiles = Array.from(fileList).slice(0, MAX_UPLOAD_BATCH_FILES);
      if (incomingFiles.length === 0) {
        return;
      }
      onFilesAccepted?.();

      const pendingEntries = incomingFiles.map((file) => ({
        taskId: createUniqueId(),
        file,
        validation: validateAudioFile(file),
      }));

      const initialTasks: readonly AnalysisTask[] = pendingEntries.map((entry) =>
        entry.validation.isValid
          ? { id: entry.taskId, fileName: entry.file.name, status: 'analyzing' }
          : {
              id: entry.taskId,
              fileName: entry.file.name,
              status: 'error',
              errorMessage: entry.validation.errorMessage,
            }
      );
      setAnalysisTasks((previousTasks) => [...previousTasks, ...initialTasks]);

      let firstAddedSong: SongRecord | null = null;
      for (const entry of pendingEntries) {
        if (!entry.validation.isValid) continue;
        try {
          const arrayBuffer = await entry.file.arrayBuffer();
          const audioBuffer = await decodeAudio(arrayBuffer);
          const analysis = analyzeAudioBuffer(audioBuffer);
          const record = buildSongRecord({
            id: createUniqueId(),
            file: entry.file,
            analysis,
            addedAt: Date.now(),
          });
          bufferCacheRef.current.set(record.id, audioBuffer);
          await saveSongWithAudio(record, arrayBuffer);
          if (!firstAddedSong) {
            firstAddedSong = record;
          }
          setSongs((previousSongs) => [record, ...previousSongs]);
          setAnalysisTasks((previousTasks) =>
            previousTasks.filter((task) => task.id !== entry.taskId)
          );
        } catch {
          setAnalysisTasks((previousTasks) =>
            previousTasks.map((task) =>
              task.id === entry.taskId
                ? { ...task, status: 'error', errorMessage: 'Could not decode audio' }
                : task
            )
          );
        }
      }

      if (firstAddedSong && !activeSongId) {
        setActiveSongId(firstAddedSong.id);
      }
      scheduleErrorTaskCleanup();
    },
    [activeSongId, decodeAudio, onFilesAccepted, scheduleErrorTaskCleanup]
  );

  const changeSongPreset = useCallback(
    (songId: string, presetId: string) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (targetSong) {
        persistSongUpdate({ ...targetSong, presetId });
      }
    },
    [songs, persistSongUpdate]
  );

  const toggleSongCategory = useCallback(
    (songId: string) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (targetSong) {
        persistSongUpdate(toggleSongCategoryRecord(targetSong));
      }
    },
    [songs, persistSongUpdate]
  );

  const nudgeSongPhase = useCallback(
    (songId: string, deltaSec: number) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (targetSong) {
        persistSongUpdate(nudgeSongPhaseRecord(targetSong, deltaSec));
      }
    },
    [songs, persistSongUpdate]
  );

  const resetSongPhase = useCallback(
    (songId: string) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (targetSong) {
        persistSongUpdate({ ...targetSong, phaseNudgeSec: 0 });
      }
    },
    [songs, persistSongUpdate]
  );

  const setSongBarOneNow = useCallback(
    (songId: string) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (targetSong) {
        persistSongUpdate(alignSongBarOneRecord(targetSong, getCurrentSongPosition()));
      }
    },
    [songs, getCurrentSongPosition, persistSongUpdate]
  );

  const shiftSongOneBeat = useCallback(
    (songId: string) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (targetSong) {
        persistSongUpdate(shiftSongOneBeatRecord(targetSong));
      }
    },
    [songs, persistSongUpdate]
  );

  const adjustSongBpm = useCallback(
    async (songId: string, rawNewBpm: number) => {
      const targetSong = songs.find((song) => song.id === songId);
      if (!targetSong) {
        return;
      }
      const nextBpm = roundToDecimals(clamp(rawNewBpm, 45, 200), 1);
      const buffer = await getOrDecodeTrackBuffer(songId);
      if (!buffer) {
        persistSongUpdate({ ...targetSong, bpm: nextBpm, phaseNudgeSec: 0 });
        return;
      }
      const recomputed = recomputeBeatsForBpm(buffer, nextBpm, targetSong.meterFeel);
      persistSongUpdate({
        ...targetSong,
        bpm: nextBpm,
        downbeatOffsetSec: recomputed.downbeatOffsetSec,
        beatTimesSec: recomputed.beatTimesSec,
        phaseNudgeSec: 0,
      });
    },
    [songs, getOrDecodeTrackBuffer, persistSongUpdate]
  );

  const deleteSong = useCallback(
    (songId: string) => {
      if (songId === activeSongId) {
        onActiveSongDeleted();
        const remainingSongs = songs.filter((song) => song.id !== songId);
        setActiveSongId(remainingSongs.length > 0 ? remainingSongs[0].id : null);
      }
      bufferCacheRef.current.delete(songId);
      setSongs((previousSongs) => previousSongs.filter((song) => song.id !== songId));
      void deleteSongById(songId);
    },
    [activeSongId, onActiveSongDeleted, songs]
  );

  return {
    songs,
    isDbLoaded,
    activeSongId,
    activeSong,
    analysisTasks,
    setActiveSongId,
    getOrDecodeTrackBuffer,
    addFiles,
    changeSongPreset,
    toggleSongCategory,
    nudgeSongPhase,
    resetSongPhase,
    setSongBarOneNow,
    shiftSongOneBeat,
    adjustSongBpm,
    deleteSong,
  };
}
