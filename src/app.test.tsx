import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteSongById,
  loadAllSongs,
  resetDatabaseConnection,
} from './storage/song-db';
import { createMockAudioContext } from './test/audio-mocks';
import App from './app';

describe('App integration', () => {
  let originalAudioContext: typeof window.AudioContext;

  beforeEach(() => {
    const mockContext = createMockAudioContext(0);
    originalAudioContext = window.AudioContext;
    window.AudioContext = vi.fn(function MockAudioContextConstructor() {
      return mockContext;
    }) as unknown as typeof AudioContext;
  });

  afterEach(async () => {
    window.AudioContext = originalAudioContext;
    const existing = await loadAllSongs();
    for (const song of existing) {
      await deleteSongById(song.id);
    }
    await resetDatabaseConnection();
  });

  it('navigates between playlists and the Tempo Guide and toggles Standard Beep playback', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => expect(screen.getByText('0 tracks synced')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Start 3:1 + Break' }));
    expect(screen.getByRole('button', { name: 'Stop Beeps' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Stop Beeps' }));
    expect(screen.getByRole('button', { name: 'Start 3:1 + Break' })).toBeInTheDocument();

    const guideButtons = screen.getAllByRole('button', { name: 'Tempo Guide' });
    await user.click(guideButtons[0]);
    expect(
      screen.getByRole('heading', { name: 'Tour Tempo 3:1 and 2:1 Sync Guide' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to Playlists' }));
    expect(screen.getByRole('heading', { name: 'Synced Tempo Playlists' })).toBeInTheDocument();
  });
});
