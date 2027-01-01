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
    default: 'text-muted-foreground bg-muted/50 border-border/60',
    danger: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    warning: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    success: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  };

  return (
    <div
      className={cn(
        'rounded-xl border border-border/90 bg-card/95 p-4 shadow-xs transition-all hover:border-border text-card-foreground',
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
              'h-7 w-7 rounded-lg border flex items-center justify-center shrink-0',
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
