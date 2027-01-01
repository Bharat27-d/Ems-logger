import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  PlayCircle,
  StopCircle,
  Calendar,
  History,
  Award,
  AlertCircle,
  Coffee,
  Megaphone,
  FileHeart,
  Truck,
  MapPin,
  Radio,
  Users,
  CalendarOff,
  FileEdit,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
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
  ActiveRosterEntry,
  EpcrOutcome,
} from '@ems/shared';
import { format } from 'date-fns';

interface MemberSummaryExtended extends MemberAttendanceStats {
  weeklyQuotaHours?: number;
  isOnLoa?: boolean;
  epcrCountAllTime?: number;
}

const TEN_CODE_OPTIONS: { code: DutyStatusCode; short: string; label: string }[] = [
  { code: '10-8', short: '10-8', label: 'Available' },
  { code: '10-97', short: '10-97', label: 'En Route' },
  { code: '10-23', short: '10-23', label: 'On Scene' },
  { code: '10-15', short: '10-15', label: 'Transporting' },
  { code: '10-7', short: '10-7', label: 'Break / OOS' },
];

export const MemberDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [elapsedTime, setElapsedTime] = useState<string>('00:00:00');
  const [clockOutModalOpen, setClockOutModalOpen] = useState(false);
  const [editUnitModalOpen, setEditUnitModalOpen] = useState(false);
  const [quickEpcrOpen, setQuickEpcrOpen] = useState(false);

  // Smart remembered defaults for 1-click clock-in
  const [unitCallsign, setUnitCallsign] = useState(
    () => localStorage.getItem('ems_last_unit') || ''
  );
  const [station, setStation] = useState(
    () => localStorage.getItem('ems_last_station') || ''
  );
  const [partnerName, setPartnerName] = useState(
    () => localStorage.getItem('ems_last_partner') || ''
  );
  const [dutyStatusCode, setDutyStatusCode] = useState<DutyStatusCode>('10-8');
  const [shiftNotes, setShiftNotes] = useState('');
  const [clockOutNotes, setClockOutNotes] = useState('');

  // Quick ePCR modal state
  const [patientName, setPatientName] = useState('');
  const [incidentLocation, setIncidentLocation] = useState('');
  const [incidentType, setIncidentType] = useState('MVA / Traffic Collision');
  const [injuries, setInjuries] = useState('');
  const [treatmentGiven, setTreatmentGiven] = useState('');
  const [outcome, setOutcome] = useState<EpcrOutcome>('transported');
  const [billingAmount, setBillingAmount] = useState('750');
  const [epcrError, setEpcrError] = useState<string | null>(null);

  const { data: config } = useQuery<{
    stations: string[];
    units: string[];
  }>({
    queryKey: ['operations-config'],
    queryFn: () => api.get('/operations/config'),
  });

  // Pre-fill defaults once config arrives if empty
  useEffect(() => {
    if (!config) return;
    if (!unitCallsign && config.units?.length) {
      setUnitCallsign(config.units[0]!);
    }
    if (!station && config.stations?.length) {
      setStation(config.stations[0]!);
    }
  }, [config, unitCallsign, station]);

  const { data: announcements } = useQuery<DepartmentAnnouncement[]>({
    queryKey: ['announcements'],
    queryFn: () => api.get('/operations/announcements'),
  });

  const { data: activeRoster } = useQuery<ActiveRosterEntry[]>({
    queryKey: ['active-duty-roster'],
    queryFn: () => api.get('/attendance/active-roster'),
    refetchInterval: 15000,
  });

  const { data: attendanceData, isLoading: loadingAttendance } = useQuery<{
    activeSession: AttendanceSession | null;
    recentSessions: AttendanceSession[];
  }>({
    queryKey: ['my-attendance'],
    queryFn: () => api.get('/attendance/me'),
    refetchInterval: 10000,
  });

  const { data: summary } = useQuery<MemberSummaryExtended>({
    queryKey: ['my-attendance-summary'],
    queryFn: () => api.get('/attendance/me/summary'),
  });

  const activeSession = attendanceData?.activeSession;
  const isOnDuty = !!activeSession;
  const isOnBreak = !!activeSession?.breakStartedAt;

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
    onSuccess: (_data, vars) => {
      localStorage.setItem('ems_last_unit', vars.unitCallsign || '');
      localStorage.setItem('ems_last_station', vars.station || '');
      localStorage.setItem('ems_last_partner', vars.partnerName || '');
      setShiftNotes('');
      toast.success('On Duty', `${vars.unitCallsign || 'Shift'} started. Timer is running.`);
      invalidateAttendance();
    },
    onError: (err: any) => {
      toast.error('Clock-In Failed', err.message || 'Could not start shift');
    },
  });

  const updateShiftMutation = useMutation({
    mutationFn: (payload: any) => api.patch('/attendance/active', payload),
    onSuccess: () => {
      setEditUnitModalOpen(false);
      toast.success('Shift Updated', 'Unit / radio status updated.');
      invalidateAttendance();
    },
    onError: (err: any) => {
      toast.error('Update Failed', err.message || 'Could not update shift status');
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: (notesText?: string) => api.post('/attendance/clock-out', { notes: notesText }),
    onSuccess: () => {
      setClockOutModalOpen(false);
      setClockOutNotes('');
      toast.info('Shift Concluded', 'Duty hours recorded and finalized.');
      invalidateAttendance();
    },
    onError: (err: any) => {
      toast.error('Clock-Out Failed', err.message || 'Could not clock out');
    },
  });

  const quickEpcrMutation = useMutation({
    mutationFn: (payload: any) => api.post('/epcr', payload),
    onSuccess: () => {
      setQuickEpcrOpen(false);
      setPatientName('');
      setIncidentLocation('');
      setInjuries('');
      setTreatmentGiven('');
      setEpcrError(null);
      toast.success('ePCR Logged', 'Patient Care Report saved.');
      queryClient.invalidateQueries({ queryKey: ['epcr-reports'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    },
    onError: (err: any) => setEpcrError(err.message || 'Failed to log ePCR'),
  });

  const formatHours = (mins: number | undefined) => {
    if (!mins) return '0.0h';
    return `${(mins / 60).toFixed(1)}h`;
  };

  const weeklyHours = (summary?.currentWeekMinutes || 0) / 60;
  const quotaHours = summary?.weeklyQuotaHours ?? 6;
  const quotaPct = quotaHours > 0 ? Math.min(100, Math.round((weeklyHours / quotaHours) * 100)) : 100;
  const visibleNotices = (announcements || []).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Welcome back, {user?.displayName?.split(' ')[0] || 'Medic'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-foreground font-medium">{user?.emsId || 'PENDING ID'}</span>
            {user?.emsRank && <span>• {user.emsRank}</span>}
            <span>• {activeRoster?.length ?? 0} medic(s) currently on duty</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEpcrError(null);
              setQuickEpcrOpen(true);
            }}
            icon={<FileHeart className="w-3.5 h-3.5 text-rose-400" />}
          >
            Quick Log ePCR
          </Button>
          <Link to="/loa">
            <Button variant="outline" size="sm" icon={<CalendarOff className="w-3.5 h-3.5 text-sky-400" />}>
              Request LOA
            </Button>
          </Link>
        </div>
      </div>

      {/* HERO SHIFT COMMAND CONSOLE */}
      <Card
        className={
          isOnDuty
            ? isOnBreak
              ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/5 via-card to-card'
              : 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/5 via-card to-card'
            : 'border-border'
        }
      >
        <CardContent className="p-5 sm:p-6">
          {isOnDuty ? (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={isOnBreak ? 'warning' : 'active'} dot>
                      {isOnBreak ? 'ON BREAK (10-7)' : 'SHIFT ACTIVE'}
                    </Badge>
                    {activeSession.unitCallsign && (
                      <Badge variant="outline" className="font-mono gap-1">
                        <Truck className="w-3 h-3 text-primary" /> {activeSession.unitCallsign}
                      </Badge>
                    )}
                    {activeSession.station && (
                      <Badge variant="outline" className="gap-1">
                        <MapPin className="w-3 h-3 text-primary" /> {activeSession.station}
                      </Badge>
                    )}
                    {activeSession.partnerName && (
                      <Badge variant="outline" className="gap-1">
                        <Users className="w-3 h-3 text-sky-400" /> {activeSession.partnerName}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-baseline gap-3">
                    <span
                      className={`text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight ${
                        isOnBreak ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {elapsedTime}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground uppercase">
                      {isOnBreak ? 'Break Paused' : 'Net Shift Time'}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Started at{' '}
                    <span className="font-mono text-foreground">
                      {format(new Date(activeSession.clockInAt), 'HH:mm:ss')}
                    </span>
                    {activeSession.notes ? ` • "${activeSession.notes}"` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                    Switch Unit
                  </Button>
                  <Button
                    variant="outline"
                    size="default"
                    isLoading={updateShiftMutation.isPending}
                    onClick={() =>
                      updateShiftMutation.mutate({ breakAction: isOnBreak ? 'end' : 'start' })
                    }
                    icon={<Coffee className="w-4 h-4 text-amber-400" />}
                  >
                    {isOnBreak ? 'Resume Duty' : 'Break (10-7)'}
                  </Button>
                  <Button
                    variant="destructive"
                    size="default"
                    onClick={() => {
                      setClockOutNotes('');
                      setClockOutModalOpen(true);
                    }}
                    icon={<StopCircle className="w-4 h-4" />}
                    className="px-5 font-semibold"
                  >
                    End Shift
                  </Button>
                </div>
              </div>

              {/* 1-Click 10-Code Status Bar */}
              <div className="pt-4 border-t border-border/60 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mr-1">
                  Radio 10-Code:
                </span>
                {TEN_CODE_OPTIONS.map((item) => {
                  const selected = activeSession?.dutyStatusCode === item.code;
                  return (
                    <button
                      key={item.code}
                      disabled={isOnBreak || updateShiftMutation.isPending}
                      onClick={() => updateShiftMutation.mutate({ dutyStatusCode: item.code })}
                      className={`px-3 py-1.5 rounded-lg text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                        selected
                          ? 'bg-primary text-primary-foreground border-primary font-semibold shadow-xs'
                          : 'bg-background/60 text-muted-foreground border-border hover:text-foreground hover:border-border/80'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      <span className="font-mono font-bold">{item.short}</span>
                      <span className="hidden sm:inline opacity-90">{item.label}</span>
                    </button>
                  );
                })}
                {isOnBreak && (
                  <span className="text-[11px] text-amber-400 ml-1">
                    Resume from break to change 10-code
                  </span>
                )}
              </div>
            </div>
          ) : (
            /* 1-CLICK INLINE CLOCK-IN BAR (NO MODAL REQUIRED) */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral" dot>
                      STANDBY • OFF DUTY
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Your last unit & station are pre-selected
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div className="space-y-1 text-xs">
                  <label className="font-medium text-muted-foreground block">Unit / Callsign</label>
                  <select
                    value={unitCallsign}
                    onChange={(e) => setUnitCallsign(e.target.value)}
                    className="w-full h-9 px-2.5 bg-background/70 border border-input rounded-md text-xs text-foreground"
                  >
                    <option value="">Unassigned</option>
                    {(config?.units || ['Rescue-1', 'Rescue-2', 'Medic-10', 'MedEvac-1']).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="font-medium text-muted-foreground block">Hospital / Station</label>
                  <select
                    value={station}
                    onChange={(e) => setStation(e.target.value)}
                    className="w-full h-9 px-2.5 bg-background/70 border border-input rounded-md text-xs text-foreground"
                  >
                    <option value="">General Patrol</option>
                    {(config?.stations || ['Pillbox Hill Medical Center', 'Sandy Shores Medical Center']).map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="font-medium text-muted-foreground block">Partner (Optional)</label>
                  <Input
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder="Riding with..."
                  />
                </div>

                <div className="space-y-1 text-xs">
                  <label className="font-medium text-muted-foreground block">Shift Note (Optional)</label>
                  <Input
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    placeholder="Air standby, FTO, etc."
                  />
                </div>

                <Button
                  variant="default"
                  size="default"
                  isLoading={clockInMutation.isPending}
                  onClick={() =>
                    clockInMutation.mutate({
                      unitCallsign: unitCallsign || undefined,
                      station: station || undefined,
                      partnerName: partnerName || undefined,
                      notes: shiftNotes || undefined,
                      dutyStatusCode,
                    })
                  }
                  icon={<PlayCircle className="w-4 h-4" />}
                  className="w-full font-semibold shadow-sm"
                >
                  Start Shift
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* MAIN 2-COLUMN CONVENIENT WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: On-Duty Units + Recent Shifts */}
        <div className="lg:col-span-2 space-y-6">
          {/* Who's On Duty Right Now */}
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <CardTitle className="text-sm font-semibold">
                  Units Currently On Duty ({activeRoster?.length ?? 0})
                </CardTitle>
              </div>
              <Link
                to="/active-roster"
                className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
              >
                Full Roster <ArrowRight className="w-3 h-3" />
              </Link>
            </CardHeader>

            <CardContent className="p-4">
              {!activeRoster || activeRoster.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No units currently on duty. Start your shift above to go live!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeRoster.slice(0, 6).map((unit) => (
                    <div
                      key={unit.uid}
                      className="p-3 rounded-lg border border-border/70 bg-muted/25 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {unit.discordAvatarUrl ? (
                          <img
                            src={unit.discordAvatarUrl}
                            alt={unit.displayName}
                            className="w-8 h-8 rounded-full border border-border object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-[10px] shrink-0">
                            {unit.displayName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">
                            {unit.displayName}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            <span className="font-mono text-foreground">
                              {unit.unitCallsign || 'Patrol'}
                            </span>
                            {unit.station ? ` • ${unit.station.split(' ')[0]}` : ''}
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={unit.isOnBreak ? 'warning' : 'active'}
                        className="font-mono text-[10px] shrink-0"
                      >
                        {unit.dutyStatusCode}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Shifts Table */}
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <History className="w-4 h-4 text-muted-foreground" />
                  My Recent Shifts
                </CardTitle>
                <CardDescription className="text-xs">
                  Forgot a shift? Report it directly from My Shifts
                </CardDescription>
              </div>
              <Link
                to="/attendance-records"
                className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
              >
                All Shifts & Missed <ArrowRight className="w-3 h-3" />
              </Link>
            </CardHeader>

            <CardContent className="p-0">
              <Table className="border-0 rounded-none">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Unit & Station</TableHead>
                    <TableHead>In → Out</TableHead>
                    <TableHead>Net Time</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingAttendance ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                        Loading shifts...
                      </TableCell>
                    </TableRow>
                  ) : !attendanceData?.recentSessions?.length ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                        No shifts logged yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    attendanceData.recentSessions.slice(0, 6).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="text-xs font-medium">
                          {format(new Date(s.clockInAt), 'dd MMM')}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-mono text-foreground">{s.unitCallsign || '—'}</div>
                          <div className="text-[10px] text-muted-foreground truncate max-w-[140px]">
                            {s.station || ''}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {format(new Date(s.clockInAt), 'HH:mm')} →{' '}
                          {s.clockOutAt ? format(new Date(s.clockOutAt), 'HH:mm') : 'Live'}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-semibold text-foreground">
                          {s.durationSeconds !== null
                            ? `${(s.durationSeconds / 3600).toFixed(2)}h`
                            : 'Active'}
                        </TableCell>
                        <TableCell className="text-right">
                          {s.status === 'in_progress' ? (
                            <Badge variant="active" dot className="text-[10px]">
                              LIVE
                            </Badge>
                          ) : s.forcedClockOutBy ? (
                            <Badge variant="warning" className="text-[10px]">
                              FORCED
                            </Badge>
                          ) : (
                            <Badge variant="neutral" className="text-[10px]">
                              DONE
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Weekly Quota, Stats & Command Notices */}
        <div className="space-y-6">
          {/* Weekly Quota + Compact Stats */}
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-border/60">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  Weekly Quota & Stats
                </CardTitle>
                {summary?.isOnLoa ? (
                  <Badge variant="info" className="text-[10px]">ON LOA</Badge>
                ) : weeklyHours >= quotaHours ? (
                  <Badge variant="success" className="text-[10px]">MET</Badge>
                ) : (
                  <Badge variant="warning" className="text-[10px]">IN PROGRESS</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-mono font-bold text-lg text-foreground tabular-nums">
                    {weeklyHours.toFixed(1)}h{' '}
                    <span className="text-xs font-normal text-muted-foreground">/ {quotaHours}h</span>
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">{quotaPct}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-secondary overflow-hidden border border-border/50">
                  <div
                    className={`h-full transition-all ${
                      summary?.isOnLoa || weeklyHours >= quotaHours ? 'bg-emerald-400' : 'bg-primary'
                    }`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-border/60 text-xs">
                <div className="p-2.5 rounded-lg bg-muted/35 border border-border/60">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Today</div>
                  <div className="font-mono font-bold text-sm text-foreground mt-0.5 tabular-nums">
                    {formatHours(summary?.todayMinutes)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/35 border border-border/60">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Last Week</div>
                  <div className="font-mono font-bold text-sm text-foreground mt-0.5 tabular-nums">
                    {formatHours(summary?.previousWeekMinutes)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/35 border border-border/60">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Lifetime</div>
                  <div className="font-mono font-bold text-sm text-foreground mt-0.5 tabular-nums">
                    {formatHours(summary?.lifetimeCompletedMinutes)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/35 border border-border/60">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">ePCR Calls</div>
                  <div className="font-mono font-bold text-sm text-emerald-400 mt-0.5 tabular-nums">
                    {summary?.epcrCountAllTime ?? 0}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Command Notices & Shift Handover */}
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-border/60">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-primary" />
                Department Bulletins
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2.5">
              {visibleNotices.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No active command notices or shift handovers.
                </div>
              ) : (
                visibleNotices.map((ann) => (
                  <div
                    key={ann.id}
                    className={`p-3 rounded-lg border text-xs space-y-1 ${
                      ann.priority === 'urgent'
                        ? 'bg-destructive/10 border-destructive/30'
                        : ann.priority === 'important'
                          ? 'bg-amber-500/10 border-amber-500/30'
                          : 'bg-muted/30 border-border/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{ann.title}</span>
                      <Badge variant="outline" className="text-[9px] shrink-0">
                        {ann.category.replace('_', ' ').toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground leading-relaxed">{ann.content}</p>
                  </div>
                ))
              )}

              <div className="pt-2 border-t border-border/60 grid grid-cols-2 gap-2">
                <Link to="/attendance-records">
                  <Button variant="outline" size="sm" className="w-full text-xs" icon={<FileEdit className="w-3.5 h-3.5" />}>
                    Missed Shift
                  </Button>
                </Link>
                <Link to="/profile">
                  <Button variant="outline" size="sm" className="w-full text-xs" icon={<Award className="w-3.5 h-3.5" />}>
                    My Record
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Clock Out Confirmation Modal */}
      <Modal
        isOpen={clockOutModalOpen}
        onClose={() => setClockOutModalOpen(false)}
        title="End Active Duty Shift"
        description="Confirm wrap-up to finalize and log your net shift duration."
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-lg bg-muted/50 border border-border text-xs flex items-center justify-between">
            <span className="text-muted-foreground">Net Shift Duration:</span>
            <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">{elapsedTime}</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Optional Handover / Wrap-Up Notes
            </label>
            <Input
              type="text"
              value={clockOutNotes}
              onChange={(e) => setClockOutNotes(e.target.value)}
              placeholder="e.g. Rescue-1 parked at Pillbox, restocked"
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
              onClick={() => clockOutMutation.mutate(clockOutNotes)}
              icon={<StopCircle className="w-4 h-4" />}
            >
              Confirm Clock Out
            </Button>
          </div>
        </div>
      </Modal>

      {/* Mid-Shift Unit Switch Modal */}
      <Modal
        isOpen={editUnitModalOpen}
        onClose={() => setEditUnitModalOpen(false)}
        title="Switch Active Unit / Hospital"
        description="Update your unit assignment mid-shift without interrupting your timer."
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
            <label className="block font-medium text-foreground">Partner</label>
            <Input value={partnerName} onChange={(e) => setPartnerName(e.target.value)} placeholder="Partner name" />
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
              Update Assignment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quick ePCR Call Log Modal right from Duty Station */}
      <Modal
        isOpen={quickEpcrOpen}
        onClose={() => setQuickEpcrOpen(false)}
        title="Quick Log Patient Care Report (ePCR)"
        description="Log a medical call right from your Duty Station."
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            quickEpcrMutation.mutate({
              patientName,
              location: incidentLocation,
              incidentType,
              injuries,
              treatmentGiven,
              outcome,
              hospital: outcome === 'treated_on_scene' || outcome === 'refused_care' ? null : station || null,
              partnerName: partnerName || activeSession?.partnerName || null,
              billingAmount: Number(billingAmount || 0),
            });
          }}
          className="space-y-3.5 text-xs"
        >
          {epcrError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{epcrError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium block">Patient Name *</label>
              <Input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="John Doe" required />
            </div>
            <div className="space-y-1">
              <label className="font-medium block">Location *</label>
              <Input value={incidentLocation} onChange={(e) => setIncidentLocation(e.target.value)} placeholder="Legion Square" required />
            </div>
            <div className="space-y-1">
              <label className="font-medium block">Incident Type *</label>
              <select
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md"
              >
                <option value="MVA / Traffic Collision">MVA / Traffic Collision</option>
                <option value="GSW / Shooting">GSW / Shooting</option>
                <option value="Fall / Blunt Trauma">Fall / Blunt Trauma</option>
                <option value="Cardiac / Respiratory">Cardiac / Respiratory</option>
                <option value="Overdose / Poisoning">Overdose / Poisoning</option>
                <option value="Other Medical">Other Medical</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium block">Outcome & Billing ($)</label>
              <div className="flex gap-2">
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value as EpcrOutcome)}
                  className="flex-1 px-2 py-2 bg-background border border-input rounded-md"
                >
                  <option value="treated_on_scene">Treated</option>
                  <option value="transported">Transported</option>
                  <option value="icu_admitted">ICU</option>
                  <option value="doa">DOA</option>
                </select>
                <Input
                  type="number"
                  min={0}
                  value={billingAmount}
                  onChange={(e) => setBillingAmount(e.target.value)}
                  className="w-24 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-medium block">Injuries *</label>
            <Input value={injuries} onChange={(e) => setInjuries(e.target.value)} placeholder="e.g. GSW left arm, shock" required />
          </div>

          <div className="space-y-1">
            <label className="font-medium block">Treatments Administered *</label>
            <Input value={treatmentGiven} onChange={(e) => setTreatmentGiven(e.target.value)} placeholder="e.g. Bandaged, IV fluids, transported" required />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setQuickEpcrOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" size="sm" isLoading={quickEpcrMutation.isPending} icon={<CheckCircle2 className="w-4 h-4" />}>
              Submit ePCR
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
