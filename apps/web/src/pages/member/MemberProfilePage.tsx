import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Shield,
  Clock,
  Calendar,
  Award,
  AlertTriangle,
  CheckCircle,
  FileText,
  User,
  Pencil,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { StatCard } from '../../components/ui/stat-card';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
import { RenameUserModal } from '../../components/modals/RenameUserModal';
import { QuotaDonutRing } from '../../components/charts/DashboardCharts';
import { MemberAttendanceStats, CorrectionRequest, MemberDisciplineRecord } from '@ems/shared';
import { format } from 'date-fns';

export const MemberProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [renameModalOpen, setRenameModalOpen] = useState(false);

  const { data: summary } = useQuery<MemberAttendanceStats & { weeklyQuotaHours?: number; isOnLoa?: boolean }>({
    queryKey: ['my-attendance-summary'],
    queryFn: () => api.get('/attendance/me/summary'),
  });

  const { data: corrections } = useQuery<CorrectionRequest[]>({
    queryKey: ['my-corrections'],
    queryFn: () => api.get('/correction-requests'),
  });

  const { data: disciplineRecords } = useQuery<MemberDisciplineRecord[]>({
    queryKey: ['my-discipline'],
    queryFn: () => api.get('/operations/discipline/me'),
  });

  const formatHours = (mins: number | undefined) => {
    if (!mins) return '0.0h';
    return `${(mins / 60).toFixed(1)}h (${mins}m)`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            Member Profile & Clearance
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Personal officer credentials, assigned departmental roles, and operational duty analytics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRenameModalOpen(true)}
            className="h-8 text-xs gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Rename Call Name</span>
          </Button>
          <Badge variant="outline" className="font-mono text-xs">
            {user?.emsId || 'PENDING ID'}
          </Badge>
        </div>
      </div>

      {/* Profile Header Card */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            {user?.discordAvatarUrl ? (
              <img
                src={user.discordAvatarUrl}
                alt={user.displayName}
                className="w-16 h-16 rounded-lg border border-border object-cover shadow-xs"
              />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-secondary border border-border flex items-center justify-center font-bold text-xl text-foreground">
                {user?.displayName?.substring(0, 2).toUpperCase() || 'EM'}
              </div>
            )}

            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="text-lg font-semibold text-foreground tracking-tight">
                  {user?.displayName}
                </h2>
                <Badge variant="success" dot>
                  {user?.accountStatus?.toUpperCase() || 'APPROVED'}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRenameModalOpen(true)}
                  className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                  title="Rename Officer Display Name"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Rename</span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs font-mono text-muted-foreground">
                <div>
                  EMS ID: <span className="text-foreground font-semibold">{user?.emsId || 'PENDING'}</span>
                </div>
                {user?.emsRank && (
                  <>
                    <div>•</div>
                    <div>
                      Rank: <span className="text-primary font-semibold">{user.emsRank}</span>
                    </div>
                  </>
                )}
                {user?.callsignNumber && (
                  <>
                    <div>•</div>
                    <div>
                      Callsign: <span className="text-foreground font-semibold">{user.callsignNumber}</span>
                    </div>
                  </>
                )}
                <div>•</div>
                <div>
                  Discord: <span className="text-foreground font-medium">@{user?.discordUsername}</span>
                </div>
              </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-1">
                {user?.roleIds?.map((roleId) => (
                  <span
                    key={roleId}
                    className="px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground border border-border text-[11px] font-medium"
                  >
                    {roleId.replace('role_', '').replace(/_/g, ' ').toUpperCase()}
                  </span>
                ))}
                {user?.certifications?.map((cert) => (
                  <Badge key={cert} variant="info" className="text-[10px]">
                    {cert}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/30 border border-border/70 shrink-0">
              <QuotaDonutRing
                percentage={
                  summary?.weeklyQuotaHours
                    ? Math.min(
                        100,
                        Math.round((((summary?.currentWeekMinutes || 0) / 60) / summary.weeklyQuotaHours) * 100)
                      )
                    : 0
                }
                size={64}
                strokeWidth={6}
                colorClass={summary?.isOnLoa ? 'text-sky-400' : 'text-emerald-400'}
                label={`${
                  summary?.weeklyQuotaHours
                    ? Math.min(
                        100,
                        Math.round((((summary?.currentWeekMinutes || 0) / 60) / summary.weeklyQuotaHours) * 100)
                      )
                    : 0
                }%`}
              />
              <div className="text-xs">
                <div className="text-[10px] font-semibold uppercase text-muted-foreground">Weekly Quota</div>
                <div className="font-mono font-bold text-foreground">
                  {((summary?.currentWeekMinutes || 0) / 60).toFixed(1)}h / {summary?.weeklyQuotaHours ?? 6}h
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {summary?.isOnLoa ? 'On Approved LOA' : 'Current Reporting Week'}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Operational Metrics Breakdown */}
      <div>
        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">
          Authoritative Duty Breakdown
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <StatCard
            title="Today's Active Allocation"
            value={formatHours(summary?.todayMinutes)}
            subtitle="Current calendar day overlap"
            icon={<Clock className="w-3.5 h-3.5" />}
          />

          <StatCard
            title="Current Reporting Week"
            value={formatHours(summary?.currentWeekMinutes)}
            subtitle="Monday 00:00 to current"
            icon={<Calendar className="w-3.5 h-3.5" />}
            variant="success"
          />

          <StatCard
            title="Previous Reporting Week"
            value={formatHours(summary?.previousWeekMinutes)}
            subtitle="Previous 7-day reporting cycle"
            icon={<Calendar className="w-3.5 h-3.5" />}
          />

          <StatCard
            title="Rolling 7 Days"
            value={formatHours(summary?.last7DaysMinutes)}
            subtitle="Last 168 hours total"
            icon={<Clock className="w-3.5 h-3.5" />}
          />

          <StatCard
            title="Rolling 14 Days"
            value={formatHours(summary?.last14DaysMinutes)}
            subtitle="Bi-weekly operational period"
            icon={<Clock className="w-3.5 h-3.5" />}
          />

          <StatCard
            title="Career Lifetime Hours"
            value={formatHours(summary?.lifetimeCompletedMinutes)}
            subtitle={`${summary?.completedSessionsCount || 0} finalized duty sessions`}
            icon={<Award className="w-3.5 h-3.5" />}
          />
        </div>
      </div>

      {/* Personal Correction Requests Log */}
      <Card>
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <FileText className="w-4 h-4 text-muted-foreground" />
              Submitted Shift Correction Requests
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              History of manual adjustment requests submitted for supervisor audit
            </CardDescription>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {corrections?.length || 0} REQUESTS
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-32">Session ID</TableHead>
                <TableHead>Proposed Interval</TableHead>
                <TableHead>Justification Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Reviewed By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!corrections || corrections.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                    No correction requests submitted.
                  </TableCell>
                </TableRow>
              ) : (
                corrections.map((req) => (
                  <TableRow key={req.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {req.requestType === 'missed_shift' || req.sessionId === 'missed_shift' ? (
                        <Badge variant="info" className="text-[10px]">MISSED SHIFT</Badge>
                      ) : (
                        `${req.sessionId.substring(0, 10)}...`
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-foreground">
                      {format(new Date(req.requestedClockInAt), 'MM/dd HH:mm')} →{' '}
                      {format(new Date(req.requestedClockOutAt), 'MM/dd HH:mm')}
                    </TableCell>
                    <TableCell className="text-xs text-foreground max-w-xs truncate">
                      {req.reason}
                    </TableCell>
                    <TableCell>
                      {req.status === 'approved' ? (
                        <Badge variant="success" className="text-[10px]">APPROVED</Badge>
                      ) : req.status === 'rejected' ? (
                        <Badge variant="danger" className="text-[10px]">REJECTED</Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">PENDING</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {req.reviewedByName || 'Awaiting Review'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Commendations & Personnel Advisories */}
      <Card>
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Award className="w-4 h-4 text-muted-foreground" />
              Commendations & Personnel Record
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Official department awards, advisories, and strikes on your file
            </CardDescription>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {disciplineRecords?.length || 0} ENTRIES
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Issued By</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!disciplineRecords || disciplineRecords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                    Clean personnel record — no strikes or commendations recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                disciplineRecords.map((rec) => (
                  <TableRow key={rec.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {format(new Date(rec.createdAt), 'yyyy-MM-dd')}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          rec.type === 'commendation' ? 'success' : rec.type === 'warning' ? 'warning' : 'danger'
                        }
                        className="text-[10px] uppercase"
                      >
                        {rec.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-foreground">{rec.reason}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{rec.issuedByName}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={rec.isActive ? 'outline' : 'neutral'} className="text-[10px]">
                        {rec.isActive ? 'ACTIVE' : 'CLEARED'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Rename Officer Modal */}
      <RenameUserModal
        isOpen={renameModalOpen}
        onClose={() => setRenameModalOpen(false)}
      />
    </div>
  );
};
