import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  PlayCircle,
  StopCircle,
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
  TrendingUp,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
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
import {
  QuotaDonutRing,
  InteractiveBarChart,
  BarChartDatum,
} from '../../components/charts/DashboardCharts';
import {
  AttendanceSession,
  MemberAttendanceStats,
  DutyStatusCode,
  DepartmentAnnouncement,
  ActiveRosterEntry,
  PatientCareReport,
  EpcrOutcome,
} from '@ems/shared';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';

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

  // Remembered last-shift values
  const [unitCallsign, setUnitCallsign] = useState(
    () => localStorage.getItem('ems_last_unit') || ''
  );
  const [station, setStation] = useState(
    () => localStorage.getItem('ems_last_station') || ''
  );
  const [partnerName, setPartnerName] = useState(
    () => localStorage.getItem('ems_last_partner') || ''
  );
  const [dutyStatusCode] = useState<DutyStatusCode>('10-8');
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

  const { data: myRecordsData } = useQuery<{ records: AttendanceSession[] }>({
    queryKey: ['my-dashboard-7d-records', user?.uid],
    queryFn: () => api.get(`/attendance/records?memberUid=${user?.uid}&limit=100`),
    enabled: !!user?.uid,
  });

  const { data: myEpcrs } = useQuery<PatientCareReport[]>({
    queryKey: ['epcr-reports', 'mine', 'dashboard'],
    queryFn: () => api.get('/epcr?scope=mine&limit=100'),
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

  // Build 7-day personal duty bar chart from user's sessions
  const last7DaysChart: BarChartDatum[] = useMemo(() => {
    const sessions = myRecordsData?.records || attendanceData?.recentSessions || [];
    const days: BarChartDatum[] = [];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const target = subDays(now, i);
      const dStart = startOfDay(target).getTime();
      const dEnd = endOfDay(target).getTime();
      let totalSec = 0;

      for (const s of sessions) {
        const sStart = new Date(s.clockInAt).getTime();
        const sEnd = s.clockOutAt ? new Date(s.clockOutAt).getTime() : Date.now();
        if (sEnd <= dStart || sStart >= dEnd) continue;
        const overlapStart = Math.max(sStart, dStart);
        const overlapEnd = Math.min(sEnd, dEnd);
        if (overlapEnd > overlapStart) {
          totalSec += (overlapEnd - overlapStart) / 1000;
        }
      }

      const hours = Number((totalSec / 3600).toFixed(1));
      days.push({
        label: format(target, 'EEE'),
        value: hours,
        tooltip: `${format(target, 'dd MMM')}: ${hours}h`,
      });
    }
    return days;
  }, [myRecordsData, attendanceData]);

  const invalidateAttendance = () => {
    queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
    queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
    queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    queryClient.invalidateQueries({ queryKey: ['my-dashboard-7d-records'] });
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

  const epcrStats = useMemo(() => {
    const list = myEpcrs || [];
    const total = list.length;
    const transports = list.filter((r) => r.outcome === 'transported' || r.outcome === 'icu_admitted').length;
    const treated = list.filter((r) => r.outcome === 'treated_on_scene').length;
    const billing = list.reduce((sum, r) => sum + (r.billingAmount || 0), 0);
    return { total, transports, treated, billing };
  }, [myEpcrs]);

  const availableUnitsCount = (activeRoster || []).filter((u) => u.dutyStatusCode === '10-8').length;

  return (
    <div className="space-y-5">
      {/* Top Dashboard Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            EMS Operations Dashboard
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2">
            <span>{user?.displayName}</span>
            <span className="font-mono text-foreground">{user?.emsId || 'PENDING'}</span>
            {user?.emsRank && <span>• {user.emsRank}</span>}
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
            Log ePCR
          </Button>
          <Link to="/loa">
            <Button variant="outline" size="sm" icon={<CalendarOff className="w-3.5 h-3.5 text-sky-400" />}>
              Request LOA
            </Button>
          </Link>
          <Link to="/attendance-records">
            <Button variant="outline" size="sm" icon={<FileEdit className="w-3.5 h-3.5 text-amber-400" />}>
              Missed Shift
            </Button>
          </Link>
        </div>
      </div>

      {/* ROW 1: 4 VISUAL KPI TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Shift Status */}
        <Card
          className={
            isOnDuty
              ? isOnBreak
                ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-card to-card'
                : 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-card to-card'
              : ''
          }
        >
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Duty Status
              </div>
              <div
                className={`text-2xl font-bold font-mono tabular-nums ${
                  isOnDuty ? (isOnBreak ? 'text-amber-400' : 'text-emerald-400') : 'text-muted-foreground'
                }`}
              >
                {elapsedTime}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {isOnDuty
                  ? `${activeSession?.unitCallsign || 'Active'} • ${activeSession?.dutyStatusCode || '10-8'}`
                  : 'Ready to clock in'}
              </div>
            </div>
            <div
              className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                isOnDuty
                  ? isOnBreak
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-muted/50 border-border text-muted-foreground'
              }`}
            >
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* KPI 2: Weekly Quota Ring */}
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                Weekly Quota
                {summary?.isOnLoa && (
                  <Badge variant="info" className="text-[9px] px-1 py-0">
                    LOA
                  </Badge>
                )}
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
                {weeklyHours.toFixed(1)}h{' '}
                <span className="text-xs font-normal text-muted-foreground">/ {quotaHours}h</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Today: <span className="font-mono text-foreground">{formatHours(summary?.todayMinutes)}</span>
              </div>
            </div>
            <QuotaDonutRing
              percentage={quotaPct}
              size={60}
              strokeWidth={6}
              colorClass={summary?.isOnLoa || weeklyHours >= quotaHours ? 'text-emerald-400' : 'text-primary'}
              label={`${quotaPct}%`}
            />
          </CardContent>
        </Card>

        {/* KPI 3: ePCR Calls */}
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Patient Calls (ePCR)
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
                {summary?.epcrCountAllTime ?? epcrStats.total}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {epcrStats.transports} transports • ${epcrStats.billing.toLocaleString()}
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl border bg-rose-500/10 border-rose-500/25 text-rose-400 flex items-center justify-center shrink-0">
              <FileHeart className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* KPI 4: On-Duty Fleet */}
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Department On Duty
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
                {activeRoster?.length ?? 0}{' '}
                <span className="text-xs font-normal text-muted-foreground">units</span>
              </div>
              <div className="text-xs text-muted-foreground">
                <span className="text-emerald-400 font-medium">{availableUnitsCount}</span> available (10-8)
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl border bg-sky-500/10 border-sky-500/25 text-sky-400 flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ROW 2: 12-COLUMN BENTO COCKPIT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 5 Cols: Interactive Shift Cockpit */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Truck className="w-4 h-4 text-primary" />
              Shift Dispatch Control
            </CardTitle>
            <Badge variant={isOnDuty ? (isOnBreak ? 'warning' : 'active') : 'neutral'} dot className="text-[10px]">
              {isOnDuty ? (isOnBreak ? 'BREAK (10-7)' : 'ONLINE') : 'STANDBY'}
            </Badge>
          </CardHeader>

          <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
            {isOnDuty ? (
              <>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-lg bg-muted/35 border border-border/60">
                      <span className="text-[10px] text-muted-foreground uppercase block">Unit</span>
                      <span className="font-mono font-semibold text-foreground">
                        {activeSession.unitCallsign || 'Unassigned'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/35 border border-border/60">
                      <span className="text-[10px] text-muted-foreground uppercase block">Hospital</span>
                      <span className="font-medium text-foreground truncate block">
                        {activeSession.station || 'General Patrol'}
                      </span>
                    </div>
                  </div>

                  {activeSession.partnerName && (
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-sky-400" />
                      Partner: <span className="text-foreground font-medium">{activeSession.partnerName}</span>
                    </div>
                  )}

                  {/* Quick 10-Code Pills */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Radio Status (1-Click)
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {TEN_CODE_OPTIONS.map((item) => {
                        const selected = activeSession?.dutyStatusCode === item.code;
                        return (
                          <button
                            key={item.code}
                            disabled={isOnBreak || updateShiftMutation.isPending}
                            onClick={() => updateShiftMutation.mutate({ dutyStatusCode: item.code })}
                            title={item.label}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-mono border text-center transition-all cursor-pointer ${
                              selected
                                ? 'bg-primary text-primary-foreground border-primary font-bold'
                                : 'bg-muted/40 text-muted-foreground border-border hover:text-foreground'
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                          >
                            {item.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/60">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setUnitCallsign(activeSession?.unitCallsign || '');
                      setStation(activeSession?.station || '');
                      setPartnerName(activeSession?.partnerName || '');
                      setEditUnitModalOpen(true);
                    }}
                    icon={<MapPin className="w-3.5 h-3.5" />}
                  >
                    Unit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={updateShiftMutation.isPending}
                    onClick={() =>
                      updateShiftMutation.mutate({ breakAction: isOnBreak ? 'end' : 'start' })
                    }
                    icon={<Coffee className="w-3.5 h-3.5 text-amber-400" />}
                  >
                    {isOnBreak ? 'Resume' : 'Break'}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setClockOutNotes('');
                      setClockOutModalOpen(true);
                    }}
                    icon={<StopCircle className="w-3.5 h-3.5" />}
                  >
                    End Shift
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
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

                  <div className="space-y-1">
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

                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground block">Partner (Optional)</label>
                    <Input
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Riding with..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground block">Shift Note</label>
                    <Input
                      value={shiftNotes}
                      onChange={(e) => setShiftNotes(e.target.value)}
                      placeholder="Optional note..."
                    />
                  </div>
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
                  className="w-full font-semibold"
                >
                  Clock In & Start Shift
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Middle 4 Cols: 7-Day Personal Duty Chart */}
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              7-Day Duty Hours
            </CardTitle>
            <span className="text-[11px] font-mono text-muted-foreground">
              {formatHours(summary?.last7DaysMinutes)} total
            </span>
          </CardHeader>
          <CardContent className="p-5 flex-1 flex flex-col justify-between">
            <InteractiveBarChart data={last7DaysChart} unitSuffix="h" heightClass="h-44" />
            <div className="grid grid-cols-3 gap-2 pt-3 mt-3 border-t border-border/60 text-center text-xs">
              <div>
                <div className="text-[10px] text-muted-foreground uppercase">Prev Week</div>
                <div className="font-mono font-semibold text-foreground">
                  {formatHours(summary?.previousWeekMinutes)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase">14 Days</div>
                <div className="font-mono font-semibold text-foreground">
                  {formatHours(summary?.last14DaysMinutes)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase">Lifetime</div>
                <div className="font-mono font-semibold text-emerald-400">
                  {formatHours(summary?.lifetimeCompletedMinutes)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right 3 Cols: Live On-Duty Units Feed */}
        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader className="py-3.5 px-4 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Units
            </CardTitle>
            <Link to="/active-roster" className="text-[11px] text-primary hover:underline flex items-center gap-0.5">
              All <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-3.5 flex-1 overflow-y-auto max-h-64 space-y-2">
            {!activeRoster || activeRoster.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                No medics on duty right now.
              </div>
            ) : (
              activeRoster.slice(0, 6).map((unit) => (
                <div
                  key={unit.uid}
                  className="p-2.5 rounded-lg border border-border/70 bg-muted/25 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">{unit.displayName}</div>
                    <div className="text-[10px] font-mono text-muted-foreground truncate">
                      {unit.unitCallsign || 'Patrol'}
                      {unit.station ? ` • ${unit.station.split(' ')[0]}` : ''}
                    </div>
                  </div>
                  <Badge
                    variant={unit.isOnBreak ? 'warning' : 'active'}
                    className="font-mono text-[10px] shrink-0"
                  >
                    {unit.dutyStatusCode}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* ROW 3: RECENT SHIFTS + BULLETINS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Shifts Table (7 cols) */}
        <Card className="lg:col-span-7">
          <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-muted-foreground" />
              Recent Duty Sessions
            </CardTitle>
            <Link
              to="/attendance-records"
              className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
            >
              View All <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <Table className="border-0 rounded-none">
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>In → Out</TableHead>
                  <TableHead>Duration</TableHead>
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
                      No duty sessions logged yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  attendanceData.recentSessions.slice(0, 5).map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="text-xs font-medium">
                        {format(new Date(s.clockInAt), 'dd MMM')}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-foreground">
                        {s.unitCallsign || '—'}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {format(new Date(s.clockInAt), 'HH:mm')} →{' '}
                        {s.clockOutAt ? format(new Date(s.clockOutAt), 'HH:mm') : 'Live'}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-foreground">
                        {s.durationSeconds !== null ? `${(s.durationSeconds / 3600).toFixed(2)}h` : 'Active'}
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

        {/* Department Bulletins & Quick Links (5 cols) */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-primary" />
              Command Bulletins & Handover
            </CardTitle>
            <Link to="/profile" className="text-[11px] text-primary hover:underline flex items-center gap-1">
              <Award className="w-3 h-3" /> Profile
            </Link>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5 flex-1">
            {visibleNotices.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No active command announcements or shift handovers.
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
          </CardContent>
        </Card>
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

      {/* Quick ePCR Call Log Modal */}
      <Modal
        isOpen={quickEpcrOpen}
        onClose={() => setQuickEpcrOpen(false)}
        title="Quick Log Patient Care Report (ePCR)"
        description="Log a medical call right from your Operations Dashboard."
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
