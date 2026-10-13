import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  Clock,
  Calendar,
  Activity,
  Search,
  Filter,
  CheckCircle2,
  Radio,
  Timer,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  Eye,
  CalendarDays,
  Shield,
} from 'lucide-react';
import { api } from '../../api/client';
import { StatCard } from '../../components/ui/stat-card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
import { AttendanceSession } from '@ems/shared';
import { format } from 'date-fns';

export interface DutyBoardMember {
  uid: string;
  emsId: string | null;
  displayName: string;
  discordUsername: string;
  discordDisplayName: string | null;
  discordAvatarUrl: string | null;
  roleIds: string[];
  roleNames: string[];
  isOnDuty: boolean;
  activeSession: {
    id: string;
    clockInAt: string;
    elapsedSeconds: number;
  } | null;
  dutyMinutesToday: number;
  dutyMinutesThisWeek: number;
  dutyMinutesAllTime: number;
  totalShiftsCount: number;
  lastClockOutAt: string | null;
}

export interface DepartmentDutyBoardData {
  summary: {
    currentlyOnDutyCount: number;
    totalDepartmentMinutesToday: number;
    totalDepartmentMinutesThisWeek: number;
    totalApprovedMembersCount: number;
    reportingTimezone: string;
    generatedAt: string;
  };
  members: DutyBoardMember[];
}

export const DepartmentDutyBoardPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on_duty' | 'off_duty'>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<DutyBoardMember | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // Real-time ticking interval for live elapsed calculation
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch department duty board data with 15s auto-polling
  const { data, isLoading, isRefetching, refetch } = useQuery<DepartmentDutyBoardData>({
    queryKey: ['department-duty-board'],
    queryFn: () => api.get<DepartmentDutyBoardData>('/attendance/duty-board'),
    refetchInterval: 15000,
  });

  // Query selected member's detailed shift history for modal drill-down
  const { data: memberHistoryData, isLoading: loadingMemberHistory } = useQuery<{
    records: AttendanceSession[];
    total: number;
  }>({
    queryKey: ['member-history', selectedMember?.uid],
    queryFn: () => api.get(`/attendance/records?memberUid=${selectedMember?.uid}&limit=10`),
    enabled: !!selectedMember && historyModalOpen,
  });

  const summary = data?.summary;
  const members = data?.members || [];

  // Extract unique roles for dropdown filtering
  const allRoles = Array.from(
    new Set(members.flatMap((m) => m.roleNames).filter(Boolean))
  ).sort();

  // Helper formatting minutes to readable hours
  const formatHoursAndMinutes = (totalMinutes: number) => {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours === 0 && mins === 0) return '0h 0m';
    if (hours === 0) return `${mins}m`;
    return `${hours}h ${mins}m`;
  };

  const formatElapsedSeconds = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Filter members
  const filteredMembers = members.filter((member) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      member.displayName.toLowerCase().includes(term) ||
      (member.emsId && member.emsId.toLowerCase().includes(term)) ||
      member.discordUsername.toLowerCase().includes(term) ||
      member.roleNames.some((r) => r.toLowerCase().includes(term));

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'on_duty' && member.isOnDuty) ||
      (statusFilter === 'off_duty' && !member.isOnDuty);

    const matchesRole = selectedRole === 'all' || member.roleNames.includes(selectedRole);

    return matchesSearch && matchesStatus && matchesRole;
  });

  const onDutyMembers = members.filter((m) => m.isOnDuty);

  const handleOpenHistory = (member: DutyBoardMember) => {
    setSelectedMember(member);
    setHistoryModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              Department Duty Board
            </h1>
            <Badge variant="active" dot>
              LIVE MONITOR
            </Badge>
            <span className="text-[10px] text-amber-400 font-mono font-semibold bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.2 rounded">
              STAFF COMMAND
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time on-duty status, active shift timers, and department-wide duty hours roster
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            isLoading={isRefetching}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />}
          >
            Refresh Roster
          </Button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          title="Currently On Duty"
          value={summary?.currentlyOnDutyCount ?? 0}
          subtitle="Officers actively clocked in"
          icon={<Radio className="w-3.5 h-3.5" />}
          variant={summary && summary.currentlyOnDutyCount > 0 ? 'success' : 'default'}
        />

        <StatCard
          title="Department Hours (Today)"
          value={formatHoursAndMinutes(summary?.totalDepartmentMinutesToday ?? 0)}
          subtitle={`Calendar day (${summary?.reportingTimezone || 'Asia/Kolkata'})`}
          icon={<Clock className="w-3.5 h-3.5" />}
        />

        <StatCard
          title="Department Hours (This Week)"
          value={formatHoursAndMinutes(summary?.totalDepartmentMinutesThisWeek ?? 0)}
          subtitle="Monday to Sunday cumulative"
          icon={<Calendar className="w-3.5 h-3.5" />}
        />

        <StatCard
          title="Active Personnel Roster"
          value={summary?.totalApprovedMembersCount ?? 0}
          subtitle="Approved department members"
          icon={<Users className="w-3.5 h-3.5" />}
        />
      </div>

      {/* Spotlight: Active Personnel Currently On Duty */}
      <Card>
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <CardTitle className="text-sm font-semibold">
              Active Duty Units ({onDutyMembers.length})
            </CardTitle>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">
            POLLING: 15s
          </span>
        </CardHeader>

        <CardContent className="p-4 sm:p-5">
          {onDutyMembers.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-border/80 rounded-md bg-muted/20">
              <Radio className="w-6 h-6 text-muted-foreground mx-auto mb-2 opacity-50" />
              <p className="text-xs font-medium text-foreground">No personnel currently clocked in</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Officers will appear here live when they clock in for duty.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {onDutyMembers.map((member) => {
                const clockInMs = member.activeSession ? new Date(member.activeSession.clockInAt).getTime() : currentTime;
                const liveElapsedSec = Math.max(0, Math.floor((currentTime - clockInMs) / 1000));

                return (
                  <div
                    key={member.uid}
                    className="rounded-lg border border-border/80 bg-muted/30 hover:border-border p-3.5 transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex items-center gap-2.5">
                          {member.discordAvatarUrl ? (
                            <img
                              src={member.discordAvatarUrl}
                              alt={member.displayName}
                              className="w-9 h-9 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-xs text-foreground">
                              {member.displayName.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="text-xs font-semibold text-foreground leading-tight">
                              {member.displayName}
                            </div>
                            <div className="text-[11px] font-mono text-muted-foreground">
                              {member.emsId || 'NO ID'}
                            </div>
                          </div>
                        </div>

                        <Badge variant="active" dot className="text-[10px] px-2 py-0.5">
                          ON DUTY
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-1 mb-3">
                        {member.roleNames.map((role) => (
                          <span
                            key={role}
                            className="text-[10px] bg-secondary text-secondary-foreground px-1.5 py-0.2 rounded border border-border/60"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Active Timer Box */}
                    <div className="bg-card border border-border/60 rounded-md p-2 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground">Current Shift</div>
                        <div className="font-mono text-sm font-semibold text-emerald-400 flex items-center gap-1.5">
                          <Timer className="w-3.5 h-3.5 text-emerald-400" />
                          {formatElapsedSeconds(liveElapsedSec)}
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenHistory(member)}
                        className="text-xs h-7 px-2"
                      >
                        History <ChevronRight className="w-3 h-3 ml-0.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Department Roster Table */}
      <Card>
        {/* Table Filters Header */}
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between space-y-0">
          <div className="relative flex-1 max-w-sm">
            <Input
              type="text"
              placeholder="Search by Officer Name, Callsign, or EMS ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={<Search className="w-3.5 h-3.5" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter Buttons */}
            <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === 'all' ? 'bg-card text-foreground font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                All Status
              </button>
              <button
                onClick={() => setStatusFilter('on_duty')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === 'on_duty' ? 'bg-card text-emerald-400 font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                On Duty ({onDutyMembers.length})
              </button>
              <button
                onClick={() => setStatusFilter('off_duty')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === 'off_duty' ? 'bg-card text-foreground font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Off Duty ({members.length - onDutyMembers.length})
              </button>
            </div>

            {/* Role Filter Select */}
            {allRoles.length > 0 && (
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="bg-card border border-border rounded-md px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Roles ({allRoles.length})</option>
                {allRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-48">Officer / Member</TableHead>
                <TableHead>EMS ID</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Today</TableHead>
                <TableHead>This Week</TableHead>
                <TableHead>Lifetime</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-xs text-muted-foreground">
                    Loading department roster data...
                  </TableCell>
                </TableRow>
              ) : filteredMembers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-xs text-muted-foreground">
                    No members match the active search or status criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredMembers.map((member) => (
                  <TableRow key={member.uid}>
                    {/* Officer Name & Avatar */}
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {member.discordAvatarUrl ? (
                          <img
                            src={member.discordAvatarUrl}
                            alt={member.displayName}
                            className="w-7 h-7 rounded-full border border-border object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-[10px] text-foreground shrink-0">
                            {member.displayName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">
                            {member.displayName}
                          </div>
                          <div className="text-[10px] text-muted-foreground truncate">
                            @{member.discordUsername}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    {/* EMS ID */}
                    <TableCell className="font-mono text-xs font-medium text-foreground">
                      {member.emsId || <span className="text-muted-foreground italic">None</span>}
                    </TableCell>

                    {/* Roles */}
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {member.roleNames.map((role) => (
                          <span
                            key={role}
                            className="text-[10px] bg-secondary text-secondary-foreground px-1.5 py-0.2 rounded border border-border/50"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    </TableCell>

                    {/* Duty Status */}
                    <TableCell>
                      {member.isOnDuty ? (
                        <Badge variant="active" dot className="text-[10px]">
                          ON DUTY
                        </Badge>
                      ) : (
                        <Badge variant="neutral" className="text-[10px]">
                          OFF DUTY
                        </Badge>
                      )}
                    </TableCell>

                    {/* Today Hours */}
                    <TableCell className="font-mono text-xs text-foreground font-medium">
                      {formatHoursAndMinutes(member.dutyMinutesToday)}
                    </TableCell>

                    {/* This Week Hours */}
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-mono text-xs text-foreground font-medium">
                          {formatHoursAndMinutes(member.dutyMinutesThisWeek)}
                        </div>
                        {/* Compact 15-hour compliance progress bar */}
                        <div className="w-20 bg-secondary rounded-full h-1 overflow-hidden border border-border/40">
                          <div
                            className={`h-full ${
                              member.dutyMinutesThisWeek >= 900
                                ? 'bg-emerald-400'
                                : member.dutyMinutesThisWeek >= 450
                                ? 'bg-amber-400'
                                : 'bg-primary'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.round((member.dutyMinutesThisWeek / 900) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </TableCell>

                    {/* Lifetime Completed Hours */}
                    <TableCell>
                      <div className="font-mono text-xs text-foreground">
                        {formatHoursAndMinutes(member.dutyMinutesAllTime)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {member.totalShiftsCount} shifts
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenHistory(member)}
                        className="text-xs h-7 px-2"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" /> View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Drill-down Member Shift History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={selectedMember ? `${selectedMember.displayName} — Attendance History` : 'Attendance History'}
        description={`EMS ID: ${selectedMember?.emsId || 'N/A'} • Showing recent verified duty sessions`}
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {/* Member KPI Summary Strip */}
          {selectedMember && (
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-md bg-muted/40 border border-border text-center text-xs">
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">Today</div>
                <div className="font-mono font-bold text-foreground text-sm mt-0.5">
                  {formatHoursAndMinutes(selectedMember.dutyMinutesToday)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">This Week</div>
                <div className="font-mono font-bold text-emerald-400 text-sm mt-0.5">
                  {formatHoursAndMinutes(selectedMember.dutyMinutesThisWeek)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">All-Time</div>
                <div className="font-mono font-bold text-foreground text-sm mt-0.5">
                  {formatHoursAndMinutes(selectedMember.dutyMinutesAllTime)}
                </div>
              </div>
            </div>
          )}

          {/* Shifts Table */}
          <div className="overflow-x-auto rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingMemberHistory ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                      Loading attendance records...
                    </TableCell>
                  </TableRow>
                ) : !memberHistoryData?.records || memberHistoryData.records.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                      No duty sessions recorded yet for this officer.
                    </TableCell>
                  </TableRow>
                ) : (
                  memberHistoryData.records.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell className="text-xs text-foreground font-medium">
                        {format(new Date(session.clockInAt), 'yyyy-MM-dd')}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {format(new Date(session.clockInAt), 'HH:mm:ss')}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {session.clockOutAt ? format(new Date(session.clockOutAt), 'HH:mm:ss') : '—'}
                      </TableCell>
                      <TableCell className="text-xs font-mono font-medium text-foreground">
                        {session.durationSeconds
                          ? `${(session.durationSeconds / 3600).toFixed(2)}h (${Math.floor(session.durationSeconds / 60)}m)`
                          : 'In Progress'}
                      </TableCell>
                      <TableCell className="text-right">
                        {session.status === 'in_progress' ? (
                          <Badge variant="active" dot className="text-[10px]">
                            ACTIVE
                          </Badge>
                        ) : (
                          <Badge variant="neutral" className="text-[10px]">
                            COMPLETED
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex justify-end pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setHistoryModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
