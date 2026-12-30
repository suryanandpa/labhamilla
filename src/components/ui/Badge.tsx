import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type BadgeTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'bad' | 'outline' | 'subject' | 'mango';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-ink-2',
  accent: 'bg-accent-soft text-accent-text',
  ok: 'bg-palm text-[#1A1412]',
  warn: 'bg-mango text-[#1A1412]',
  bad: 'bg-alert-fill text-white',
  outline: 'bg-card text-ink-2',
  subject: 'bg-subject text-[color:var(--subject-on)]',
  mango: 'bg-mango text-[#1A1412]',
};

/** Chunky cartoon pill badge: 2px ink rim, display font, pill radius. */
export function Badge({
  tone = 'neutral',
  mono = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border-2 border-rim px-2.5 py-0.5 font-display text-xs font-semibold leading-5',
        mono && 'mono-num',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
