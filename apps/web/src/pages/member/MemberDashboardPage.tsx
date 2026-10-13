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
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { Modal } from '../../components/ui/Modal';
import { AttendanceSession, MemberAttendanceStats } from '@ems/shared';
import { format } from 'date-fns';

export const MemberDashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [digitalTime, setDigitalTime] = useState<string>('');
  const [elapsedTime, setElapsedTime] = useState<string>('00:00:00');
  const [clockInModalOpen, setClockInModalOpen] = useState(false);
  const [clockOutModalOpen, setClockOutModalOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Digital Clock
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setDigitalTime(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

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
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Clock-in failed');
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: (notesText?: string) => api.post('/attendance/clock-out', { notes: notesText }),
    onSuccess: () => {
      setActionError(null);
      setClockOutModalOpen(false);
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Clock-out failed');
    },
  });

  const formatHours = (mins: number | undefined) => {
    if (!mins) return '0.0h';
    return `${(mins / 60).toFixed(1)}h`;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Status Card */}
      <div className="bg-surface-dark border border-surface-border rounded-2xl p-6 sm:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Operational Duty Status
              </span>
              {isOnDuty ? (
                <Badge variant="active" dot>
                  ON DUTY
                </Badge>
              ) : (
                <Badge variant="neutral">OFF DUTY</Badge>
              )}
            </div>

            {/* Large Digital Clock */}
            <div className="flex items-baseline gap-4">
              <div className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white font-mono">
                {digitalTime || '--:--:--'}
              </div>
              <span className="text-xs font-mono text-slate-400 font-medium">LOCAL TIME</span>
            </div>

            {isOnDuty && (
              <p className="text-xs text-slate-300">
                Session started at{' '}
                <span className="font-mono text-emerald-400 font-semibold">
                  {format(new Date(activeSession.clockInAt), 'HH:mm:ss (dd MMM)')}
                </span>
              </p>
            )}
          </div>

          {/* Action Zone */}
          <div className="flex flex-col sm:flex-row items-center gap-4 bg-surface-card border border-surface-border p-4 rounded-xl">
            {isOnDuty ? (
              <>
                <div className="text-center sm:text-right">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">
                    Active Duty Elapsed
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-400">
                    {elapsedTime}
                  </div>
                </div>

                <Button
                  onClick={() => {
                    setActionError(null);
                    setClockOutModalOpen(true);
                  }}
                  variant="danger"
                  size="lg"
                  icon={<StopCircle className="w-5 h-5" />}
                  className="w-full sm:w-auto font-semibold px-6"
                >
                  Clock Out
                </Button>
              </>
            ) : (
              <>
                <div className="text-center sm:text-right hidden sm:block">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">
                    Ready For Dispatch
                  </div>
                  <div className="text-xs text-slate-300">
                    Press Clock In to log shift
                  </div>
                </div>

                <Button
                  onClick={() => {
                    setActionError(null);
                    setClockInModalOpen(true);
                  }}
                  variant="primary"
                  size="lg"
                  icon={<PlayCircle className="w-5 h-5" />}
                  className="w-full sm:w-auto font-semibold px-6"
                >
                  Clock In for Duty
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Summary Duty Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Today's Hours"
          value={formatHours(summary?.todayMinutes)}
          subtitle="Midnight split allocated today"
          icon={<Clock className="w-4 h-4" />}
          variant="default"
        />

        <StatCard
          title="Current Week"
          value={formatHours(summary?.currentWeekMinutes)}
          subtitle="Monday 00:00 to current"
          icon={<Calendar className="w-4 h-4" />}
          variant="success"
        />

        <StatCard
          title="Previous Week"
          value={formatHours(summary?.previousWeekMinutes)}
          subtitle="Full 7-day reporting cycle"
          icon={<TrendingUp className="w-4 h-4" />}
          variant="default"
        />

        <StatCard
          title="Career Lifetime"
          value={formatHours(summary?.lifetimeCompletedMinutes)}
          subtitle={`${summary?.completedSessionsCount || 0} completed shifts`}
          icon={<Award className="w-4 h-4" />}
          variant="default"
        />
      </div>

      {/* Recent Duty Shifts Table */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
              Recent Duty Shifts
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Showing last {attendanceData?.recentSessions?.length || 0} sessions
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-2.5 px-3">Session ID</th>
                <th className="py-2.5 px-3">Shift Date</th>
                <th className="py-2.5 px-3">Clock-In</th>
                <th className="py-2.5 px-3">Clock-Out</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {loadingAttendance ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Loading shift records...
                  </td>
                </tr>
              ) : attendanceData?.recentSessions?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No recorded duty sessions found. Clock in to begin logging hours.
                  </td>
                </tr>
              ) : (
                attendanceData?.recentSessions?.map((session) => (
                  <tr key={session.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-3 font-mono text-slate-400">
                      {session.id.substring(0, 10)}...
                    </td>
                    <td className="py-3 px-3 text-slate-200">
                      {format(new Date(session.clockInAt), 'yyyy-MM-dd')}
                    </td>
                    <td className="py-3 px-3 text-slate-300 font-mono">
                      {format(new Date(session.clockInAt), 'HH:mm:ss')}
                    </td>
                    <td className="py-3 px-3 text-slate-300 font-mono">
                      {session.clockOutAt ? format(new Date(session.clockOutAt), 'HH:mm:ss') : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono font-medium text-slate-200">
                      {session.durationSeconds
                        ? `${(session.durationSeconds / 3600).toFixed(2)}h (${Math.floor(session.durationSeconds / 60)}m)`
                        : 'In Progress'}
                    </td>
                    <td className="py-3 px-3">
                      {session.status === 'in_progress' ? (
                        <Badge variant="active" dot>
                          IN PROGRESS
                        </Badge>
                      ) : (
                        <Badge variant="neutral">COMPLETED</Badge>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Clock In Confirmation Modal */}
      <Modal
        isOpen={clockInModalOpen}
        onClose={() => setClockInModalOpen(false)}
        title="Confirm Duty Clock-In"
        description="Starting an official attendance session. Server timestamps will record your start."
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Optional Shift Notes (Unit, callsign, or partner)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Unit Rescue-1 with Medic Davis"
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setClockInModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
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
            <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="bg-surface-card p-3 rounded-lg text-xs text-slate-300">
            <span>Current shift duration: </span>
            <span className="font-mono font-bold text-emerald-400">{elapsedTime}</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Optional Handover / Shift Wrap-Up Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Shift handover completed to squad B"
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setClockOutModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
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
