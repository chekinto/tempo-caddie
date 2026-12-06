import { expect, test } from '@playwright/test';

test.describe('Navigation and Tempo Guide', () => {
  test('navigates between playlist filters and the Tour Tempo 3:1 / 2:1 guide', async ({ page }) => {
    await page.goto('/');

    const primaryNav = page.getByRole('navigation', { name: 'Primary navigation' });
    await expect(primaryNav.getByRole('button', { name: 'All Synced' })).toHaveAttribute(
      'aria-current',
      'page'
    );

    await primaryNav.getByRole('button', { name: '3:1 Full Swing' }).click();
    await expect(primaryNav.getByRole('button', { name: '3:1 Full Swing' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(page.getByRole('tab', { name: /3:1 Full Swing/ })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await primaryNav.getByRole('button', { name: '2:1 Short Game' }).click();
    await expect(page.getByRole('tab', { name: /2:1 Short Game/ })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await primaryNav.getByRole('button', { name: 'Tempo Guide' }).click();
    await expect(
      page.getByRole('heading', { name: 'Tour Tempo 3:1 and 2:1 Sync Guide' })
    ).toBeVisible();

    const tables = page.getByRole('table');
    await expect(tables).toHaveCount(2);
    await expect(page.getByRole('cell', { name: '18 / 6' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '30 / 10' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '14 / 7' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '22 / 11' })).toBeVisible();

    await page.getByRole('button', { name: 'Back to Playlists' }).click();
    await expect(page.getByRole('heading', { name: 'Synced Tempo Playlists' })).toBeVisible();

    await page.getByRole('button', { name: 'Cadence Links' }).click();
    await expect(page.getByRole('tab', { name: /All \(/ })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });
});
