import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-ring select-none tracking-normal',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground shadow-2xs',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-destructive-foreground shadow-2xs',
        outline: 'text-foreground border-border bg-card/50',
        success: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-500 dark:text-emerald-400',
        warning: 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400',
        danger: 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400',
        info: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
        neutral: 'border-border bg-muted/70 text-muted-foreground',
        active: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export type BadgeVariant =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'active'
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline';

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full shrink-0',
            variant === 'active' || variant === 'success'
              ? 'bg-emerald-400 animate-pulse'
              : variant === 'warning'
                ? 'bg-amber-400'
                : variant === 'danger' || variant === 'destructive'
                  ? 'bg-rose-400'
                  : variant === 'info'
                    ? 'bg-cyan-400'
                    : 'bg-muted-foreground'
          )}
        />
      )}
      {children}
    </div>
  );
}
