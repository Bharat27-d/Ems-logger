import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { api } from '../../api/client';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { DepartmentDutySummary, AttendanceSession, DailyDutyAllocation } from '@ems/shared';
import { format } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export const AdminDashboardPage: React.FC = () => {
  // Department Operational Summary
  const { data: summary, isLoading: loadingSummary } = useQuery<DepartmentDutySummary>({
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

  const activeSessions = activeSessionsData?.records || [];

  // Chart data preparation (last 7 days aggregate)
  const chartData = React.useMemo(() => {
    if (!dailyAllocations) return [];
    const grouped = new Map<string, number>();
    for (const alloc of dailyAllocations) {
      const current = grouped.get(alloc.date) || 0;
      grouped.set(alloc.date, current + alloc.allocatedHours);
    }
    return Array.from(grouped.entries())
      .map(([date, hours]) => ({
        date: date.substring(5), // MM-DD
        hours: Number(hours.toFixed(1)),
      }))
      .slice(-7);
  }, [dailyAllocations]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Activity className="w-5 h-5 text-ems-500" />
            <span>Administrative Command Operations</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time department duty tracking, active responders, and compliance monitoring
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge variant="active" dot className="px-3 py-1 text-xs">
            {activeSessions.length} MEMBERS ON DUTY
          </Badge>
          <Link
            to="/admin/duty-board"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ems-600 hover:bg-ems-500 text-white text-xs font-semibold shadow-sm transition-all"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Duty Board</span>
          </Link>
        </div>
      </div>

      {/* 6 Key Operational Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <StatCard
          title="Approved Personnel"
          value={summary?.totalApprovedMembers || 0}
          icon={<Users className="w-4 h-4" />}
          subtitle="Cleared responders"
        />

        <StatCard
          title="Active On Duty"
          value={summary?.activeDutyMembersCount || 0}
          icon={<Clock className="w-4 h-4" />}
          variant="success"
          subtitle="Currently clocked in"
        />

        <StatCard
          title="Pending Requests"
          value={summary?.pendingRequestsCount || 0}
          icon={<UserCheck className="w-4 h-4" />}
          variant={summary?.pendingRequestsCount ? 'warning' : 'default'}
          subtitle="Awaiting vetting"
        />

        <StatCard
          title="Completed Today"
          value={summary?.completedSessionsToday || 0}
          icon={<CheckCircle2 className="w-4 h-4" />}
          subtitle="Shifts ended today"
        />

        <StatCard
          title="Hours This Week"
          value={`${summary?.departmentHoursThisWeek || 0}h`}
          icon={<Calendar className="w-4 h-4" />}
          variant="success"
          subtitle="Dept total Monday-now"
        />

        <StatCard
          title="Open Anomalies"
          value={summary?.openAnomaliesCount || 0}
          icon={<AlertTriangle className="w-4 h-4" />}
          variant={summary?.openAnomaliesCount ? 'danger' : 'default'}
          subtitle="Shifts >16h threshold"
        />
      </div>

      {/* Live Active Duty Board & Duty Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Duty Board (2 columns on lg) */}
        <div className="lg:col-span-2 bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-surface-border">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
                Live Active Duty Board
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Refreshes every 10s
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                  <th className="py-2.5 px-3">Responder</th>
                  <th className="py-2.5 px-3">EMS ID</th>
                  <th className="py-2.5 px-3">Duty Start Time</th>
                  <th className="py-2.5 px-3">Elapsed Shift</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border/50">
                {activeSessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No personnel currently on duty.
                    </td>
                  </tr>
                ) : (
                  activeSessions.map((s) => {
                    const startMs = new Date(s.clockInAt).getTime();
                    const elapsedSecs = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
                    const hours = Math.floor(elapsedSecs / 3600);
                    const mins = Math.floor((elapsedSecs % 3600) / 60);

                    return (
                      <tr key={s.id} className="hover:bg-surface-hover/50">
                        <td className="py-3 px-3 font-medium text-white">
                          {s.displayNameSnapshot}
                        </td>
                        <td className="py-3 px-3 font-mono text-ems-400">
                          {s.emsIdSnapshot || 'N/A'}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-300">
                          {format(new Date(s.clockInAt), 'HH:mm:ss')}
                        </td>
                        <td className="py-3 px-3 font-mono text-emerald-400 font-semibold">
                          {hours}h {mins}m
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="active" dot>
                            ON DUTY
                          </Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Daily Duty Hours Visualization */}
        <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-surface-border mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-ems-400" />
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
                Daily Duty Hours
              </h2>
            </div>
            <span className="text-[11px] text-slate-400">Last 7 Days</span>
          </div>

          <div className="flex-1 min-h-[220px]">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Collecting duty session trends...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" vertical={false} />
                  <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#374151',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: any) => [`${val} hours`, 'Duty Time']}
                  />
                  <Bar dataKey="hours" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
