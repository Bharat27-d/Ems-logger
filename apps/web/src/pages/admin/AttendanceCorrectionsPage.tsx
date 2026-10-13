import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  Filter,
  Clock,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { CorrectionRequest } from '@ems/shared';
import { format } from 'date-fns';

export const AttendanceCorrectionsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('pending');
  const [selectedReq, setSelectedReq] = useState<CorrectionRequest | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: requests, isLoading } = useQuery<CorrectionRequest[]>({
    queryKey: ['admin-corrections', statusFilter],
    queryFn: () => api.get(`/correction-requests?status=${statusFilter}`),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload: { status: 'approved' | 'rejected'; reviewNotes: string }) =>
      api.post(`/correction-requests/${selectedReq?.id}/review`, payload),
    onSuccess: () => {
      setReviewModalOpen(false);
      setSelectedReq(null);
      setReviewNotes('');
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['admin-corrections'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] });
      queryClient.invalidateQueries({ queryKey: ['department-summary'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Review action failed');
    },
  });

  const openReview = (req: CorrectionRequest, dec: 'approved' | 'rejected') => {
    setSelectedReq(req);
    setDecision(dec);
    setReviewNotes('');
    setActionError(null);
    setReviewModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-ems-500" />
            <span>Attendance Duty Corrections</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Review personnel interval correction requests with full before-and-after audit preservation
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-4 shadow-sm flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
          <Filter className="w-3.5 h-3.5" />
          <span>Status Filter:</span>
        </div>

        <div className="flex rounded-lg bg-surface-card p-0.5 border border-surface-border text-xs">
          {['pending', 'approved', 'rejected', 'all'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-md font-medium capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-ems-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Correction Requests List */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-3 px-4">Applicant</th>
                <th className="py-3 px-4">Session ID</th>
                <th className="py-3 px-4">Original Recorded Times</th>
                <th className="py-3 px-4">Requested Shift Times</th>
                <th className="py-3 px-4">Justification Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Loading correction requests...
                  </td>
                </tr>
              ) : requests?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No attendance correction requests matching filter.
                  </td>
                </tr>
              ) : (
                requests?.map((req) => (
                  <tr key={req.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4 font-medium text-white">
                      {req.requestedByName}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {req.sessionId.substring(0, 10)}...
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono">
                      <div>In: {format(new Date(req.originalClockInAt), 'MM/dd HH:mm')}</div>
                      <div>Out: {req.originalClockOutAt ? format(new Date(req.originalClockOutAt), 'MM/dd HH:mm') : '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-emerald-400">
                      <div>In: {format(new Date(req.requestedClockInAt), 'MM/dd HH:mm')}</div>
                      <div>Out: {format(new Date(req.requestedClockOutAt), 'MM/dd HH:mm')}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                      {req.reason}
                    </td>
                    <td className="py-3 px-4">
                      {req.status === 'approved' ? (
                        <Badge variant="success">APPROVED</Badge>
                      ) : req.status === 'rejected' ? (
                        <Badge variant="danger">REJECTED</Badge>
                      ) : (
                        <Badge variant="warning" dot>
                          PENDING
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {req.status === 'pending' && (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openReview(req, 'approved')}
                            icon={<CheckCircle className="w-3.5 h-3.5" />}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openReview(req, 'rejected')}
                            icon={<XCircle className="w-3.5 h-3.5 text-rose-400" />}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Modal */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={decision === 'approved' ? 'Approve Shift Correction' : 'Reject Shift Correction'}
        description={`Decision will be logged to immutable audit records for ${selectedReq?.requestedByName}`}
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="bg-surface-card p-3 rounded-lg text-xs space-y-1.5 border border-surface-border font-mono">
            <div className="text-slate-400">
              Requested: {selectedReq?.requestedClockInAt ? format(new Date(selectedReq.requestedClockInAt), 'yyyy-MM-dd HH:mm') : ''} →{' '}
              {selectedReq?.requestedClockOutAt ? format(new Date(selectedReq.requestedClockOutAt), 'yyyy-MM-dd HH:mm') : ''}
            </div>
            <div className="text-slate-300 italic">
              "{selectedReq?.reason}"
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Command Review Notes (Audit Trail)
            </label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Verified CAD incident report dispatch timestamps."
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={decision === 'approved' ? 'primary' : 'danger'}
              size="sm"
              isLoading={reviewMutation.isPending}
              disabled={!reviewNotes.trim()}
              onClick={() =>
                reviewMutation.mutate({
                  status: decision,
                  reviewNotes: reviewNotes.trim(),
                })
              }
            >
              Confirm {decision === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
