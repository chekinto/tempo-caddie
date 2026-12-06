import { expect, test } from '@playwright/test';
import { createBeatWavUpload, createCorruptAudioUpload } from './fixtures/audio-generator';

test.describe('Song Upload, Auto-Sync Routing, Search & Playlist Management', () => {
  test('uploads 3:1 and 2:1 audio files, handles corrupt audio, filters, searches, toggles category, and deletes', async ({
    page,
  }) => {
    await page.goto('/');

    const fullSwingWav = createBeatWavUpload({
      name: '01 - Fairway_Drive.wav',
      bpm: 120,
      durationSec: 6,
      beatsPerBar: 4,
    });
    const shortGameWav = createBeatWavUpload({
      name: '02 - Wedge_Pendulum.wav',
      bpm: 76,
      durationSec: 8,
      beatsPerBar: 3,
    });

    const playlistInput = page.getByLabel('Upload audio files to playlist');
    await playlistInput.setInputFiles([fullSwingWav, shortGameWav]);

    await expect(page.getByText('2 tracks synced')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Play Fairway Drive' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play Wedge Pendulum' })).toBeVisible();

    // Corrupt audio shows accessible alert
    await playlistInput.setInputFiles([createCorruptAudioUpload('broken-file.wav')]);
    await expect(page.getByRole('alert')).toHaveText('Could not decode audio');

    // Filter tabs via keyboard
    const allTab = page.getByRole('tab', { name: 'All (2)' });
    await allTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /3:1 Full Swing/ })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(page.getByRole('button', { name: 'Play 3:1 Playlist' })).toBeVisible();

    // Return to All and add two more songs to trigger search bar (>= 4 songs)
    await allTab.click();
    const extraTrackOne = createBeatWavUpload({
      name: '03 - Driver_Tempo.wav',
      bpm: 112,
      durationSec: 5,
      beatsPerBar: 4,
    });
    const extraTrackTwo = createBeatWavUpload({
      name: '04 - Putting_Stroke.wav',
      bpm: 80,
      durationSec: 6,
      beatsPerBar: 3,
    });
    await playlistInput.setInputFiles([extraTrackOne, extraTrackTwo]);
    await expect(page.getByText('4 tracks synced')).toBeVisible({ timeout: 15_000 });

    const searchBox = page.getByLabel('Filter synced songs');
    await expect(searchBox).toBeVisible();
    await searchBox.fill('Putting');
    await expect(page.getByRole('button', { name: 'Play Putting Stroke' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play Fairway Drive' })).toHaveCount(0);
    await searchBox.fill('');

    // Move Fairway Drive between categories and verify Manual category indicator
    await page.getByRole('button', { name: /Move Fairway Drive to/ }).click();
    await expect(page.getByText(/Manual category/)).toBeVisible();

    // Delete a track
    await page.getByRole('button', { name: 'Remove Putting Stroke' }).click();
    await expect(page.getByText('3 tracks synced')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play Putting Stroke' })).toHaveCount(0);
  });
});
