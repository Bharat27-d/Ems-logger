import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Filter,
  FileEdit,
  Clock,
  Search,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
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
import { AttendanceSession } from '@ems/shared';
import { format } from 'date-fns';

export const AttendanceRecordsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<AttendanceSession | null>(null);

  // Correction Form
  const [requestType, setRequestType] = useState<'edit_session' | 'missed_shift'>('edit_session');
  const [reqClockIn, setReqClockIn] = useState('');
  const [reqClockOut, setReqClockOut] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionError, setCorrectionError] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{
    records: AttendanceSession[];
    total: number;
    page: number;
    limit: number;
  }>({
    queryKey: ['attendance-records', status, startDate, endDate, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '25',
        status,
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      });
      return api.get(`/attendance/records?${params.toString()}`);
    },
  });

  const correctionMutation = useMutation({
    mutationFn: (payload: any) => api.post('/correction-requests', payload),
    onSuccess: () => {
      setCorrectionModalOpen(false);
      setSelectedSession(null);
      setCorrectionReason('');
      setCorrectionError(null);
      toast.success(
        requestType === 'missed_shift' ? 'Missed Shift Submitted' : 'Correction Submitted',
        'Your request has been queued for supervisor review.'
      );
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] });
      queryClient.invalidateQueries({ queryKey: ['my-corrections'] });
    },
    onError: (err: any) => {
      const msg = err.message || 'Failed to submit correction request';
      setCorrectionError(msg);
      toast.error('Submission Failed', msg);
    },
  });

  const toLocalDateTimeInput = (iso?: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '' : format(d, "yyyy-MM-dd'T'HH:mm");
  };

  const openCorrection = (session: AttendanceSession) => {
    setRequestType('edit_session');
    setSelectedSession(session);
    setReqClockIn(toLocalDateTimeInput(session.clockInAt));
    setReqClockOut(toLocalDateTimeInput(session.clockOutAt));
    setCorrectionReason('');
    setCorrectionError(null);
    setCorrectionModalOpen(true);
  };

  const openMissedShift = () => {
    setRequestType('missed_shift');
    setSelectedSession(null);
    setReqClockIn('');
    setReqClockOut('');
    setCorrectionReason('');
    setCorrectionError(null);
    setCorrectionModalOpen(true);
  };

  const handleCorrectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (requestType === 'edit_session' && !selectedSession) return;
    if (!reqClockIn || !reqClockOut) {
      setCorrectionError('Both clock-in and clock-out timestamps are required.');
      return;
    }
    if (new Date(reqClockOut) <= new Date(reqClockIn)) {
      setCorrectionError('Clock-out time must be chronologically after clock-in time.');
      return;
    }
    if (!correctionReason.trim()) {
      setCorrectionError('A detailed justification reason is required.');
      return;
    }

    correctionMutation.mutate({
      requestType,
      sessionId: requestType === 'missed_shift' ? '' : selectedSession!.id,
      requestedClockInAt: new Date(reqClockIn).toISOString(),
      requestedClockOutAt: new Date(reqClockOut).toISOString(),
      reason: correctionReason,
    });
  };

  const totalPages = Math.ceil((data?.total || 0) / 25) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            Attendance Records
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Authoritative duty records, verified duration logs, and shift correction history
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openMissedShift}>
            <FileEdit className="w-3.5 h-3.5 mr-1.5" /> Report Missed Shift
          </Button>
          <Badge variant="outline" className="font-mono text-xs">
            {data?.total ?? 0} LOGGED SESSIONS
          </Badge>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <StatCard
          title="Matching Shifts"
          value={data?.total ?? 0}
          subtitle="Total records matching filters"
          icon={<Clock className="w-3.5 h-3.5" />}
        />
        <StatCard
          title="Page Duration Total"
          value={`${(
            (data?.records || []).reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 3600
          ).toFixed(1)}h`}
          subtitle="Sum of displayed shifts"
          icon={<Calendar className="w-3.5 h-3.5" />}
          variant="success"
        />
        <StatCard
          title="Corrected Shifts"
          value={(data?.records || []).filter((s) => !!s.correctedAt).length}
          subtitle="Adjusted or missed-shift logs"
          icon={<FileEdit className="w-3.5 h-3.5" />}
        />
      </div>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </div>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-background border border-input rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="all">All Session Statuses</option>
              <option value="completed">Completed Shifts</option>
              <option value="in_progress">Active In-Progress</option>
            </select>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 bg-background border border-input rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <span className="text-muted-foreground text-xs">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 bg-background border border-input rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {(status !== 'all' || startDate || endDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatus('all');
                  setStartDate('');
                  setEndDate('');
                  setPage(1);
                }}
                className="text-xs h-7 ml-auto text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="w-3 h-3 mr-1" /> Reset
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Records Table */}
      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-40">Member</TableHead>
                <TableHead>EMS ID</TableHead>
                <TableHead>Clock-In</TableHead>
                <TableHead>Clock-Out</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    Retrieving attendance records...
                  </TableCell>
                </TableRow>
              ) : !data?.records || data.records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    No matching attendance sessions found for the selected criteria.
                  </TableCell>
                </TableRow>
              ) : (
                data.records.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="font-medium text-xs text-foreground">
                      {session.displayNameSnapshot}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {session.emsIdSnapshot || 'N/A'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {format(new Date(session.clockInAt), 'yyyy-MM-dd HH:mm:ss')}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {session.clockOutAt
                        ? format(new Date(session.clockOutAt), 'yyyy-MM-dd HH:mm:ss')
                        : '—'}
                    </TableCell>
                    <TableCell className="text-xs font-mono font-medium text-foreground">
                      {session.durationSeconds
                        ? `${(session.durationSeconds / 3600).toFixed(2)}h (${Math.floor(session.durationSeconds / 60)}m)`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      {session.status === 'in_progress' ? (
                        <Badge variant="active" dot className="text-[10px]">
                          IN PROGRESS
                        </Badge>
                      ) : session.correctedAt ? (
                        <Badge variant="warning" className="text-[10px]">CORRECTED</Badge>
                      ) : (
                        <Badge variant="neutral" className="text-[10px]">COMPLETED</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {session.status === 'completed' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openCorrection(session)}
                          className="text-xs h-7 px-2"
                        >
                          <FileEdit className="w-3.5 h-3.5 mr-1" /> Correct
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page <strong className="text-foreground">{page}</strong> of <strong className="text-foreground">{totalPages}</strong> ({data?.total || 0} total)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-7 px-2 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-7 px-2 text-xs"
              >
                Next <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Correction Request Modal */}
      <Modal
        isOpen={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title={requestType === 'missed_shift' ? 'Report Missed Shift' : 'Submit Attendance Correction Request'}
        description={
          requestType === 'missed_shift'
            ? 'Forgot to clock in? Submit your shift start and end times for supervisor approval.'
            : 'Request an administrative timestamp adjustment. Supervisors will audit and verify.'
        }
        maxWidth="lg"
      >
        <form onSubmit={handleCorrectionSubmit} className="space-y-4">
          {correctionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{correctionError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Requested Clock-In (Local)
              </label>
              <Input
                type="datetime-local"
                value={reqClockIn}
                onChange={(e) => setReqClockIn(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Requested Clock-Out (Local)
              </label>
              <Input
                type="datetime-local"
                value={reqClockOut}
                onChange={(e) => setReqClockOut(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">
              Justification / Reason for Correction
            </label>
            <textarea
              rows={3}
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="Provide context (e.g. Forgot to clock out before emergency dispatch, game crash at 14:32)"
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCorrectionModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="default"
              size="sm"
              isLoading={correctionMutation.isPending}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
