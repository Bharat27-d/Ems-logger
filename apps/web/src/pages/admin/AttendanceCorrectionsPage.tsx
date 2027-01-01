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
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Modal } from '../../components/ui/modal';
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
      toast.success('Correction Reviewed', `Request marked as ${decision}.`);
      queryClient.invalidateQueries({ queryKey: ['admin-corrections'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] });
      queryClient.invalidateQueries({ queryKey: ['department-summary'] });
    },
    onError: (err: any) => {
      const msg = err.message || 'Review action failed';
      setActionError(msg);
      toast.error('Review Failed', msg);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-primary" />
            Attendance Duty Corrections
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Review personnel interval correction requests with full before-and-after audit preservation
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            {requests?.length || 0} REQUESTS
          </Badge>
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-3.5 sm:p-4 flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Status:</span>
          </div>

          <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
            {['pending', 'approved', 'rejected', 'all'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-card text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Correction Requests Table */}
      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-40">Applicant</TableHead>
                <TableHead>Session ID</TableHead>
                <TableHead>Original Recorded Times</TableHead>
                <TableHead>Requested Shift Times</TableHead>
                <TableHead>Justification Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    Loading correction requests...
                  </TableCell>
                </TableRow>
              ) : !requests || requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    No attendance correction requests matching filter.
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((req) => (
                  <TableRow key={req.id}>
                    <TableCell className="font-medium text-xs text-foreground">
                      {req.requestedByName}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {req.requestType === 'missed_shift' || req.sessionId === 'missed_shift' ? (
                        <Badge variant="info" className="text-[10px]">MISSED SHIFT</Badge>
                      ) : (
                        req.sessionId.substring(0, 8) + '...'
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {req.requestType === 'missed_shift' || req.sessionId === 'missed_shift' ? (
                        <span className="italic">New Session</span>
                      ) : (
                        <>
                          <div>In: {format(new Date(req.originalClockInAt), 'MM/dd HH:mm')}</div>
                          <div>Out: {req.originalClockOutAt ? format(new Date(req.originalClockOutAt), 'MM/dd HH:mm') : '—'}</div>
                        </>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-emerald-400 font-medium">
                      <div>In: {format(new Date(req.requestedClockInAt), 'MM/dd HH:mm')}</div>
                      <div>Out: {format(new Date(req.requestedClockOutAt), 'MM/dd HH:mm')}</div>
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
                        <Badge variant="warning" dot className="text-[10px]">
                          PENDING
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {req.status === 'pending' && (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => openReview(req, 'approved')}
                            className="h-7 px-2.5 text-xs"
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" /> Approve
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => openReview(req, 'rejected')}
                            className="h-7 px-2.5 text-xs"
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Review Modal */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={decision === 'approved' ? 'Approve Shift Correction' : 'Reject Shift Correction'}
        description={`Decision will be logged to immutable audit records for ${selectedReq?.requestedByName}`}
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="p-3 rounded-md bg-muted/40 border border-border text-xs space-y-1 font-mono">
            <div className="text-muted-foreground">
              Requested: {selectedReq?.requestedClockInAt ? format(new Date(selectedReq.requestedClockInAt), 'yyyy-MM-dd HH:mm') : ''} →{' '}
              {selectedReq?.requestedClockOutAt ? format(new Date(selectedReq.requestedClockOutAt), 'yyyy-MM-dd HH:mm') : ''}
            </div>
            <div className="text-foreground italic">
              "{selectedReq?.reason}"
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">
              Command Review Notes (Audit Trail Justification)
            </label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Verified CAD incident report dispatch timestamps."
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={decision === 'approved' ? 'default' : 'destructive'}
              size="sm"
              isLoading={reviewMutation.isPending}
              disabled={reviewNotes.trim().length < 3}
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
