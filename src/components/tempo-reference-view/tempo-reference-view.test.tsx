import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TempoReferenceView } from './tempo-reference-view';

describe('TempoReferenceView', () => {
  it('renders both semantic preset reference tables with all 10 Tour Tempo speeds', async () => {
    const user = userEvent.setup();
    const onBackToPlayer = vi.fn();

    render(<TempoReferenceView onBackToPlayer={onBackToPlayer} />);

    expect(
      screen.getByRole('heading', { name: 'Tour Tempo 3:1 and 2:1 Sync Guide' })
    ).toBeInTheDocument();

    const tables = screen.getAllByRole('table');
    expect(tables).toHaveLength(2);

    const fullSwingRows = within(tables[0]).getAllByRole('row');
    expect(fullSwingRows).toHaveLength(6); // header + 5 presets
    expect(within(tables[0]).getByText('21 / 7')).toBeInTheDocument();

    const shortGameRows = within(tables[1]).getAllByRole('row');
    expect(shortGameRows).toHaveLength(6);
    expect(within(tables[1]).getByText('18 / 9')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to Playlists' }));
    expect(onBackToPlayer).toHaveBeenCalledTimes(1);
  });
});
