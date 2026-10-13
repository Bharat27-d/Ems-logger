import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Shield,
  Clock,
  Calendar,
  Award,
  AlertTriangle,
  CheckCircle,
  FileText,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { MemberAttendanceStats, CorrectionRequest } from '@ems/shared';
import { format } from 'date-fns';

export const MemberProfilePage: React.FC = () => {
  const { user } = useAuth();

  const { data: summary, isLoading: loadingSummary } = useQuery<MemberAttendanceStats>({
    queryKey: ['my-attendance-summary'],
    queryFn: () => api.get('/attendance/me/summary'),
  });

  const { data: corrections } = useQuery<CorrectionRequest[]>({
    queryKey: ['my-corrections'],
    queryFn: () => api.get('/correction-requests'),
  });

  const formatHours = (mins: number | undefined) => {
    if (!mins) return '0.0h';
    return `${(mins / 60).toFixed(1)}h (${mins}m)`;
  };

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <div className="bg-surface-dark border border-surface-border rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {user?.discordAvatarUrl ? (
            <img
              src={user.discordAvatarUrl}
              alt={user.displayName}
              className="w-20 h-20 rounded-2xl border-2 border-surface-border object-cover shadow-lg"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-ems-950 border-2 border-ems-800 flex items-center justify-center font-bold text-2xl text-ems-400">
              {user?.displayName?.substring(0, 2).toUpperCase() || 'EM'}
            </div>
          )}

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <h1 className="text-2xl font-bold text-white tracking-tight">
                {user?.displayName}
              </h1>
              <Badge variant="success" dot>
                {user?.accountStatus?.toUpperCase() || 'APPROVED'}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-mono text-slate-400">
              <div>
                EMS ID: <span className="text-ems-400 font-bold">{user?.emsId || 'PENDING'}</span>
              </div>
              <div>•</div>
              <div>
                Discord: <span className="text-slate-200">@{user?.discordUsername}</span>
              </div>
              <div>•</div>
              <div>
                UID: <span className="text-slate-500">{user?.uid}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              {user?.roleIds?.map((roleId) => (
                <span
                  key={roleId}
                  className="px-2.5 py-0.5 rounded-md bg-surface-card border border-surface-border text-xs text-slate-300 font-medium"
                >
                  {roleId.replace('role_', '').replace(/_/g, ' ').toUpperCase()}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Operational Metrics Breakdown */}
      <div>
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          Authoritative Duty Breakdown
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            title="Today's Active Allocation"
            value={formatHours(summary?.todayMinutes)}
            subtitle="Current calendar day overlap"
            icon={<Clock className="w-4 h-4" />}
          />

          <StatCard
            title="Current Reporting Week"
            value={formatHours(summary?.currentWeekMinutes)}
            subtitle="Monday 00:00 to current"
            icon={<Calendar className="w-4 h-4" />}
            variant="success"
          />

          <StatCard
            title="Previous Reporting Week"
            value={formatHours(summary?.previousWeekMinutes)}
            subtitle="Previous 7-day reporting cycle"
            icon={<Calendar className="w-4 h-4" />}
          />

          <StatCard
            title="Rolling 7 Days"
            value={formatHours(summary?.last7DaysMinutes)}
            subtitle="Last 168 hours total"
            icon={<Clock className="w-4 h-4" />}
          />

          <StatCard
            title="Rolling 14 Days"
            value={formatHours(summary?.last14DaysMinutes)}
            subtitle="Bi-weekly operational period"
            icon={<Clock className="w-4 h-4" />}
          />

          <StatCard
            title="Career Lifetime Hours"
            value={formatHours(summary?.lifetimeCompletedMinutes)}
            subtitle={`${summary?.completedSessionsCount || 0} finalized duty sessions`}
            icon={<Award className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* Personal Correction Requests Log */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
              Submitted Shift Correction Requests
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            {corrections?.length || 0} total requests
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-2.5 px-3">Session ID</th>
                <th className="py-2.5 px-3">Proposed Interval</th>
                <th className="py-2.5 px-3">Justification Reason</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Reviewed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {corrections?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No correction requests submitted.
                  </td>
                </tr>
              ) : (
                corrections?.map((req) => (
                  <tr key={req.id} className="hover:bg-surface-hover/50">
                    <td className="py-3 px-3 font-mono text-slate-400">
                      {req.sessionId.substring(0, 10)}...
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">
                      {format(new Date(req.requestedClockInAt), 'MM/dd HH:mm')} →{' '}
                      {format(new Date(req.requestedClockOutAt), 'MM/dd HH:mm')}
                    </td>
                    <td className="py-3 px-3 text-slate-300 max-w-xs truncate">
                      {req.reason}
                    </td>
                    <td className="py-3 px-3">
                      {req.status === 'approved' ? (
                        <Badge variant="success">APPROVED</Badge>
                      ) : req.status === 'rejected' ? (
                        <Badge variant="danger">REJECTED</Badge>
                      ) : (
                        <Badge variant="warning">PENDING</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-400">
                      {req.reviewedByName || 'Awaiting Review'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
