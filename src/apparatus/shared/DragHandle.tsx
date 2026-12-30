import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';
import { APPARATUS_TOKENS as T } from './tokens';

export interface DragHandleProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> {
  /** Accessible name, e.g. "Drag the vernier jaw along the main scale". */
  label: string;
  /** Direction the handle moves. Drives the cursor and grip orientation. */
  orientation?: 'horizontal' | 'vertical';
}

/**
 * Oversized tactile light-orange grab handle for draggable instrument parts.
 * 44px minimum touch target, #1A1412 ink rim, hard comic offset shadow and physical press-down.
 * Wire pointer drag (setPointerCapture) + Arrow keys on the parent apparatus; this component
 * only renders the chunky affordance and forwards pointer/keyboard events.
 */
export function DragHandle({
  label,
  orientation = 'horizontal',
  className,
  disabled,
  ...rest
}: DragHandleProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      data-orientation={orientation}
      className={cn(
        'inline-flex h-11 min-h-11 w-11 min-w-11 shrink-0 touch-none select-none items-center justify-center rounded-btn border-[2.5px] border-[#1A1412] bg-[#FFA559] text-[#1A1412] shadow-[0_4px_0_#1A1412] transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-px hover:bg-[#FFB877] active:translate-y-[4px] active:bg-[#F3722C] active:shadow-[0_1px_0_#1A1412] disabled:cursor-not-allowed disabled:opacity-50',
        orientation === 'horizontal' ? 'cursor-ew-resize' : 'cursor-ns-resize',
        className,
      )}
      {...rest}
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        aria-hidden="true"
        focusable="false"
        className={orientation === 'vertical' ? 'rotate-90' : undefined}
      >
        <g fill={T.ink} stroke={T.ink} strokeWidth="2.4" strokeLinecap="round">
          <line x1="5" y1="8" x2="8.5" y2="8" />
          <line x1="5" y1="12" x2="8.5" y2="12" />
          <line x1="5" y1="16" x2="8.5" y2="16" />
          <line x1="15.5" y1="8" x2="19" y2="8" />
          <line x1="15.5" y1="12" x2="19" y2="12" />
          <line x1="15.5" y1="16" x2="19" y2="16" />
        </g>
        <path
          d="M12 5.5 L9.4 8.4 L14.6 8.4 Z M12 18.5 L9.4 15.6 L14.6 15.6 Z"
          fill={T.ink}
          stroke={T.ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
