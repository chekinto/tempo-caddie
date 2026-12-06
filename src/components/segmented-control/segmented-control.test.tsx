import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './segmented-control';

describe('SegmentedControl', () => {
  it('renders an accessible button group with pressed state and handles selection', async () => {
    const user = userEvent.setup();
    const handleSelect = vi.fn();

    render(
      <SegmentedControl
        groupLabel="Tempo sync mode"
        selectedValue="follow-song"
        onSelect={handleSelect}
        options={[
          { id: 'follow-song', label: 'Follow Song BPM' },
          { id: 'lock-preset', label: 'Lock to Preset Speed' },
        ]}
      />
    );

    expect(screen.getByRole('group', { name: 'Tempo sync mode' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow Song BPM' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Lock to Preset Speed' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    await user.click(screen.getByRole('button', { name: 'Lock to Preset Speed' }));
    expect(handleSelect).toHaveBeenCalledWith('lock-preset');
  });
});
