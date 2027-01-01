import { useRef, type KeyboardEvent } from 'react';
import { BookOpen, GraduationCap, MonitorPlay, type LucideIcon } from 'lucide-react';
import { MODE_LABELS, WORKSPACE_COPY } from '@/content/copy';
import type { ExamMode } from '@/types';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

interface ModeOption {
  id: ExamMode;
  icon: LucideIcon;
}

const MODES: readonly ModeOption[] = [
  { id: 'learn', icon: BookOpen },
  { id: 'auto-demo', icon: MonitorPlay },
  { id: 'exam', icon: GraduationCap },
];

/** Accessible radio group for the three practice modes: chunky segmented cartoon control. */
export function ModeSelector({
  mode,
  onChange,
}: {
  mode: ExamMode;
  onChange: (next: ExamMode) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const pick = (next: ExamMode) => {
    if (next === mode) return;
    playSfx('whoosh-snap');
    onChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = MODES.length - 1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = index === last ? 0 : index + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = index === 0 ? last : index - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = last;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const next = MODES[nextIndex];
    if (!next) return;
    pick(next.id);
    refs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={WORKSPACE_COPY.modeLabel}
      className="inline-flex max-w-full flex-wrap gap-1.5 rounded-card border-[2.5px] border-rim bg-subtle p-1.5 shadow-[0_4px_0_var(--shadow-ink)]"
    >
      {MODES.map((option, index) => {
        const selected = option.id === mode;
        const Icon = option.icon;
        return (
          <button
            key={option.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => pick(option.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            title={MODE_LABELS[option.id].hint}
            className={cn(
              'inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-btn border-[2.5px] px-3 py-2 font-display text-[13px] font-semibold leading-none transition-[transform,box-shadow,background-color,border-color,color] duration-100 sm:px-4 sm:text-sm',
              selected
                ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                : 'border-transparent text-ink-2 hover:border-rim hover:bg-card hover:text-ink active:translate-y-[2px]',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{MODE_LABELS[option.id].label}</span>
          </button>
        );
      })}
    </div>
  );
}
