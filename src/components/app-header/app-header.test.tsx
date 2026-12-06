import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppHeader } from './app-header';

describe('AppHeader', () => {
  it('renders semantic navigation with aria-current and handles view/filter clicks', async () => {
    const user = userEvent.setup();
    const onSelectPlaylistFilter = vi.fn();
    const onOpenGuide = vi.fn();
    const onClickAddSongs = vi.fn();

    render(
      <AppHeader
        view="playlists"
        filter="3:1"
        onSelectPlaylistFilter={onSelectPlaylistFilter}
        onOpenGuide={onOpenGuide}
        onClickAddSongs={onClickAddSongs}
      />
    );

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content'
    );
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3:1 Full Swing' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('button', { name: 'Tempo Guide' })).not.toHaveAttribute('aria-current');

    await user.click(screen.getByRole('button', { name: '2:1 Short Game' }));
    expect(onSelectPlaylistFilter).toHaveBeenCalledWith('2:1');

    await user.click(screen.getByRole('button', { name: 'Tempo Guide' }));
    expect(onOpenGuide).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Add Songs' }));
    expect(onClickAddSongs).toHaveBeenCalledTimes(1);
  });
});
