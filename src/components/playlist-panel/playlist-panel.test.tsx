import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SongRecord } from '../../types/tempo';
import { PlaylistPanel, PlaylistPanelProps } from './playlist-panel';

function createSong(id: string, title: string, category: '3:1' | '2:1'): SongRecord {
  return {
    id,
    title,
    fileName: `${id}.wav`,
    fileSize: 1024,
    mimeType: 'audio/wav',
    addedAt: 1000,
    bpm: category === '3:1' ? 120 : 80,
    meterFeel: category === '3:1' ? 'duple' : 'triple',
    meterConfidence: 0.9,
    downbeatOffsetSec: 0,
    durationSec: 150,
    waveform: [0.5],
    autoCategory: category,
    category,
    presetId: category === '3:1' ? '21/7' : '18/9',
    phaseNudgeSec: 0,
    syncReason: category === '3:1' ? '120 BPM · 4/4' : '80 BPM · 3/4',
  };
}

function createProps(overrides: Partial<PlaylistPanelProps> = {}): PlaylistPanelProps {
  return {
    songs: [],
    filter: 'all',
    onChangeFilter: vi.fn(),
    activeSongId: null,
    isPlaying: false,
    analysisTasks: [],
    onFilesAdded: vi.fn(),
    onSelectAndPlaySong: vi.fn(),
    onToggleSongCategory: vi.fn(),
    onDeleteSong: vi.fn(),
    onPlayCategoryQueue: vi.fn(),
    ...overrides,
  };
}

describe('PlaylistPanel', () => {
  it('renders empty state dropzone and analysis status messages', () => {
    render(
      <PlaylistPanel
        {...createProps({
          analysisTasks: [
            { id: 'task-1', fileName: 'driver.wav', status: 'analyzing' },
            {
              id: 'task-2',
              fileName: 'corrupt.wav',
              status: 'error',
              errorMessage: 'Could not decode audio',
            },
          ],
        })}
      />
    );

    expect(screen.getByRole('button', { name: 'Select Audio Files' })).toBeInTheDocument();
    expect(screen.getByText('driver.wav')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not decode audio');
  });

  it('supports keyboard tab navigation, search filtering, track playback, category toggle, and deletion', async () => {
    const user = userEvent.setup();
    const songs = [
      createSong('s1', 'Fairway Drive', '3:1'),
      createSong('s2', 'Wedge Rhythm', '2:1'),
      createSong('s3', 'Iron Tempo', '3:1'),
      createSong('s4', 'Green Pendulum', '2:1'),
    ];
    const props = createProps({ songs, activeSongId: 's1', isPlaying: true });
    render(<PlaylistPanel {...props} />);

    const allTab = screen.getByRole('tab', { name: 'All (4)' });
    allTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(props.onChangeFilter).toHaveBeenCalledWith('3:1');

    const searchInput = screen.getByLabelText('Filter synced songs');
    await user.type(searchInput, 'Wedge');
    expect(screen.getByText('Wedge Rhythm')).toBeInTheDocument();
    expect(screen.queryByText('Fairway Drive')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play Wedge Rhythm' }));
    expect(props.onSelectAndPlaySong).toHaveBeenCalledWith('s2');

    await user.click(screen.getByRole('button', { name: 'Move Wedge Rhythm to 3:1 Full Swing' }));
    expect(props.onToggleSongCategory).toHaveBeenCalledWith('s2');

    await user.click(screen.getByRole('button', { name: 'Remove Wedge Rhythm' }));
    expect(props.onDeleteSong).toHaveBeenCalledWith('s2');
  });

  it('shows Play Category Playlist button when a category filter is active', async () => {
    const user = userEvent.setup();
    const props = createProps({
      songs: [createSong('s1', 'Fairway Drive', '3:1')],
      filter: '3:1',
    });
    render(<PlaylistPanel {...props} />);

    await user.click(screen.getByRole('button', { name: 'Play 3:1 Playlist' }));
    expect(props.onPlayCategoryQueue).toHaveBeenCalledWith('3:1');
  });
});
