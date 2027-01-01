import { useRef, type KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
}

export interface TabsProps<T extends string> {
  tabs: readonly TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  idBase: string;
  className?: string;
}

export function tabId(idBase: string, id: string): string {
  return idBase + '-tab-' + id;
}

export function tabPanelId(idBase: string, id: string): string {
  return idBase + '-panel-' + id;
}

/** Chunky tactile tab bar with roving arrow / Home / End keyboard navigation. */
export function Tabs<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  idBase,
  className,
}: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const select = (nextId: T) => {
    if (nextId !== activeId) playSfx('whoosh-snap');
    onChange(nextId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') nextIndex = index === 0 ? last : index - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = last;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    if (!nextTab) return;
    select(nextTab.id);
    refs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'scrollbar-thin flex w-full max-w-full gap-2 overflow-x-auto overscroll-x-contain px-0.5 pb-2 pt-0.5',
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === activeId;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={tabId(idBase, tab.id)}
            aria-selected={selected}
            aria-controls={tabPanelId(idBase, tab.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => select(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-btn border-[2.5px] border-rim px-3.5 py-2 font-display text-sm font-semibold leading-none transition-[transform,box-shadow,background-color,color] duration-100',
              selected
                ? 'bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                : 'bg-card text-ink-2 shadow-[0_3px_0_var(--shadow-ink)] hover:-translate-y-px hover:bg-elevated hover:text-ink active:translate-y-[3px] active:shadow-[0_1px_0_var(--shadow-ink)]',
            )}
          >
            {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
