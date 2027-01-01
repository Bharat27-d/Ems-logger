import React, { useState } from 'react';
import { cn } from '../../lib/utils';

interface DonutRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  label?: string;
  sublabel?: string;
}

export const QuotaDonutRing: React.FC<DonutRingProps> = ({
  percentage,
  size = 64,
  strokeWidth = 6,
  colorClass = 'text-primary',
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-secondary"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={cn('transition-all duration-500', colorClass)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {label !== undefined && (
          <span className="text-xs font-bold font-mono tabular-nums text-foreground leading-none">
            {label}
          </span>
        )}
        {sublabel && (
          <span className="text-[9px] text-muted-foreground leading-none mt-0.5">{sublabel}</span>
        )}
      </div>
    </div>
  );
};

export interface BarChartDatum {
  label: string;
  value: number;
  tooltip?: string;
}

export const InteractiveBarChart: React.FC<{
  data: BarChartDatum[];
  unitSuffix?: string;
  heightClass?: string;
  barColorClass?: string;
}> = ({
  data,
  unitSuffix = 'h',
  heightClass = 'h-40',
  barColorClass = 'bg-gradient-to-t from-primary/80 to-emerald-400/90',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className={cn('w-full flex flex-col justify-end pt-4', heightClass)}>
      <div className="flex-1 flex items-end justify-between gap-2 px-1 border-b border-border/60">
        {data.map((item, idx) => {
          const pct = item.value > 0 ? Math.max(12, Math.round((item.value / maxVal) * 100)) : 5;
          const hovered = hoveredIdx === idx;
          return (
            <div
              key={`${item.label}-${idx}`}
              className="flex-1 h-full flex flex-col items-center justify-end relative cursor-pointer group"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {hovered && (
                <div className="absolute -top-8 z-20 px-2.5 py-1 rounded-lg bg-popover border border-border text-popover-foreground text-[10px] font-mono shadow-xl whitespace-nowrap pointer-events-none">
                  {item.tooltip || `${item.value}${unitSuffix}`}
                </div>
              )}
              <span className="text-[10px] font-mono tabular-nums text-muted-foreground mb-1">
                {item.value > 0 ? `${item.value}${unitSuffix}` : '0'}
              </span>
              <div
                style={{ height: `${pct}%` }}
                className={cn(
                  'w-full max-w-[30px] rounded-t-lg transition-all duration-300',
                  item.value > 0
                    ? hovered
                      ? 'bg-gradient-to-t from-primary to-emerald-300 shadow-[0_0_16px_rgba(6,182,212,0.35)]'
                      : barColorClass
                    : 'bg-muted/40'
                )}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between gap-2 px-1 pt-2">
        {data.map((item, idx) => (
          <div
            key={`${item.label}-lbl-${idx}`}
            className="flex-1 text-center font-mono text-[10px] text-muted-foreground truncate"
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
};
