import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  PlayCircle,
  StopCircle,
  Calendar,
  History,
  TrendingUp,
  Award,
  AlertCircle,
  CheckCircle2,
  Coffee,
  Megaphone,
  FileHeart,
  Truck,
  MapPin,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { StatCard } from '../../components/ui/stat-card';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
import {
  AttendanceSession,
  MemberAttendanceStats,
  DutyStatusCode,
  DepartmentAnnouncement,
} from '@ems/shared';
import { format } from 'date-fns';

interface MemberSummaryExtended extends MemberAttendanceStats {
  weeklyQuotaHours?: number;
  isOnLoa?: boolean;
  epcrCountAllTime?: number;
}

const TEN_CODE_OPTIONS: { code: DutyStatusCode; label: string }[] = [
  { code: '10-8', label: '10-8 Available' },
  { code: '10-97', label: '10-97 En Route' },
  { code: '10-23', label: '10-23 On Scene' },
  { code: '10-15', label: '10-15 Transporting' },
  { code: '10-7', label: '10-7 Break / OOS' },
];

export const MemberDashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [elapsedTime, setElapsedTime] = useState<string>('00:00:00');
  const [clockInModalOpen, setClockInModalOpen] = useState(false);
  const [clockOutModalOpen, setClockOutModalOpen] = useState(false);
  const [editUnitModalOpen, setEditUnitModalOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [unitCallsign, setUnitCallsign] = useState('');
  const [station, setStation] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [dutyStatusCode, setDutyStatusCode] = useState<DutyStatusCode>('10-8');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: config } = useQuery<{
    stations: string[];
    units: string[];
  }>({
    queryKey: ['operations-config'],
    queryFn: () => api.get('/operations/config'),
  });

  const { data: announcements } = useQuery<DepartmentAnnouncement[]>({
    queryKey: ['announcements'],
    queryFn: () => api.get('/operations/announcements'),
  });

  // Fetch Member Attendance & Active Session
  const { data: attendanceData, isLoading: loadingAttendance } = useQuery<{
    activeSession: AttendanceSession | null;
    recentSessions: AttendanceSession[];
  }>({
    queryKey: ['my-attendance'],
    queryFn: () => api.get('/attendance/me'),
    refetchInterval: 10000,
  });

  // Fetch Member Calculated Summary
  const { data: summary } = useQuery<MemberSummaryExtended>({
    queryKey: ['my-attendance-summary'],
    queryFn: () => api.get('/attendance/me/summary'),
  });

  const activeSession = attendanceData?.activeSession;
  const isOnDuty = !!activeSession;
  const isOnBreak = !!activeSession?.breakStartedAt;

  // Live elapsed timer for active session (excluding completed break time)
  useEffect(() => {
    if (!activeSession) {
      setElapsedTime('00:00:00');
      return;
    }

    const calcElapsed = () => {
      const startMs = new Date(activeSession.clockInAt).getTime();
      const nowMs = Date.now();
      const savedBreak = activeSession.totalBreakSeconds || 0;
      const activeBreak = activeSession.breakStartedAt
        ? Math.max(0, Math.floor((nowMs - new Date(activeSession.breakStartedAt).getTime()) / 1000))
        : 0;
      const diffSecs = Math.max(0, Math.floor((nowMs - startMs) / 1000) - savedBreak - activeBreak);

      const hours = Math.floor(diffSecs / 3600);
      const minutes = Math.floor((diffSecs % 3600) / 60);
      const seconds = diffSecs % 60;

      setElapsedTime(
        `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      );
    };

    calcElapsed();
    const interval = setInterval(calcElapsed, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  const invalidateAttendance = () => {
    queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
    queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
    queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    queryClient.invalidateQueries({ queryKey: ['active-duty-roster'] });
  };

  const clockInMutation = useMutation({
    mutationFn: (payload: {
      notes?: string;
      unitCallsign?: string;
      station?: string;
      partnerName?: string;
      dutyStatusCode?: DutyStatusCode;
    }) => api.post('/attendance/clock-in', payload),
    onSuccess: () => {
      setActionError(null);
      setClockInModalOpen(false);
      setNotes('');
      toast.success('Clocked In for Duty', 'Your active shift timer is now running.');
      invalidateAttendance();
    },
    onError: (err: any) => {
      const msg = err.message || 'Clock-in failed';
      setActionError(msg);
      toast.error('Clock-In Failed', msg);
    },
  });

  const updateShiftMutation = useMutation({
    mutationFn: (payload: any) => api.patch('/attendance/active', payload),
    onSuccess: () => {
      setEditUnitModalOpen(false);
      toast.success('Shift Updated', 'Your live unit status has been updated.');
      invalidateAttendance();
    },
    onError: (err: any) => {
      toast.error('Update Failed', err.message || 'Could not update shift status');
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: (notesText?: string) => api.post('/attendance/clock-out', { notes: notesText }),
    onSuccess: () => {
      setActionError(null);
      setClockOutModalOpen(false);
      setNotes('');
      toast.info('Shift Concluded', 'Duty hours recorded and logged successfully.');
      invalidateAttendance();
    },
    onError: (err: any) => {
      const msg = err.message || 'Clock-out failed';
      setActionError(msg);
      toast.error('Clock-Out Failed', msg);
    },
  });

  const formatHours = (mins: number | undefined) => {
    if (!mins) return '0.0h';
    return `${(mins / 60).toFixed(1)}h`;
  };

  const pinnedAnnouncements = (announcements || []).filter((a) => a.pinned).slice(0, 2);
  const weeklyHours = (summary?.currentWeekMinutes || 0) / 60;
  const quotaHours = summary?.weeklyQuotaHours ?? 6;
  const quotaPct = quotaHours > 0 ? Math.min(100, Math.round((weeklyHours / quotaHours) * 100)) : 100;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            Duty & Clock-In Dispatch
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time shift tracking, unit status codes, break timer, and weekly quota progress
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/epcr">
            <Button variant="outline" size="sm" icon={<FileHeart className="w-3.5 h-3.5" />}>
              Log ePCR Call
            </Button>
          </Link>
          {isOnDuty ? (
            <Badge variant={isOnBreak ? 'warning' : 'active'} dot className="px-2.5 py-1">
              {isOnBreak ? 'ON BREAK (10-7)' : `ACTIVE: ${activeSession?.dutyStatusCode || '10-8'}`}
            </Badge>
          ) : (
            <Badge variant="neutral" dot className="px-2.5 py-1">
              STATUS: OFF DUTY
            </Badge>
          )}
        </div>
      </div>

      {/* Pinned Command Announcements / Shift Handover */}
      {pinnedAnnouncements.length > 0 && (
        <div className="space-y-2">
          {pinnedAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className={`p-3.5 rounded-lg border text-xs flex items-start gap-3 ${
                ann.priority === 'urgent'
                  ? 'bg-destructive/10 border-destructive/30 text-foreground'
                  : ann.priority === 'important'
                    ? 'bg-amber-500/10 border-amber-500/30 text-foreground'
                    : 'bg-primary/10 border-primary/25 text-foreground'
              }`}
            >
              <Megaphone className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold">{ann.title}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {ann.category.replace('_', ' ').toUpperCase()}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-0.5">{ann.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Primary Operational Console Card */}
      <Card className="border-border">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Live Dispatch Session
                </span>
                {isOnDuty ? (
                  <Badge variant={isOnBreak ? 'warning' : 'active'} dot>
                    {isOnBreak ? 'ON BREAK' : 'ACTIVE SHIFT'}
                  </Badge>
                ) : (
                  <Badge variant="neutral">OFFLINE</Badge>
                )}
              </div>

              {isOnDuty ? (
                <div className="space-y-1">
                  <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-foreground flex items-baseline gap-3">
                    <span className={isOnBreak ? 'text-amber-400' : 'text-emerald-400'}>{elapsedTime}</span>
                    <span className="text-xs font-mono text-muted-foreground uppercase font-normal">
                      {isOnBreak ? 'PAUSED (BREAK)' : 'NET DUTY TIME'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Clocked in at{' '}
                      <span className="font-mono text-foreground font-medium">
                        {format(new Date(activeSession.clockInAt), 'HH:mm:ss')}
                      </span>
                    </span>
                    {activeSession.unitCallsign && (
                      <span className="inline-flex items-center gap-1 text-foreground font-mono">
                        <Truck className="w-3 h-3 text-primary" /> {activeSession.unitCallsign}
                      </span>
                    )}
                    {activeSession.station && (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <MapPin className="w-3 h-3 text-primary" /> {activeSession.station}
                      </span>
                    )}
                    {activeSession.partnerName && (
                      <span className="text-foreground">• Partner: {activeSession.partnerName}</span>
                    )}
                  </p>
                  {activeSession.notes && (
                    <p className="text-[11px] text-muted-foreground italic">Note: {activeSession.notes}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="text-2xl sm:text-3xl font-semibold font-mono tracking-tight text-muted-foreground">
                    00:00:00
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Ready for duty deployment. Select your unit and station to clock in.
                  </p>
                </div>
              )}
            </div>

            {/* Action Triggers */}
            <div className="shrink-0 flex flex-wrap items-center gap-2">
              {isOnDuty ? (
                <>
                  <Button
                    variant="outline"
                    size="default"
                    onClick={() => {
                      setUnitCallsign(activeSession?.unitCallsign || '');
                      setStation(activeSession?.station || '');
                      setPartnerName(activeSession?.partnerName || '');
                      setEditUnitModalOpen(true);
                    }}
                    icon={<Truck className="w-4 h-4" />}
                  >
                    Edit Unit
                  </Button>
                  <Button
                    variant="outline"
                    size="default"
                    isLoading={updateShiftMutation.isPending}
                    onClick={() =>
                      updateShiftMutation.mutate({
                        breakAction: isOnBreak ? 'end' : 'start',
                      })
                    }
                    icon={<Coffee className="w-4 h-4" />}
                  >
                    {isOnBreak ? 'Resume Duty' : 'Take Break (10-7)'}
                  </Button>
                  <Button
                    onClick={() => {
                      setActionError(null);
                      setNotes('');
                      setClockOutModalOpen(true);
                    }}
                    variant="destructive"
                    size="default"
                    icon={<StopCircle className="w-4 h-4" />}
                    className="font-medium px-5"
                  >
                    Clock Out
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => {
                    setActionError(null);
                    setNotes('');
                    setUnitCallsign((prev) => prev || config?.units?.[0] || '');
                    setStation((prev) => prev || config?.stations?.[0] || '');
                    setClockInModalOpen(true);
                  }}
                  variant="default"
                  size="default"
                  icon={<PlayCircle className="w-4 h-4" />}
                  className="w-full sm:w-auto font-medium px-5"
                >
                  Clock In for Duty
                </Button>
              )}
            </div>
          </div>

          {/* Live 10-Code & Unit Switcher while on duty */}
          {isOnDuty && (
            <div className="pt-4 border-t border-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase mr-1">
                  Radio Status:
                </span>
                {TEN_CODE_OPTIONS.map((item) => (
                  <button
                    key={item.code}
                    disabled={isOnBreak || updateShiftMutation.isPending}
                    title={isOnBreak ? 'Resume duty from break to change 10-code' : item.label}
                    onClick={() => updateShiftMutation.mutate({ dutyStatusCode: item.code })}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                      activeSession?.dutyStatusCode === item.code
                        ? 'bg-primary text-primary-foreground border-primary font-semibold'
                        : 'bg-muted/40 text-muted-foreground border-border hover:text-foreground'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {item.label}
                  </button>
                ))}
                {isOnBreak && (
                  <span className="text-[11px] text-amber-400 ml-1">
                    Resume from break to switch 10-codes
                  </span>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weekly Quota Progress Bar */}
      <Card>
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-foreground flex items-center gap-2">
              Weekly Duty Quota Progress
              {summary?.isOnLoa ? (
                <Badge variant="info" className="text-[10px]">ON APPROVED LOA (EXEMPT)</Badge>
              ) : weeklyHours >= quotaHours ? (
                <Badge variant="success" className="text-[10px]">QUOTA MET</Badge>
              ) : (
                <Badge variant="warning" className="text-[10px]">IN PROGRESS</Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {weeklyHours.toFixed(1)}h logged out of {quotaHours}h weekly target • {summary?.epcrCountAllTime ?? 0} total ePCR reports logged
            </p>
          </div>
          <div className="w-full sm:w-64 space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
              <span>{weeklyHours.toFixed(1)}h</span>
              <span>{quotaPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-secondary overflow-hidden border border-border/50">
              <div
                className={`h-full transition-all ${
                  summary?.isOnLoa || weeklyHours >= quotaHours ? 'bg-emerald-400' : 'bg-primary'
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Duty Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          title="Today's Hours"
          value={formatHours(summary?.todayMinutes)}
          subtitle="Midnight split allocated today"
          icon={<Clock className="w-3.5 h-3.5" />}
          variant="default"
        />

        <StatCard
          title="Current Week"
          value={formatHours(summary?.currentWeekMinutes)}
          subtitle="Monday 00:00 to current"
          icon={<Calendar className="w-3.5 h-3.5" />}
          variant="success"
        />

        <StatCard
          title="Previous Week"
          value={formatHours(summary?.previousWeekMinutes)}
          subtitle="Full 7-day reporting cycle"
          icon={<TrendingUp className="w-3.5 h-3.5" />}
          variant="default"
        />

        <StatCard
          title="Career Lifetime"
          value={formatHours(summary?.lifetimeCompletedMinutes)}
          subtitle={`${summary?.completedSessionsCount || 0} completed shifts`}
          icon={<Award className="w-3.5 h-3.5" />}
          variant="default"
        />
      </div>

      {/* Recent Duty Shifts Table */}
      <Card>
        <CardHeader className="py-4 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-muted-foreground" />
              Recent Duty Shifts
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Showing recent attendance logs for your active account
            </CardDescription>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {attendanceData?.recentSessions?.length || 0} RECORDS
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead>Shift Date</TableHead>
                <TableHead>Unit / Station</TableHead>
                <TableHead>Clock In</TableHead>
                <TableHead>Clock Out</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingAttendance ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                    Loading shift records...
                  </TableCell>
                </TableRow>
              ) : !attendanceData?.recentSessions || attendanceData.recentSessions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                    No recorded duty sessions found. Clock in to begin logging hours.
                  </TableCell>
                </TableRow>
              ) : (
                attendanceData.recentSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="text-xs text-foreground font-medium">
                      {format(new Date(session.clockInAt), 'yyyy-MM-dd')}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div className="font-mono text-foreground">{session.unitCallsign || '—'}</div>
                      <div className="text-[10px] truncate max-w-[160px]">{session.station || ''}</div>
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
                        <Badge variant="active" dot>
                          IN PROGRESS
                        </Badge>
                      ) : session.forcedClockOutBy ? (
                        <Badge variant="warning">FORCED OUT</Badge>
                      ) : (
                        <Badge variant="neutral">COMPLETED</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Clock In Confirmation Modal */}
      <Modal
        isOpen={clockInModalOpen}
        onClose={() => setClockInModalOpen(false)}
        title="Confirm Duty Clock-In"
        description="Assign your unit, hospital station, and initial radio status."
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="block font-medium text-foreground">Unit / Callsign</label>
              <select
                value={unitCallsign}
                onChange={(e) => setUnitCallsign(e.target.value)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
              >
                <option value="">Unassigned</option>
                {(config?.units || ['Rescue-1', 'Rescue-2', 'Medic-10', 'MedEvac-1']).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-foreground">Hospital / Station</label>
              <select
                value={station}
                onChange={(e) => setStation(e.target.value)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
              >
                <option value="">General Patrol</option>
                {(config?.stations || ['Pillbox Hill Medical Center', 'Sandy Shores Medical Center']).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-foreground">Partner (Optional)</label>
              <Input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="e.g. Medic Davis"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-foreground">Initial 10-Code</label>
              <select
                value={dutyStatusCode}
                onChange={(e) => setDutyStatusCode(e.target.value as DutyStatusCode)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
              >
                {TEN_CODE_OPTIONS.filter((c) => c.code !== '10-7').map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">Optional Shift Notes</label>
            <Input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Air rescue standby or cadet ride-along"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setClockInModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              isLoading={clockInMutation.isPending}
              onClick={() =>
                clockInMutation.mutate({
                  notes: notes || undefined,
                  unitCallsign: unitCallsign || undefined,
                  station: station || undefined,
                  partnerName: partnerName || undefined,
                  dutyStatusCode,
                })
              }
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              Confirm Clock In
            </Button>
          </div>
        </div>
      </Modal>

      {/* Clock Out Confirmation Modal */}
      <Modal
        isOpen={clockOutModalOpen}
        onClose={() => setClockOutModalOpen(false)}
        title="Confirm Duty Clock-Out"
        description="Concluding active attendance session. Duration will be finalized on the server."
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="p-3 rounded-md bg-muted/50 border border-border text-xs text-foreground flex items-center justify-between">
            <span className="text-muted-foreground">Net shift duration:</span>
            <span className="font-mono font-semibold text-emerald-400">{elapsedTime}</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Optional Shift Wrap-Up Notes
            </label>
            <Input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Handover completed to Rescue-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setClockOutModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              isLoading={clockOutMutation.isPending}
              onClick={() => clockOutMutation.mutate(notes)}
              icon={<StopCircle className="w-4 h-4" />}
            >
              Confirm Clock Out
            </Button>
          </div>
        </div>
      </Modal>

      {/* Mid-Shift Unit / Station Update Modal */}
      <Modal
        isOpen={editUnitModalOpen}
        onClose={() => setEditUnitModalOpen(false)}
        title="Update Active Unit Assignment"
        description="Change your ambulance callsign, assigned hospital, or riding partner mid-shift."
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="block font-medium text-foreground">Unit / Callsign</label>
            <select
              value={unitCallsign}
              onChange={(e) => setUnitCallsign(e.target.value)}
              className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
            >
              <option value="">Unassigned</option>
              {(config?.units || ['Rescue-1', 'Rescue-2', 'Medic-10', 'MedEvac-1']).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-foreground">Hospital / Station</label>
            <select
              value={station}
              onChange={(e) => setStation(e.target.value)}
              className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
            >
              <option value="">General Patrol</option>
              {(config?.stations || ['Pillbox Hill Medical Center', 'Sandy Shores Medical Center']).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-foreground">Partner (Optional)</label>
            <Input
              type="text"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              placeholder="e.g. Medic Davis"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setEditUnitModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              isLoading={updateShiftMutation.isPending}
              onClick={() =>
                updateShiftMutation.mutate({
                  unitCallsign: unitCallsign || null,
                  station: station || null,
                  partnerName: partnerName || null,
                })
              }
            >
              Save Assignment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
