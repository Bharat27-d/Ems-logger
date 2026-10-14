import React, { useState, useEffect } from 'react';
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
  Timer,
  Radio,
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
import { AttendanceSession, MemberAttendanceStats } from '@ems/shared';
import { format } from 'date-fns';

export const MemberDashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [elapsedTime, setElapsedTime] = useState<string>('00:00:00');
  const [clockInModalOpen, setClockInModalOpen] = useState(false);
  const [clockOutModalOpen, setClockOutModalOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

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
  const { data: summary } = useQuery<MemberAttendanceStats>({
    queryKey: ['my-attendance-summary'],
    queryFn: () => api.get('/attendance/me/summary'),
  });

  const activeSession = attendanceData?.activeSession;
  const isOnDuty = !!activeSession;

  // Live elapsed timer for active session
  useEffect(() => {
    if (!activeSession) {
      setElapsedTime('00:00:00');
      return;
    }

    const calcElapsed = () => {
      const startMs = new Date(activeSession.clockInAt).getTime();
      const nowMs = Date.now();
      const diffSecs = Math.max(0, Math.floor((nowMs - startMs) / 1000));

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

  // Mutations
  const clockInMutation = useMutation({
    mutationFn: (notesText?: string) => api.post('/attendance/clock-in', { notes: notesText }),
    onSuccess: () => {
      setActionError(null);
      setClockInModalOpen(false);
      setNotes('');
      toast.success('Clocked In for Duty', 'Your active shift timer is now running.');
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    },
    onError: (err: any) => {
      const msg = err.message || 'Clock-in failed';
      setActionError(msg);
      toast.error('Clock-In Failed', msg);
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: (notesText?: string) => api.post('/attendance/clock-out', { notes: notesText }),
    onSuccess: () => {
      setActionError(null);
      setClockOutModalOpen(false);
      setNotes('');
      toast.info('Shift Concluded', 'Duty hours recorded and logged successfully.');
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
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
            Real-time shift tracking, active CAD attendance logger, and personal duty hours
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isOnDuty ? (
            <Badge variant="active" dot className="px-2.5 py-1">
              STATUS: ACTIVE ON DUTY
            </Badge>
          ) : (
            <Badge variant="neutral" dot className="px-2.5 py-1">
              STATUS: OFF DUTY (STANDBY)
            </Badge>
          )}
        </div>
      </div>

      {/* Primary Operational Console Card */}
      <Card className="border-border">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Live Dispatch Session
                </span>
                {isOnDuty ? (
                  <Badge variant="active" dot>
                    ACTIVE SHIFT
                  </Badge>
                ) : (
                  <Badge variant="neutral">OFFLINE</Badge>
                )}
              </div>

              {isOnDuty ? (
                <div className="space-y-1">
                  <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-foreground flex items-baseline gap-3">
                    <span className="text-emerald-400">{elapsedTime}</span>
                    <span className="text-xs font-mono text-muted-foreground uppercase font-normal">ELAPSED TIME</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Clocked in at{' '}
                    <span className="font-mono text-foreground font-medium">
                      {format(new Date(activeSession.clockInAt), 'HH:mm:ss')}
                    </span>{' '}
                    on {format(new Date(activeSession.clockInAt), 'dd MMM yyyy')}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="text-2xl sm:text-3xl font-semibold font-mono tracking-tight text-muted-foreground">
                    00:00:00
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Ready for duty deployment. Log in to initiate verified shift recording.
                  </p>
                </div>
              )}
            </div>

            {/* Action Trigger */}
            <div className="shrink-0 flex items-center">
              {isOnDuty ? (
                <Button
                  onClick={() => {
                    setActionError(null);
                    setClockOutModalOpen(true);
                  }}
                  variant="destructive"
                  size="default"
                  icon={<StopCircle className="w-4 h-4" />}
                  className="w-full sm:w-auto font-medium px-5"
                >
                  Clock Out from Duty
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setActionError(null);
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
                <TableHead className="w-32">Session ID</TableHead>
                <TableHead>Shift Date</TableHead>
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
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {session.id.substring(0, 8)}...
                    </TableCell>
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
                        <Badge variant="active" dot>
                          IN PROGRESS
                        </Badge>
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
        description="Starting an official attendance session. Server timestamps will record your start."
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Optional Shift Notes (Unit, callsign, or partner)
            </label>
            <Input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Unit Rescue-1 with Medic Davis"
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
              onClick={() => clockInMutation.mutate(notes)}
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
            <span className="text-muted-foreground">Current session elapsed:</span>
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
              placeholder="e.g. Shift handover completed to Squad B"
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
    </div>
  );
};
