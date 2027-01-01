import React from 'react';
import { cn } from '../../lib/utils';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: string;
  variant?: 'default' | 'danger' | 'warning' | 'success';
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  variant = 'default',
  className,
}) => {
  const variantIndicator = {
    default: 'text-primary bg-primary/10 border-primary/20',
    danger: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    warning: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    success: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  };

  const accentGlow = {
    default: '',
    danger: 'border-rose-500/25',
    warning: 'border-amber-500/25',
    success: 'border-emerald-500/25',
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-border/80 bg-card/85 backdrop-blur-md p-4 shadow-[0_6px_24px_rgb(0,0,0,0.06)] dark:shadow-[0_6px_24px_rgb(0,0,0,0.22)] transition-all hover:-translate-y-0.5 hover:border-primary/35 text-card-foreground',
        accentGlow[variant],
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {title}
        </span>
        {icon && (
          <div
            className={cn(
              'h-8 w-8 rounded-xl border flex items-center justify-center shrink-0',
              variantIndicator[variant]
            )}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight font-mono tabular-nums text-foreground">
          {value}
        </span>
        {trend && <span className="text-xs text-muted-foreground font-mono">{trend}</span>}
      </div>

      {subtitle && (
        <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{subtitle}</p>
      )}
    </div>
  );
};
