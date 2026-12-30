import type { ButtonHTMLAttributes, MouseEvent } from 'react';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'soft' | 'danger' | 'mango';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-[color:var(--accent-on)] hover:bg-accent-hover',
  secondary: 'bg-card text-ink hover:bg-elevated',
  outline: 'bg-canvas text-ink hover:bg-elevated',
  ghost: 'border-transparent bg-transparent text-ink-2 shadow-none hover:bg-subtle hover:text-ink',
  soft: 'bg-accent-soft text-accent-text hover:bg-[color:var(--accent-soft)]',
  danger: 'bg-alert-fill text-white hover:brightness-110',
  mango: 'bg-mango text-[#1A1412] hover:bg-mango-deep',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3.5 py-2 text-[13px]',
  md: 'min-h-11 px-4 py-2 text-sm',
  lg: 'min-h-13 px-6 py-3 text-base sm:text-lg',
  icon: 'h-11 w-11 p-0',
};

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex select-none items-center justify-center gap-2 text-center font-display font-semibold leading-none whitespace-nowrap',
    variant !== 'ghost' && 'comic-btn',
    variant === 'ghost' && 'rounded-btn',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Set false for silent contexts (e.g. media controls) to skip the tactile-clack SFX. */
  sfx?: boolean;
}

/** Chunky tactile cartoon button: thick ink rim, hard offset shadow, 4px press-down. */
export function Button({
  variant = 'primary',
  size = 'md',
  sfx = true,
  className,
  type = 'button',
  onClick,
  ...rest
}: ButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (sfx) playSfx('tactile-clack');
    onClick?.(event);
  };
  return (
    <button
      type={type}
      onClick={handleClick}
      className={buttonClasses({ variant, size, className })}
      {...rest}
    />
  );
}
