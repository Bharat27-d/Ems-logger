import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  Clock,
  UserCheck,
  Calendar,
  AlertTriangle,
  TrendingUp,
  Activity,
  CheckCircle2,
  Radio,
  Loader2,
} from 'lucide-react';
import { api } from '../../api/client';
import { StatCard } from '../../components/ui/stat-card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
import { DepartmentDutySummary, AttendanceSession, DailyDutyAllocation } from '@ems/shared';
import { format } from 'date-fns';
import { cn } from '../../lib/utils';

// Helper for safe time formatting without throwing RangeError
function safeFormatTime(val?: string | null): string {
  if (!val) return '—';
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return '—';
    return format(d, 'HH:mm:ss');
  } catch {
    return '—';
  }
}

// Resilient Native Chart Component (zero ResizeObserver / recharts crashes)
const DailyDutyChart: React.FC<{ data: { date: string; hours: number }[] }> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">
        No shift hours logged in the last 7 days.
      </div>
    );
  }

  const maxHours = Math.max(...data.map((d) => d.hours), 1);

  return (
    <div className="h-44 w-full flex flex-col justify-end pt-2 pb-1">
      {/* Bars container */}
      <div className="flex-1 flex items-end justify-between gap-2 px-2 border-b border-border/60">
        {data.map((item, idx) => {
          const heightPct = Math.max(6, Math.round((item.hours / maxHours) * 100));
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={item.date}
              className="flex-1 flex flex-col items-center h-full justify-end relative group cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <div className="absolute -top-9 z-20 px-2 py-0.5 rounded bg-popover border border-border text-popover-foreground text-[10px] font-mono shadow-md whitespace-nowrap pointer-events-none">
                  {item.hours}h ({item.date})
                </div>
              )}

              <span className="text-[10px] font-mono text-muted-foreground mb-1">
                {item.hours > 0 ? `${item.hours}h` : '0'}
              </span>

              <div
                style={{ height: `${heightPct}%` }}
                className={cn(
                  'w-full max-w-[36px] rounded-t transition-all duration-300',
                  item.hours > 0
                    ? isHovered
                      ? 'bg-primary'
                      : 'bg-primary/80 hover:bg-primary'
                    : 'bg-muted/40'
                )}
              />
            </div>
          );
        })}
      </div>

      {/* Date labels */}
      <div className="flex justify-between gap-2 px-2 pt-2">
        {data.map((item) => (
          <div key={item.date} className="flex-1 text-center font-mono text-[10px] text-muted-foreground truncate">
            {item.date}
          </div>
        ))}
      </div>
    </div>
  );
};

// Top-level Dashboard Content
const AdminDashboardContent: React.FC = () => {
  // Department Operational Summary
  const { data: summary, isLoading: isSummaryLoading } = useQuery<DepartmentDutySummary>({
    queryKey: ['department-summary'],
    queryFn: () => api.get('/reports/summary'),
    refetchInterval: 15000,
  });

  // Daily Allocations for Chart
  const { data: dailyAllocations } = useQuery<DailyDutyAllocation[]>({
    queryKey: ['reports-daily'],
    queryFn: () => api.get('/reports/daily'),
  });

  // Active On-Duty Personnel
  const { data: activeSessionsData } = useQuery<{ records: AttendanceSession[] }>({
    queryKey: ['active-duty-board'],
    queryFn: () => api.get('/attendance/records?status=in_progress&limit=50'),
    refetchInterval: 10000,
  });

  const activeSessions = Array.isArray(activeSessionsData?.records) ? activeSessionsData.records : [];

  // Chart data preparation (last 7 days aggregate)
  const chartData = React.useMemo(() => {
    if (!dailyAllocations || !Array.isArray(dailyAllocations)) return [];
    const grouped = new Map<string, number>();
    for (const alloc of dailyAllocations) {
      if (!alloc || !alloc.date) continue;
      const current = grouped.get(alloc.date) || 0;
      grouped.set(alloc.date, current + (alloc.allocatedHours || 0));
    }
    return Array.from(grouped.entries())
      .map(([date, hours]) => ({
        date: date.length >= 5 ? date.substring(5) : date,
        hours: Number(hours.toFixed(1)),
      }))
      .slice(-7);
  }, [dailyAllocations]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Administrative Command Operations
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time department duty tracking, active responders, and operational compliance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="active" dot className="px-2.5 py-1 text-xs">
            {activeSessions.length} ON DUTY
          </Badge>
          <Link
            to="/admin/duty-board"
            className="inline-flex items-center justify-center gap-1.5 h-8 rounded-md px-3 text-xs bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 font-medium transition-colors"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Live Duty Board</span>
          </Link>
          <Link
            to="/admin/announcements"
            className="inline-flex items-center justify-center gap-1.5 h-8 rounded-md px-3 text-xs border border-input bg-card hover:bg-accent font-medium transition-colors"
          >
            <span>Post Notice</span>
          </Link>
          <Link
            to="/admin/reports"
            className="inline-flex items-center justify-center gap-1.5 h-8 rounded-md px-3 text-xs border border-input bg-card hover:bg-accent font-medium transition-colors"
          >
            <span>Export Excel</span>
          </Link>
        </div>
      </div>

      {/* Quick Command Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          to="/admin/account-requests"
          className="p-3 rounded-xl border border-border bg-card/80 hover:border-primary/40 transition-colors flex items-center justify-between text-xs"
        >
          <span className="font-medium text-foreground">Onboarding Queue</span>
          <Badge variant={summary?.pendingRequestsCount ? 'warning' : 'neutral'} className="font-mono">
            {summary?.pendingRequestsCount ?? 0}
          </Badge>
        </Link>
        <Link
          to="/admin/corrections"
          className="p-3 rounded-xl border border-border bg-card/80 hover:border-primary/40 transition-colors flex items-center justify-between text-xs"
        >
          <span className="font-medium text-foreground">Shift Corrections</span>
          <span className="text-[11px] text-primary font-medium">Review →</span>
        </Link>
        <Link
          to="/admin/loa"
          className="p-3 rounded-xl border border-border bg-card/80 hover:border-primary/40 transition-colors flex items-center justify-between text-xs"
        >
          <span className="font-medium text-foreground">LOA Approvals</span>
          <span className="text-[11px] text-primary font-medium">Review →</span>
        </Link>
        <Link
          to="/admin/duty-board"
          className="p-3 rounded-xl border border-border bg-card/80 hover:border-primary/40 transition-colors flex items-center justify-between text-xs"
        >
          <span className="font-medium text-foreground">Overdue Shifts</span>
          <Badge variant={summary?.openAnomaliesCount ? 'danger' : 'neutral'} className="font-mono">
            {summary?.openAnomaliesCount ?? 0}
          </Badge>
        </Link>
      </div>

      {/* 6 Key Operational Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <StatCard
          title="Approved Personnel"
          value={summary?.totalApprovedMembers ?? (isSummaryLoading ? '—' : 0)}
          icon={<Users className="w-3.5 h-3.5" />}
          subtitle="Cleared responders"
        />

        <StatCard
          title="Active On Duty"
          value={summary?.activeDutyMembersCount ?? (isSummaryLoading ? '—' : 0)}
          icon={<Clock className="w-3.5 h-3.5" />}
          variant="success"
          subtitle="Currently clocked in"
        />

        <StatCard
          title="Pending Requests"
          value={summary?.pendingRequestsCount ?? (isSummaryLoading ? '—' : 0)}
          icon={<UserCheck className="w-3.5 h-3.5" />}
          variant={summary?.pendingRequestsCount ? 'warning' : 'default'}
          subtitle="Awaiting vetting"
        />

        <StatCard
          title="Completed Today"
          value={summary?.completedSessionsToday ?? (isSummaryLoading ? '—' : 0)}
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          subtitle="Shifts ended today"
        />

        <StatCard
          title="Hours This Week"
          value={`${summary?.departmentHoursThisWeek ?? (isSummaryLoading ? '—' : 0)}h`}
          icon={<Calendar className="w-3.5 h-3.5" />}
          variant="success"
          subtitle="Dept total Monday-now"
        />

        <StatCard
          title="Open Anomalies"
          value={summary?.openAnomaliesCount ?? (isSummaryLoading ? '—' : 0)}
          icon={<AlertTriangle className="w-3.5 h-3.5" />}
          variant={summary?.openAnomaliesCount ? 'danger' : 'default'}
          subtitle="Overdue open shifts"
        />
      </div>

      {/* Live Active Duty Board & Duty Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Duty Board (2 columns on lg) */}
        <Card className="lg:col-span-2">
          <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Live Active Responders
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Personnel actively deployed and logging hours
              </CardDescription>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground">POLLING: 10s</span>
          </CardHeader>

          <CardContent className="p-0">
            <Table className="border-0 rounded-none">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-48">Responder</TableHead>
                  <TableHead>EMS ID</TableHead>
                  <TableHead>Duty Start</TableHead>
                  <TableHead>Elapsed Shift</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-xs text-muted-foreground">
                      No personnel currently on duty.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeSessions.map((s) => {
                    let elapsed = '0h 0m';
                    try {
                      const startMs = new Date(s.clockInAt).getTime();
                      if (!isNaN(startMs)) {
                        const elapsedSecs = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
                        const hours = Math.floor(elapsedSecs / 3600);
                        const mins = Math.floor((elapsedSecs % 3600) / 60);
                        elapsed = `${hours}h ${mins}m`;
                      }
                    } catch {
                      elapsed = '—';
                    }

                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium text-xs text-foreground">
                          <div>{s.displayNameSnapshot || 'Unknown'}</div>
                          {s.unitCallsign && (
                            <div className="text-[10px] font-mono text-muted-foreground">{s.unitCallsign}</div>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {s.emsIdSnapshot || 'N/A'}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {safeFormatTime(s.clockInAt)}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-emerald-400 font-medium">
                          {elapsed}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={s.breakStartedAt ? 'warning' : 'active'} dot className="text-[10px]">
                            {s.breakStartedAt ? 'ON BREAK' : s.dutyStatusCode || 'ON DUTY'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Daily Duty Hours Visualization */}
        <Card className="flex flex-col">
          <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                Daily Duty Hours
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Last 7 days department allocation
              </CardDescription>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground">7 DAYS</span>
          </CardHeader>

          <CardContent className="p-4 flex-1 flex flex-col justify-center">
            <DailyDutyChart data={chartData} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// Error Boundary Wrapper
class AdminDashboardErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: any) {
    console.error('AdminDashboard rendering caught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive space-y-3">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>Dashboard Render Notice</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {this.state.error?.message || 'An unexpected error occurred while rendering the dashboard.'}
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            Reload Dashboard View
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AdminDashboardPage: React.FC = () => {
  return (
    <AdminDashboardErrorBoundary>
      <AdminDashboardContent />
    </AdminDashboardErrorBoundary>
  );
};

