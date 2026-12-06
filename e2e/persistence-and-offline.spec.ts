import { expect, test } from '@playwright/test';
import { createBeatWavUpload } from './fixtures/audio-generator';

test.describe('IndexedDB Persistence and Offline Mode', () => {
  test('persists uploaded tracks and manual edits across reloads and announces offline status', async ({
    context,
    page,
  }) => {
    await page.goto('/');

    const wavFile = createBeatWavUpload({
      name: '01 - Clubhouse_Session.wav',
      bpm: 120,
      durationSec: 6,
      beatsPerBar: 4,
    });

    await page.getByLabel('Upload audio files to playlist').setInputFiles([wavFile]);
    await expect(page.getByText('1 track synced')).toBeVisible({ timeout: 15_000 });

    const deck = page.getByRole('region', { name: 'Active Tour Tempo Deck' });
    await deck.getByRole('button', { name: 'Nudge phase later by 25 ms' }).click();
    await expect(deck.getByText(/BPM · \+25 ms/)).toBeVisible();

    // Reload and verify IndexedDB persistence
    await page.reload();
    await expect(page.getByText('1 track synced')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Play Clubhouse Session' })).toBeVisible();
    await expect(deck.getByText(/BPM · \+25 ms/)).toBeVisible();

    // Simulate offline connectivity
    await context.setOffline(true);
    await expect(page.getByRole('status')).toHaveText('Offline Mode · Local playlists active');

    // Local playback continues working while offline
    await deck.getByRole('button', { name: 'Play Synced Track' }).click();
    await expect(deck.getByRole('button', { name: 'Pause Sync' })).toBeVisible();
    await deck.getByRole('button', { name: 'Pause Sync' }).click();

    await context.setOffline(false);
    await expect(page.getByText('Offline Mode · Local playlists active')).toHaveCount(0);
  });
});
