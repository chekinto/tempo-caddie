import React from 'react';

export interface SegmentedOption<Value extends string> {
  readonly id: Value;
  readonly label: string;
  readonly disabled?: boolean;
  readonly activeTone?: 'neutral' | 'long-game' | 'short-game';
}

interface SegmentedControlProps<Value extends string> {
  readonly groupLabel: string;
  readonly options: readonly SegmentedOption<Value>[];
  readonly selectedValue: Value;
  readonly onSelect: (value: Value) => void;
  readonly columnsClass?: string;
  readonly compact?: boolean;
}

function getActiveTextTone(tone: SegmentedOption<string>['activeTone']): string {
  if (tone === 'long-game') return 'text-long-game-text';
  if (tone === 'short-game') return 'text-short-game-text';
  return 'text-ink';
}

export function SegmentedControl<Value extends string>({
  groupLabel,
  options,
  selectedValue,
  onSelect,
  columnsClass = 'grid-cols-2',
  compact = false,
}: SegmentedControlProps<Value>): React.ReactElement {
  const heightClass = compact
    ? 'min-h-8 px-2.5 py-1 rounded-full'
    : 'min-h-9 px-3 py-1.5 rounded-full';
  const containerPadding = compact ? 'p-0.5 rounded-full' : 'p-1 rounded-full';

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className={`grid ${columnsClass} gap-1 ${containerPadding} bg-surface-elevated border border-border`}
    >
      {options.map((option) => (
        <SegmentedButton
          key={option.id}
          option={option}
          isSelected={option.id === selectedValue}
          heightClass={heightClass}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

interface SegmentedButtonProps<Value extends string> {
  readonly option: SegmentedOption<Value>;
  readonly isSelected: boolean;
  readonly heightClass: string;
  readonly onSelect: (value: Value) => void;
}

function SegmentedButton<Value extends string>({
  option,
  isSelected,
  heightClass,
  onSelect,
}: SegmentedButtonProps<Value>): React.ReactElement {
  const stateClass = isSelected
    ? `bg-pill-active ${getActiveTextTone(option.activeTone)} shadow-sm`
    : 'text-ink-muted hover:text-ink';

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      disabled={option.disabled}
      onClick={() => onSelect(option.id)}
      className={`${heightClass} text-xs font-medium tracking-wide transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-long-game-text ${stateClass}`}
    >
      {option.label}
    </button>
  );
}
