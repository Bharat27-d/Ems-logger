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
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { AttendanceSession } from '@ems/shared';
import { format } from 'date-fns';

export const AttendanceRecordsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<AttendanceSession | null>(null);

  // Correction Form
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
    queryKey: ['attendance-records', period, status, startDate, endDate, page],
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
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] });
    },
    onError: (err: any) => {
      setCorrectionError(err.message || 'Failed to submit correction request');
    },
  });

  const openCorrection = (session: AttendanceSession) => {
    setSelectedSession(session);
    setReqClockIn(session.clockInAt ? session.clockInAt.substring(0, 16) : '');
    setReqClockOut(session.clockOutAt ? session.clockOutAt.substring(0, 16) : '');
    setCorrectionReason('');
    setCorrectionError(null);
    setCorrectionModalOpen(true);
  };

  const handleCorrectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession) return;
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
      sessionId: selectedSession.id,
      requestedClockInAt: new Date(reqClockIn).toISOString(),
      requestedClockOutAt: new Date(reqClockOut).toISOString(),
      reason: correctionReason,
    });
  };

  const totalPages = Math.ceil((data?.total || 0) / 25) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Clock className="w-5 h-5 text-ems-500" />
            <span>Attendance Records</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Authoritative duty records, duration logs, and shift correction history
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
          >
            <option value="all">All Statuses</option>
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
              className="px-2.5 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
            />
            <span className="text-slate-500 text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
            />
          </div>

          {(status !== 'all' || startDate || endDate) && (
            <button
              onClick={() => {
                setStatus('all');
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className="text-xs text-slate-400 hover:text-white underline ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">EMS ID</th>
                <th className="py-3 px-4">Clock-In (UTC/Local)</th>
                <th className="py-3 px-4">Clock-Out</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Retrieving attendance records...
                  </td>
                </tr>
              ) : data?.records?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No matching attendance sessions found for the selected criteria.
                  </td>
                </tr>
              ) : (
                data?.records?.map((session) => (
                  <tr key={session.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4 font-medium text-white">
                      {session.displayNameSnapshot}
                    </td>
                    <td className="py-3 px-4 font-mono text-ems-400">
                      {session.emsIdSnapshot || 'N/A'}
                    </td>
                    <td className="py-3 px-4 text-slate-300 font-mono">
                      {format(new Date(session.clockInAt), 'yyyy-MM-dd HH:mm:ss')}
                    </td>
                    <td className="py-3 px-4 text-slate-300 font-mono">
                      {session.clockOutAt
                        ? format(new Date(session.clockOutAt), 'yyyy-MM-dd HH:mm:ss')
                        : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-200">
                      {session.durationSeconds
                        ? `${(session.durationSeconds / 3600).toFixed(2)}h (${Math.floor(session.durationSeconds / 60)}m)`
                        : '—'}
                    </td>
                    <td className="py-3 px-4">
                      {session.status === 'in_progress' ? (
                        <Badge variant="active" dot>
                          IN PROGRESS
                        </Badge>
                      ) : session.correctedAt ? (
                        <Badge variant="warning">CORRECTED</Badge>
                      ) : (
                        <Badge variant="neutral">COMPLETED</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {session.status === 'completed' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openCorrection(session)}
                          icon={<FileEdit className="w-3.5 h-3.5" />}
                          className="text-slate-400 hover:text-white"
                        >
                          Request Correction
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-surface-border flex items-center justify-between text-xs text-slate-400">
          <span>
            Total Records: <strong className="text-white font-mono">{data?.total || 0}</strong>
          </span>

          <div className="flex items-center gap-2">
            <span>
              Page <strong className="text-white font-mono">{page}</strong> of{' '}
              <strong className="text-white font-mono">{totalPages}</strong>
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Correction Request Modal */}
      <Modal
        isOpen={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title="Submit Attendance Correction"
        description="Propose corrected shift start and end times for administrative review and audit trail."
      >
        <form onSubmit={handleCorrectionSubmit} className="space-y-4">
          {correctionError && (
            <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{correctionError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Requested Clock-In Time
              </label>
              <input
                type="datetime-local"
                value={reqClockIn}
                onChange={(e) => setReqClockIn(e.target.value)}
                className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500 font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Requested Clock-Out Time
              </label>
              <input
                type="datetime-local"
                value={reqClockOut}
                onChange={(e) => setReqClockOut(e.target.value)}
                className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500 font-mono"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Justification & Operational Reason
            </label>
            <textarea
              rows={3}
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="e.g. Extended emergency medical transport run to Pillbox Hill Hospital with delayed handover."
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" type="button" onClick={() => setCorrectionModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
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
