import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Plus, CheckCircle, XCircle, Ban, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { LoaRequest } from '@ems/shared';
import { Card, CardContent } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Modal } from '../../components/ui/modal';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../../components/ui/table';
import { toast } from '../../components/ui/toast';

export const LoaPage: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => {
  const { hasPermission, isAdmin, isSupervisor } = useAuth();
  const queryClient = useQueryClient();
  const canApprove = hasPermission('loa.approve') || isAdmin || isSupervisor;

  const [statusFilter, setStatusFilter] = useState(adminMode ? 'pending' : 'all');
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedLoa, setSelectedLoa] = useState<LoaRequest | null>(null);
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [reviewNotes, setReviewNotes] = useState('');

  // Create form
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: loas, isLoading } = useQuery<LoaRequest[]>({
    queryKey: ['loa-requests', adminMode ? 'all' : 'mine', statusFilter],
    queryFn: () => {
      const params = new URLSearchParams({
        scope: adminMode && canApprove ? 'all' : 'mine',
        status: statusFilter,
      });
      return api.get(`/loa?${params.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: { startDate: string; endDate: string; reason: string }) =>
      api.post('/loa', payload),
    onSuccess: () => {
      setCreateOpen(false);
      setStartDate('');
      setEndDate('');
      setReason('');
      setErrorMsg(null);
      toast.success('LOA Submitted', 'Command staff will review your Leave of Absence request.');
      queryClient.invalidateQueries({ queryKey: ['loa-requests'] });
    },
    onError: (err: any) => setErrorMsg(err.message || 'Failed to submit LOA'),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload: { status: 'approved' | 'rejected'; reviewNotes: string }) =>
      api.post(`/loa/${selectedLoa?.id}/review`, payload),
    onSuccess: () => {
      setReviewOpen(false);
      setSelectedLoa(null);
      setReviewNotes('');
      setErrorMsg(null);
      toast.success('LOA Reviewed', `Leave of Absence marked as ${decision}.`);
      queryClient.invalidateQueries({ queryKey: ['loa-requests'] });
      queryClient.invalidateQueries({ queryKey: ['department-duty-board'] });
    },
    onError: (err: any) => setErrorMsg(err.message || 'Failed to review LOA'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.post(`/loa/${id}/cancel`),
    onSuccess: () => {
      toast.info('LOA Cancelled', 'Your leave request has been cancelled.');
      queryClient.invalidateQueries({ queryKey: ['loa-requests'] });
    },
    onError: (err: any) => toast.error('Cancel Failed', err.message || 'Could not cancel LOA request'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <CalendarOff className="w-5 h-5 text-primary" />
            {adminMode ? 'LOA & Leave Approvals' : 'Leave of Absence (LOA)'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {adminMode
              ? 'Approve or reject member Leave of Absence requests (exempts approved members from weekly hour quotas)'
              : 'Submit Leave of Absence dates so command knows when you are away and excuses weekly hour quotas'}
          </p>
        </div>

        {!adminMode && (
          <Button
            variant="default"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setErrorMsg(null);
              setCreateOpen(true);
            }}
          >
            Request LOA
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-3.5 sm:p-4 flex items-center justify-between">
          <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
            {['pending', 'approved', 'rejected', 'all'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded text-xs font-medium capitalize cursor-pointer ${
                  statusFilter === st ? 'bg-card text-foreground font-semibold' : 'text-muted-foreground'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {loas?.length || 0} REQUESTS
          </Badge>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Leave Window</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reviewer Notes</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    Loading LOA requests...
                  </TableCell>
                </TableRow>
              ) : !loas || loas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    No LOA requests found for this filter.
                  </TableCell>
                </TableRow>
              ) : (
                loas.map((loa) => (
                  <TableRow key={loa.id}>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-foreground">{loa.memberName}</div>
                      <div className="text-[10px] font-mono text-muted-foreground">
                        {loa.emsId || 'N/A'} {loa.emsRank ? `• ${loa.emsRank}` : ''}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-foreground whitespace-nowrap">
                      {loa.startDate} → {loa.endDate}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[260px]">{loa.reason}</TableCell>
                    <TableCell>
                      {loa.status === 'approved' ? (
                        <Badge variant="success" className="text-[10px]">APPROVED</Badge>
                      ) : loa.status === 'rejected' ? (
                        <Badge variant="danger" className="text-[10px]">REJECTED</Badge>
                      ) : loa.status === 'cancelled' ? (
                        <Badge variant="neutral" className="text-[10px]">CANCELLED</Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">PENDING</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {loa.reviewNotes ? (
                        <div>
                          <div>{loa.reviewNotes}</div>
                          <div className="text-[10px] text-muted-foreground/70">by {loa.reviewedByName}</div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {adminMode && canApprove && loa.status === 'pending' && (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="default"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setSelectedLoa(loa);
                              setDecision('approved');
                              setReviewNotes('Approved by command');
                              setErrorMsg(null);
                              setReviewOpen(true);
                            }}
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setSelectedLoa(loa);
                              setDecision('rejected');
                              setReviewNotes('');
                              setErrorMsg(null);
                              setReviewOpen(true);
                            }}
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                          </Button>
                        </div>
                      )}
                      {!adminMode && (loa.status === 'pending' || loa.status === 'approved') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                          onClick={() => cancelMutation.mutate(loa.id)}
                        >
                          <Ban className="w-3.5 h-3.5 mr-1" /> Cancel
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Request Leave of Absence (LOA)"
        description="Submit dates you will be unavailable for duty."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({ startDate, endDate, reason });
          }}
          className="space-y-4"
        >
          {errorMsg && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Start Date *</label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">End Date *</label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-medium text-foreground block">Reason *</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Exams / IRL travel / personal schedule"
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" size="sm" isLoading={createMutation.isPending}>
              Submit LOA Request
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title={decision === 'approved' ? 'Approve LOA Request' : 'Reject LOA Request'}
        description={`${selectedLoa?.memberName} (${selectedLoa?.startDate} → ${selectedLoa?.endDate})`}
      >
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1 text-xs">
            <label className="font-medium text-foreground block">Command Review Notes *</label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Enter review notes..."
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setReviewOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={decision === 'approved' ? 'default' : 'destructive'}
              size="sm"
              isLoading={reviewMutation.isPending}
              disabled={reviewNotes.trim().length < 2}
              onClick={() => reviewMutation.mutate({ status: decision, reviewNotes: reviewNotes.trim() })}
            >
              Confirm {decision === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
