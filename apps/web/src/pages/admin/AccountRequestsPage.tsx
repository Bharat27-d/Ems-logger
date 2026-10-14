import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  UserCheck,
  CheckCircle,
  XCircle,
  Filter,
  Shield,
  AlertCircle,
  Search,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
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
import { AccountRequest, Role } from '@ems/shared';
import { format } from 'date-fns';

export const AccountRequestsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [searchTerm, setSearchTerm] = useState('');

  // Selected request for action
  const [selectedRequest, setSelectedRequest] = useState<AccountRequest | null>(null);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);

  // Form states
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>(['role_ems_member']);
  const [customEmsId, setCustomEmsId] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Fetch Requests
  const { data: requests, isLoading } = useQuery<AccountRequest[]>({
    queryKey: ['account-requests', statusFilter],
    queryFn: () => api.get(`/account-requests?status=${statusFilter}`),
  });

  // Fetch Roles for role assignment
  const { data: roles } = useQuery<Role[]>({
    queryKey: ['roles-list'],
    queryFn: () => api.get('/roles'),
  });

  const approveMutation = useMutation({
    mutationFn: (payload: any) =>
      api.post(`/account-requests/${selectedRequest?.id}/approve`, payload),
    onSuccess: (data: any) => {
      setApproveModalOpen(false);
      setSelectedRequest(null);
      setReviewNotes('');
      setCustomEmsId('');
      setActionError(null);
      toast.success('Account Approved', data?.message || 'Officer clearance granted and EMS ID allocated.');
      queryClient.invalidateQueries({ queryKey: ['account-requests'] });
      queryClient.invalidateQueries({ queryKey: ['department-summary'] });
    },
    onError: (err: any) => {
      let msg = err.message || 'Approval failed';
      if (err.details && Array.isArray(err.details) && err.details.length > 0) {
        msg = err.details.map((d: any) => `${d.field ? `${d.field}: ` : ''}${d.message}`).join(', ');
      }
      setActionError(msg);
      toast.error('Approval Failed', msg);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (payload: any) =>
      api.post(`/account-requests/${selectedRequest?.id}/reject`, payload),
    onSuccess: () => {
      setRejectModalOpen(false);
      setSelectedRequest(null);
      setReviewNotes('');
      setActionError(null);
      toast.warning('Account Request Rejected', 'The recruit application was rejected.');
      queryClient.invalidateQueries({ queryKey: ['account-requests'] });
      queryClient.invalidateQueries({ queryKey: ['department-summary'] });
    },
    onError: (err: any) => {
      let msg = err.message || 'Rejection failed';
      if (err.details && Array.isArray(err.details) && err.details.length > 0) {
        msg = err.details.map((d: any) => `${d.field ? `${d.field}: ` : ''}${d.message}`).join(', ');
      }
      setActionError(msg);
      toast.error('Rejection Failed', msg);
    },
  });

  const openApprove = (req: AccountRequest) => {
    setSelectedRequest(req);
    setSelectedRoleIds(['role_ems_member']);
    setCustomEmsId('');
    setReviewNotes('');
    setActionError(null);
    setApproveModalOpen(true);
  };

  const openReject = (req: AccountRequest) => {
    setSelectedRequest(req);
    setReviewNotes('');
    setActionError(null);
    setRejectModalOpen(true);
  };

  const filteredRequests = requests?.filter((r) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      r.requestedDisplayName?.toLowerCase().includes(s) ||
      r.discordUsername?.toLowerCase().includes(s) ||
      r.discordUserId?.includes(s)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary" />
            Account Onboarding Requests
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Vet new Discord personnel, allocate unique EMS IDs, and grant initial department roles
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            {filteredRequests?.length || 0} CANDIDATES
          </Badge>
        </div>
      </div>

      {/* Toolbar */}
      <Card>
        <CardContent className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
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
          </div>

          <div className="relative w-full sm:w-64">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search candidate name or Discord ID..."
              icon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
        </CardContent>
      </Card>

      {/* Requests Table */}
      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-48">Applicant</TableHead>
                <TableHead>Discord ID</TableHead>
                <TableHead>Submitted At</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reviewer</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    Retrieving onboarding requests...
                  </TableCell>
                </TableRow>
              ) : !filteredRequests || filteredRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    No account requests matching the criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredRequests.map((req) => (
                  <TableRow key={req.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {req.discordAvatarUrl ? (
                          <img
                            src={req.discordAvatarUrl}
                            alt={req.requestedDisplayName}
                            className="w-7 h-7 rounded-full border border-border object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-[10px] text-foreground shrink-0">
                            {req.requestedDisplayName?.substring(0, 2).toUpperCase() || 'EM'}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-xs text-foreground">{req.requestedDisplayName}</div>
                          <div className="text-[10px] text-muted-foreground">@{req.discordUsername}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {req.discordUserId}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(req.requestedAt), 'yyyy-MM-dd HH:mm')}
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
                    <TableCell className="text-xs text-muted-foreground">
                      {req.reviewerName ? (
                        <div>
                          <span className="text-foreground font-medium">{req.reviewerName}</span>
                          {req.reviewNotes && (
                            <span className="block text-[10px] text-muted-foreground truncate max-w-xs">
                              {req.reviewNotes}
                            </span>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {req.status === 'pending' && (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => openApprove(req)}
                            className="h-7 px-2.5 text-xs"
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" /> Approve
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => openReject(req)}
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

      {/* Approve Modal */}
      <Modal
        isOpen={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Approve Onboarding Request"
        description={`Approving ${selectedRequest?.requestedDisplayName}. Allocate EMS ID and assign department roles.`}
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">
              EMS ID Override (Leave blank to auto-generate)
            </label>
            <Input
              type="text"
              placeholder="e.g. EMS-104 (optional auto-increment)"
              value={customEmsId}
              onChange={(e) => setCustomEmsId(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Initial Assigned Roles
            </label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-2 border border-border rounded-md bg-muted/20">
              {roles?.map((r) => (
                <label key={r.id} className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRoleIds.includes(r.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedRoleIds([...selectedRoleIds, r.id]);
                      } else {
                        setSelectedRoleIds(selectedRoleIds.filter((id) => id !== r.id));
                      }
                    }}
                    className="rounded border-border text-primary focus:ring-ring"
                  />
                  <span>{r.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">
              Approval Notes (Optional internal record)
            </label>
            <Input
              type="text"
              placeholder="e.g. Recruited via Discord academy vetting"
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setApproveModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              isLoading={approveMutation.isPending}
              onClick={() =>
                approveMutation.mutate({
                  initialRoleIds: selectedRoleIds.length > 0 ? selectedRoleIds : ['role_ems_member'],
                  roleIds: selectedRoleIds.length > 0 ? selectedRoleIds : ['role_ems_member'],
                  customEmsId: customEmsId.trim() || undefined,
                  reviewNotes: reviewNotes.trim() || undefined,
                })
              }
            >
              Confirm Approval
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Onboarding Request"
        description={`Rejecting application for ${selectedRequest?.requestedDisplayName}.`}
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">
              Rejection Reason (Will be displayed to candidate upon login)
            </label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Failed department recruitment background check or invalid roleplay name"
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              isLoading={rejectMutation.isPending}
              onClick={() =>
                rejectMutation.mutate({
                  reviewNotes: reviewNotes.trim() || 'Application rejected by administration',
                })
              }
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
