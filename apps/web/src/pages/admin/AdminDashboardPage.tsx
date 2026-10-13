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
  ChevronRight,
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
  const { data: summary } = useQuery<DepartmentDutySummary>({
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

        <div className="flex items-center gap-2.5">
          <Badge variant="active" dot className="px-2.5 py-1 text-xs">
            {activeSessions.length} MEMBERS ON DUTY
          </Badge>
          <Button asChild variant="default" size="sm">
            <Link to="/admin/duty-board">
              <Radio className="w-3.5 h-3.5 mr-1" />
              <span>Live Duty Board</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* 6 Key Operational Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <StatCard
          title="Approved Personnel"
          value={summary?.totalApprovedMembers || 0}
          icon={<Users className="w-3.5 h-3.5" />}
          subtitle="Cleared responders"
        />

        <StatCard
          title="Active On Duty"
          value={summary?.activeDutyMembersCount || 0}
          icon={<Clock className="w-3.5 h-3.5" />}
          variant="success"
          subtitle="Currently clocked in"
        />

        <StatCard
          title="Pending Requests"
          value={summary?.pendingRequestsCount || 0}
          icon={<UserCheck className="w-3.5 h-3.5" />}
          variant={summary?.pendingRequestsCount ? 'warning' : 'default'}
          subtitle="Awaiting vetting"
        />

        <StatCard
          title="Completed Today"
          value={summary?.completedSessionsToday || 0}
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          subtitle="Shifts ended today"
        />

        <StatCard
          title="Hours This Week"
          value={`${summary?.departmentHoursThisWeek || 0}h`}
          icon={<Calendar className="w-3.5 h-3.5" />}
          variant="success"
          subtitle="Dept total Monday-now"
        />

        <StatCard
          title="Open Anomalies"
          value={summary?.openAnomaliesCount || 0}
          icon={<AlertTriangle className="w-3.5 h-3.5" />}
          variant={summary?.openAnomaliesCount ? 'danger' : 'default'}
          subtitle="Shifts >16h threshold"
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
                    const startMs = new Date(s.clockInAt).getTime();
                    const elapsedSecs = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
                    const hours = Math.floor(elapsedSecs / 3600);
                    const mins = Math.floor((elapsedSecs % 3600) / 60);

                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium text-xs text-foreground">
                          {s.displayNameSnapshot}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {s.emsIdSnapshot || 'N/A'}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {format(new Date(s.clockInAt), 'HH:mm:ss')}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-emerald-400 font-medium">
                          {hours}h {mins}m
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="active" dot className="text-[10px]">
                            ON DUTY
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
            {chartData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-muted-foreground">
                Collecting duty session trends...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0e1526',
                      borderColor: '#1e293b',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(val: any) => [`${val} hours`, 'Duty Time']}
                  />
                  <Bar dataKey="hours" fill="#dc2626" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
