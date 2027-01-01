import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Clock,
  Calendar,
  Activity,
  Search,
  Radio,
  Timer,
  ChevronRight,
  RefreshCw,
  Eye,
  AlertTriangle,
  StopCircle,
  AlertCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/ui/stat-card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
import { AttendanceSession, DutyStatusCode } from '@ems/shared';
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
  emsRank: string | null;
  certifications: string[];
  isOnDuty: boolean;
  isOverdue: boolean;
  isOnLoa: boolean;
  weeklyQuotaHours: number;
  quotaStatus: 'met' | 'behind' | 'on_loa';
  callsHandledThisWeek: number;
  activeSession: {
    id: string;
    clockInAt: string;
    elapsedSeconds: number;
    unitCallsign: string | null;
    station: string | null;
    partnerName: string | null;
    dutyStatusCode: DutyStatusCode;
    isOnBreak: boolean;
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
    overdueSessionsCount: number;
    onLoaCount: number;
    reportingTimezone: string;
    generatedAt: string;
  };
  members: DutyBoardMember[];
}

export const DepartmentDutyBoardPage: React.FC = () => {
  const { hasPermission, isAdmin, isSupervisor } = useAuth();
  const queryClient = useQueryClient();
  const canForceClockOut = hasPermission('attendance.force_clock_out') || isAdmin || isSupervisor;

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on_duty' | 'off_duty'>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<DutyBoardMember | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [forceModalOpen, setForceModalOpen] = useState(false);
  const [forceReason, setForceReason] = useState('');
  const [forceClockOutAt, setForceClockOutAt] = useState('');
  const [forceError, setForceError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const { data, isLoading, isRefetching, refetch } = useQuery<DepartmentDutyBoardData>({
    queryKey: ['department-duty-board'],
    queryFn: () => api.get<DepartmentDutyBoardData>('/attendance/duty-board'),
    refetchInterval: 15000,
  });

  const { data: memberHistoryData, isLoading: loadingMemberHistory } = useQuery<{
    records: AttendanceSession[];
    total: number;
  }>({
    queryKey: ['member-history', selectedMember?.uid],
    queryFn: () => api.get(`/attendance/records?memberUid=${selectedMember?.uid}&limit=10`),
    enabled: !!selectedMember && historyModalOpen,
  });

  const forceClockOutMutation = useMutation({
    mutationFn: (payload: { uid: string; reason: string; clockOutAt?: string }) =>
      api.post(`/attendance/${payload.uid}/force-clock-out`, {
        reason: payload.reason,
        ...(payload.clockOutAt ? { clockOutAt: new Date(payload.clockOutAt).toISOString() } : {}),
      }),
    onSuccess: () => {
      setForceModalOpen(false);
      setForceReason('');
      setForceClockOutAt('');
      setForceError(null);
      toast.success('Session Force Closed', `${selectedMember?.displayName} has been clocked out.`);
      queryClient.invalidateQueries({ queryKey: ['department-duty-board'] });
      queryClient.invalidateQueries({ queryKey: ['active-duty-roster'] });
    },
    onError: (err: any) => setForceError(err.message || 'Failed to force clock out'),
  });

  const summary = data?.summary;
  const members = data?.members || [];

  const allRoles = Array.from(new Set(members.flatMap((m) => m.roleNames).filter(Boolean))).sort();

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

  const filteredMembers = members.filter((member) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      member.displayName.toLowerCase().includes(term) ||
      (member.emsId && member.emsId.toLowerCase().includes(term)) ||
      (member.emsRank && member.emsRank.toLowerCase().includes(term)) ||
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

  const handleOpenForceOut = (member: DutyBoardMember) => {
    setSelectedMember(member);
    setForceReason('Supervisor closed forgotten/overdue duty session');
    setForceClockOutAt('');
    setForceError(null);
    setForceModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              Department Duty Board
            </h1>
            <Badge variant="active" dot>
              LIVE MONITOR
            </Badge>
            {summary && summary.overdueSessionsCount > 0 && (
              <Badge variant="danger" className="gap-1 text-[10px]">
                <AlertTriangle className="w-3 h-3" /> {summary.overdueSessionsCount} OVERDUE
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time units, weekly quota compliance, LOA status, ePCR activity, and supervisor force clock-out
          </p>
        </div>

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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          title="Currently On Duty"
          value={summary?.currentlyOnDutyCount ?? 0}
          subtitle={`${summary?.overdueSessionsCount ?? 0} overdue shift(s)`}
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
          title="Department Hours (Week)"
          value={formatHoursAndMinutes(summary?.totalDepartmentMinutesThisWeek ?? 0)}
          subtitle="Monday to Sunday cumulative"
          icon={<Calendar className="w-3.5 h-3.5" />}
        />

        <StatCard
          title="Roster & LOA"
          value={summary?.totalApprovedMembersCount ?? 0}
          subtitle={`${summary?.onLoaCount ?? 0} currently on approved LOA`}
          icon={<Users className="w-3.5 h-3.5" />}
        />
      </div>

      {/* Active Duty Units */}
      <Card>
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <CardTitle className="text-sm font-semibold">
              Active Duty Units ({onDutyMembers.length})
            </CardTitle>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">POLLING: 15s</span>
        </CardHeader>

        <CardContent className="p-4 sm:p-5">
          {onDutyMembers.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-border/80 rounded-md bg-muted/20">
              <Radio className="w-6 h-6 text-muted-foreground mx-auto mb-2 opacity-50" />
              <p className="text-xs font-medium text-foreground">No personnel currently clocked in</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {onDutyMembers.map((member) => {
                const clockInMs = member.activeSession ? new Date(member.activeSession.clockInAt).getTime() : currentTime;
                const liveElapsedSec = Math.max(0, Math.floor((currentTime - clockInMs) / 1000));

                return (
                  <div
                    key={member.uid}
                    className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2.5 ${
                      member.isOverdue
                        ? 'border-destructive/50 bg-destructive/5'
                        : 'border-border/80 bg-muted/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {member.discordAvatarUrl ? (
                            <img
                              src={member.discordAvatarUrl}
                              alt={member.displayName}
                              className="w-9 h-9 rounded-full border border-border object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-xs shrink-0">
                              {member.displayName.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">{member.displayName}</div>
                            <div className="text-[11px] font-mono text-muted-foreground truncate">
                              {member.emsId || 'NO ID'} {member.emsRank ? `• ${member.emsRank}` : ''}
                            </div>
                          </div>
                        </div>

                        <Badge variant={member.isOverdue ? 'danger' : member.activeSession?.isOnBreak ? 'warning' : 'active'} dot className="text-[10px]">
                          {member.isOverdue ? 'OVERDUE' : member.activeSession?.dutyStatusCode || '10-8'}
                        </Badge>
                      </div>

                      <div className="text-[11px] text-muted-foreground space-y-0.5 mb-2">
                        <div>
                          Unit: <span className="font-mono text-foreground">{member.activeSession?.unitCallsign || 'Unassigned'}</span>
                          {member.activeSession?.station ? ` • ${member.activeSession.station}` : ''}
                        </div>
                        {member.activeSession?.partnerName && (
                          <div>Partner: <span className="text-foreground">{member.activeSession.partnerName}</span></div>
                        )}
                      </div>
                    </div>

                    <div className="bg-card border border-border/60 rounded-md p-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-muted-foreground">Elapsed</div>
                        <div className={`font-mono text-sm font-semibold flex items-center gap-1.5 ${member.isOverdue ? 'text-destructive' : 'text-emerald-400'}`}>
                          <Timer className="w-3.5 h-3.5" />
                          {formatElapsedSeconds(liveElapsedSec)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {canForceClockOut && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleOpenForceOut(member)}
                            className="text-[11px] h-7 px-2"
                            title="Supervisor Force Clock-Out"
                          >
                            <StopCircle className="w-3 h-3 mr-1" /> Force Out
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenHistory(member)}
                          className="text-xs h-7 px-2"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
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
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between space-y-0">
          <div className="relative flex-1 max-w-sm">
            <Input
              type="text"
              placeholder="Search Officer, Rank, or EMS ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={<Search className="w-3.5 h-3.5" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  statusFilter === 'all' ? 'bg-card text-foreground font-semibold' : 'text-muted-foreground'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setStatusFilter('on_duty')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  statusFilter === 'on_duty' ? 'bg-card text-emerald-400 font-semibold' : 'text-muted-foreground'
                }`}
              >
                On Duty ({onDutyMembers.length})
              </button>
              <button
                onClick={() => setStatusFilter('off_duty')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  statusFilter === 'off_duty' ? 'bg-card text-foreground font-semibold' : 'text-muted-foreground'
                }`}
              >
                Off Duty ({members.length - onDutyMembers.length})
              </button>
            </div>

            {allRoles.length > 0 && (
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="bg-card border border-border rounded-md px-2.5 py-1 text-xs text-foreground"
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
                <TableHead>Officer / Rank</TableHead>
                <TableHead>EMS ID</TableHead>
                <TableHead>Duty Status</TableHead>
                <TableHead>Today</TableHead>
                <TableHead>This Week / Quota</TableHead>
                <TableHead>ePCRs (Wk)</TableHead>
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
                filteredMembers.map((member) => {
                  const quotaMins = Math.max(1, member.weeklyQuotaHours * 60);
                  const pct = Math.min(100, Math.round((member.dutyMinutesThisWeek / quotaMins) * 100));
                  return (
                    <TableRow key={member.uid}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          {member.discordAvatarUrl ? (
                            <img
                              src={member.discordAvatarUrl}
                              alt={member.displayName}
                              className="w-7 h-7 rounded-full border border-border object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-[10px] shrink-0">
                              {member.displayName.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">{member.displayName}</div>
                            <div className="text-[10px] text-muted-foreground truncate">
                              {member.emsRank || member.roleNames[0] || 'Member'}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium text-foreground">
                        {member.emsId || '—'}
                      </TableCell>
                      <TableCell>
                        {member.isOnDuty ? (
                          <div className="flex items-center gap-1">
                            <Badge variant={member.isOverdue ? 'danger' : 'active'} dot className="text-[10px]">
                              {member.isOverdue ? 'OVERDUE' : member.activeSession?.dutyStatusCode || 'ON DUTY'}
                            </Badge>
                          </div>
                        ) : member.isOnLoa ? (
                          <Badge variant="info" className="text-[10px]">ON LOA</Badge>
                        ) : (
                          <Badge variant="neutral" className="text-[10px]">OFF DUTY</Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-foreground">
                        {formatHoursAndMinutes(member.dutyMinutesToday)}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-mono text-xs">
                            <span className="text-foreground font-medium">
                              {formatHoursAndMinutes(member.dutyMinutesThisWeek)}
                            </span>
                            <span className="text-[10px] text-muted-foreground">/ {member.weeklyQuotaHours}h</span>
                            <Badge
                              variant={
                                member.quotaStatus === 'met'
                                  ? 'success'
                                  : member.quotaStatus === 'on_loa'
                                    ? 'info'
                                    : 'warning'
                              }
                              className="text-[9px] px-1 py-0"
                            >
                              {member.quotaStatus === 'met' ? 'MET' : member.quotaStatus === 'on_loa' ? 'LOA' : 'BEHIND'}
                            </Badge>
                          </div>
                          <div className="w-24 bg-secondary rounded-full h-1 overflow-hidden">
                            <div
                              className={`h-full ${
                                member.quotaStatus === 'met' || member.quotaStatus === 'on_loa'
                                  ? 'bg-emerald-400'
                                  : 'bg-amber-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-foreground">
                        {member.callsHandledThisWeek}
                      </TableCell>
                      <TableCell>
                        <div className="font-mono text-xs text-foreground">
                          {formatHoursAndMinutes(member.dutyMinutesAllTime)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">{member.totalShiftsCount} shifts</div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {member.isOnDuty && canForceClockOut && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleOpenForceOut(member)}
                              className="text-[11px] h-7 px-2"
                            >
                              <StopCircle className="w-3 h-3 mr-1" /> Force Out
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenHistory(member)}
                            className="text-xs h-7 px-2"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" /> View
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Member Shift History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={selectedMember ? `${selectedMember.displayName} — Attendance History` : 'Attendance History'}
        description={`EMS ID: ${selectedMember?.emsId || 'N/A'} • Recent duty sessions`}
        maxWidth="2xl"
      >
        <div className="space-y-4">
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
                      No duty sessions recorded yet.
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
                        {session.durationSeconds !== null
                          ? `${(session.durationSeconds / 3600).toFixed(2)}h (${Math.floor(session.durationSeconds / 60)}m)`
                          : 'In Progress'}
                      </TableCell>
                      <TableCell className="text-right">
                        {session.status === 'in_progress' ? (
                          <Badge variant="active" dot className="text-[10px]">ACTIVE</Badge>
                        ) : session.forcedClockOutBy ? (
                          <Badge variant="warning" className="text-[10px]">FORCED OUT</Badge>
                        ) : (
                          <Badge variant="neutral" className="text-[10px]">COMPLETED</Badge>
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

      {/* Supervisor Force Clock-Out Modal */}
      <Modal
        isOpen={forceModalOpen}
        onClose={() => setForceModalOpen(false)}
        title="Supervisor Force Clock-Out"
        description={`Force close active duty session for ${selectedMember?.displayName}. Action is written to the immutable audit log.`}
      >
        <div className="space-y-4 text-xs">
          {forceError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{forceError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="font-medium text-foreground block">
              Custom Clock-Out Time (Optional — leave blank for right now)
            </label>
            <Input
              type="datetime-local"
              value={forceClockOutAt}
              onChange={(e) => setForceClockOutAt(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="font-medium text-foreground block">Reason *</label>
            <textarea
              rows={3}
              value={forceReason}
              onChange={(e) => setForceReason(e.target.value)}
              placeholder="e.g. Member logged off RP server without clocking out"
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setForceModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              isLoading={forceClockOutMutation.isPending}
              disabled={forceReason.trim().length < 3 || !selectedMember}
              onClick={() =>
                selectedMember &&
                forceClockOutMutation.mutate({
                  uid: selectedMember.uid,
                  reason: forceReason.trim(),
                  clockOutAt: forceClockOutAt || undefined,
                })
              }
            >
              Confirm Force Clock-Out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
