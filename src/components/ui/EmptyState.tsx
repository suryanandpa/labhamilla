import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

/** Friendly chunky empty state: dashed ink frame, mango icon chip, plain-English guidance. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  text?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-card border-[2.5px] border-dashed border-rim bg-elevated px-5 py-10 text-center',
        className,
      )}
    >
      {Icon ? (
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border-[2.5px] border-rim bg-mango text-[#1A1412]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      {text ? <p className="max-w-md text-sm leading-relaxed text-ink-2">{text}</p> : null}
      {action ? (
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">{action}</div>
      ) : null}
    </div>
  );
}
