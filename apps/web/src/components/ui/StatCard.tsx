import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: string;
  variant?: 'default' | 'danger' | 'warning' | 'success';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  variant = 'default',
}) => {
  const borderVariants = {
    default: 'border-surface-border hover:border-slate-600',
    danger: 'border-rose-900/40 bg-rose-950/10 hover:border-rose-700/60',
    warning: 'border-amber-900/40 bg-amber-950/10 hover:border-amber-700/60',
    success: 'border-emerald-900/40 bg-emerald-950/10 hover:border-emerald-700/60',
  };

  const iconVariants = {
    default: 'text-slate-400 bg-surface-card',
    danger: 'text-rose-400 bg-rose-950/60 border border-rose-800/40',
    warning: 'text-amber-400 bg-amber-950/60 border border-amber-800/40',
    success: 'text-emerald-400 bg-emerald-950/60 border border-emerald-800/40',
  };

  return (
    <div
      className={`bg-surface-dark border ${borderVariants[variant]} rounded-xl p-5 shadow-sm transition-all duration-200`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          {title}
        </span>
        <div className={`p-2 rounded-lg ${iconVariants[variant]}`}>
          {icon}
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-white font-mono">
          {value}
        </span>
        {trend && <span className="text-xs text-slate-400 font-medium">{trend}</span>}
      </div>
      {subtitle && (
        <p className="mt-1 text-xs text-slate-500 line-clamp-1">{subtitle}</p>
      )}
    </div>
  );
};
