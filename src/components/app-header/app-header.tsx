import React from 'react';
import { AppView, CategoryFilter } from '../../types/tempo';

interface AppHeaderProps {
  readonly view: AppView;
  readonly filter: CategoryFilter;
  readonly onSelectPlaylistFilter: (filter: CategoryFilter) => void;
  readonly onOpenGuide: () => void;
  readonly onClickAddSongs: () => void;
}

interface NavItemProps {
  readonly label: string;
  readonly isActive: boolean;
  readonly activeTone?: 'neutral' | 'long-game' | 'short-game';
  readonly onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({
  label,
  isActive,
  activeTone = 'neutral',
  onClick,
}) => {
  const activeClass =
    activeTone === 'long-game'
      ? 'text-long-game-text underline underline-offset-8 decoration-2 decoration-long-game-glow'
      : activeTone === 'short-game'
        ? 'text-short-game-text underline underline-offset-8 decoration-2 decoration-short-game-glow'
        : 'text-ink underline underline-offset-8 decoration-2 decoration-long-game-glow';

  return (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      onClick={onClick}
      className={`whitespace-nowrap shrink-0 transition-colors py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text rounded ${
        isActive ? activeClass : 'text-ink-muted hover:text-ink'
      }`}
    >
      {label}
    </button>
  );
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  view,
  filter,
  onSelectPlaylistFilter,
  onOpenGuide,
  onClickAddSongs,
}) => {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-full focus:bg-long-game focus:text-on-long-game focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onSelectPlaylistFilter('all')}
            className="text-lg font-display font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text rounded"
          >
            Cadence <span className="text-long-game-text">Links</span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <NavItem
              label="All Synced"
              isActive={view === 'playlists' && filter === 'all'}
              onClick={() => onSelectPlaylistFilter('all')}
            />
            <NavItem
              label="3:1 Full Swing"
              isActive={view === 'playlists' && filter === '3:1'}
              activeTone="long-game"
              onClick={() => onSelectPlaylistFilter('3:1')}
            />
            <NavItem
              label="2:1 Short Game"
              isActive={view === 'playlists' && filter === '2:1'}
              activeTone="short-game"
              onClick={() => onSelectPlaylistFilter('2:1')}
            />
            <NavItem label="Tempo Guide" isActive={view === 'guide'} onClick={onOpenGuide} />
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onClickAddSongs}
              className="min-h-10 px-5 py-2 rounded-full bg-long-game hover:bg-long-game-hover text-on-long-game text-xs font-semibold uppercase tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text"
            >
              Add Songs
            </button>
          </div>
        </div>
      </header>
    </>
  );
};
