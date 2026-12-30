import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  className?: string;
}

/** Accessible role="switch" toggle: chunky ink-rimmed track, 44px touch target, pop SFX. */
export function Switch({
  checked,
  onChange,
  disabled = false,
  id,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  className,
}: SwitchProps) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      onClick={() => {
        playSfx('pop-bubble');
        onChange(!checked);
      }}
      className={cn(
        'inline-flex h-11 w-16 shrink-0 items-center justify-center disabled:cursor-not-allowed disabled:opacity-45',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative flex h-7 w-[52px] items-center rounded-full border-[2.5px] border-rim transition-colors duration-150',
          checked ? 'bg-palm' : 'bg-subtle',
        )}
      >
        <span
          className={cn(
            'absolute left-[2px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 border-rim bg-white transition-transform duration-150',
            checked ? 'translate-x-[24px]' : 'translate-x-0',
          )}
        />
      </span>
    </button>
  );
}
