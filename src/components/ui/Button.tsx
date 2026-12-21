import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary-600 font-semibold text-on-primary hover:brightness-110',
  secondary: 'border border-line-strong bg-transparent text-ink hover:bg-raised',
  ghost: 'text-ink-muted hover:bg-raised hover:text-ink',
  danger: 'border border-fail-bar/50 bg-fail-bg text-fail hover:border-fail-bar',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md';
  busy?: boolean;
}

export const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-60';
export const BUTTON_SIZES = { sm: 'min-h-8 px-3 text-[13px]', md: 'min-h-10 px-4' } as const;
export const BUTTON_VARIANTS = VARIANTS;

export function Button({ variant = 'secondary', size = 'md', busy = false, className, disabled, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(BUTTON_BASE, BUTTON_SIZES[size], VARIANTS[variant], className)}
    >
      {children}
    </button>
  );
}
