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
    default: 'text-muted-foreground',
    danger: 'text-rose-400',
    warning: 'text-amber-400',
    success: 'text-emerald-400',
  };

  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-4 shadow-xs transition-colors hover:border-border/80 text-card-foreground',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          {title}
        </span>
        {icon && (
          <div
            className={cn(
              'h-7 w-7 rounded-md border border-border/60 bg-muted/40 flex items-center justify-center shrink-0',
              variantIndicator[variant]
            )}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight font-mono text-foreground">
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
