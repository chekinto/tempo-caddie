import React, { useRef } from 'react';
import { CategoryFilter } from '../../types/tempo';

interface PlaylistFilterTabsProps {
  readonly filter: CategoryFilter;
  readonly totalCount: number;
  readonly fullSwingCount: number;
  readonly shortGameCount: number;
  readonly panelId: string;
  readonly onChangeFilter: (filter: CategoryFilter) => void;
}

interface FilterTabSpec {
  readonly id: CategoryFilter;
  readonly label: string;
  readonly activeToneClass: string;
}

const TAB_ORDER: readonly CategoryFilter[] = ['all', '3:1', '2:1'];

export const PlaylistFilterTabs: React.FC<PlaylistFilterTabsProps> = ({
  filter,
  totalCount,
  fullSwingCount,
  shortGameCount,
  panelId,
  onChangeFilter,
}) => {
  const tabRefs = useRef<Record<CategoryFilter, HTMLButtonElement | null>>({
    all: null,
    '3:1': null,
    '2:1': null,
  });

  const tabs: readonly FilterTabSpec[] = [
    { id: 'all', label: `All (${totalCount})`, activeToneClass: 'text-ink' },
    {
      id: '3:1',
      label: `3:1 Full Swing (${fullSwingCount})`,
      activeToneClass: 'text-long-game-text',
    },
    {
      id: '2:1',
      label: `2:1 Short Game (${shortGameCount})`,
      activeToneClass: 'text-short-game-text',
    },
  ];

  const focusTab = (targetFilter: CategoryFilter) => {
    onChangeFilter(targetFilter);
    tabRefs.current[targetFilter]?.focus();
  };

  const handleKeyDown = (
    keyEvent: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    if (keyEvent.key === 'ArrowRight') {
      keyEvent.preventDefault();
      focusTab(TAB_ORDER[(currentIndex + 1) % TAB_ORDER.length]);
    } else if (keyEvent.key === 'ArrowLeft') {
      keyEvent.preventDefault();
      focusTab(TAB_ORDER[(currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    } else if (keyEvent.key === 'Home') {
      keyEvent.preventDefault();
      focusTab(TAB_ORDER[0]);
    } else if (keyEvent.key === 'End') {
      keyEvent.preventDefault();
      focusTab(TAB_ORDER[TAB_ORDER.length - 1]);
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Filter playlist by Tour Tempo category"
      className="flex items-center gap-1 p-1 bg-surface-elevated border border-border rounded-full"
    >
      {tabs.map((tab, tabIndex) => {
        const isSelected = filter === tab.id;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              tabRefs.current[tab.id] = element;
            }}
            type="button"
            role="tab"
            id={`playlist-tab-${tab.id}`}
            aria-selected={isSelected}
            aria-controls={panelId}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChangeFilter(tab.id)}
            onKeyDown={(keyEvent) => handleKeyDown(keyEvent, tabIndex)}
            className={`min-h-9 px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text ${
              isSelected
                ? `bg-pill-active ${tab.activeToneClass} shadow-sm`
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};
