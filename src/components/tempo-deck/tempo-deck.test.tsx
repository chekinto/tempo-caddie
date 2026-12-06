import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { INITIAL_TEMPO_SNAPSHOT, SongRecord } from '../../types/tempo';
import { TempoDeck, TempoDeckProps } from './tempo-deck';

const SAMPLE_SONG: SongRecord = {
  id: 'song-1',
  title: 'Back Nine Groove',
  fileName: 'back-nine.wav',
  fileSize: 2048,
  mimeType: 'audio/wav',
  addedAt: 1000,
  bpm: 120,
  meterFeel: 'duple',
  meterConfidence: 0.9,
  downbeatOffsetSec: 0,
  durationSec: 180,
  waveform: [0.4, 0.8, 0.5],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '21/7',
  phaseNudgeSec: 0,
  syncReason: '120 BPM',
};

function createDeckProps(overrides: Partial<TempoDeckProps> = {}): TempoDeckProps {
  return {
    deckMode: 'standard-tempo',
    onChangeDeckMode: vi.fn(),
    activeSong: null,
    previewCategory: '3:1',
    previewPresetId: '21/7',
    onChangePreviewCategory: vi.fn(),
    onChangePreviewPreset: vi.fn(),
    snapshot: INITIAL_TEMPO_SNAPSHOT,
    isLoadingTrack: false,
    syncMode: 'follow-song',
    cadenceInterval: '2-bars',
    toneSound: 'tour-tempo',
    breakStyle: 'boom-bap',
    musicVolume: 0.8,
    toneVolume: 0.85,
    breakVolume: 0.72,
    tonesMuted: false,
    canPrev: false,
    canNext: false,
    onTogglePlay: vi.fn(),
    onPrevTrack: vi.fn(),
    onNextTrack: vi.fn(),
    onSeek: vi.fn(),
    onChangeSyncMode: vi.fn(),
    onChangeCadenceInterval: vi.fn(),
    onChangeToneSound: vi.fn(),
    onChangeBreakStyle: vi.fn(),
    onChangeSongPreset: vi.fn(),
    onNudgePhase: vi.fn(),
    onShiftBeat: vi.fn(),
    onResetPhase: vi.fn(),
    onSetBarOneNow: vi.fn(),
    onAdjustBpm: vi.fn(),
    onChangeMusicVolume: vi.fn(),
    onChangeToneVolume: vi.fn(),
    onChangeBreakVolume: vi.fn(),
    onToggleMuteTones: vi.fn(),
    ...overrides,
  };
}

describe('TempoDeck', () => {
  it('controls Standard Beep mode categories, presets, drum breaks, and playback', async () => {
    const user = userEvent.setup();
    const props = createDeckProps();
    render(<TempoDeck {...props} />);

    expect(screen.getByRole('heading', { name: 'Standard Tour Tempo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Song Sync' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '2:1 Short Game' }));
    expect(props.onChangePreviewCategory).toHaveBeenCalledWith('2:1');

    await user.click(screen.getByRole('button', { name: '24 / 8' }));
    expect(props.onChangePreviewPreset).toHaveBeenCalledWith('24/8');

    await user.click(screen.getByRole('button', { name: 'Lo-Fi' }));
    expect(props.onChangeBreakStyle).toHaveBeenCalledWith('lofi-brush');

    await user.click(screen.getByRole('button', { name: 'Start 3:1 + Break' }));
    expect(props.onTogglePlay).toHaveBeenCalledTimes(1);
  });

  it('renders Song Sync controls, scrubber, calibration, and sync mode when a track is active', async () => {
    const user = userEvent.setup();
    const props = createDeckProps({
      deckMode: 'song-sync',
      activeSong: SAMPLE_SONG,
      canPrev: true,
      canNext: true,
      snapshot: { ...INITIAL_TEMPO_SNAPSHOT, isPlaying: true, currentTimeSec: 12 },
    });

    render(<TempoDeck {...props} />);

    expect(screen.getByRole('heading', { name: 'Back Nine Groove' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Seek song playback position' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lock to Preset Speed' }));
    expect(props.onChangeSyncMode).toHaveBeenCalledWith('lock-preset');

    await user.click(screen.getByRole('button', { name: 'Set Bar 1 Here' }));
    expect(props.onSetBarOneNow).toHaveBeenCalledWith('song-1');

    await user.click(screen.getByRole('button', { name: 'Next synced song' }));
    expect(props.onNextTrack).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Pause Sync' }));
    expect(props.onTogglePlay).toHaveBeenCalledTimes(1);
  });
});
