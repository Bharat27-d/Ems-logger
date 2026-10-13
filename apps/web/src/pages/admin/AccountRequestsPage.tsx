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
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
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
    onSuccess: () => {
      setApproveModalOpen(false);
      setSelectedRequest(null);
      setReviewNotes('');
      setCustomEmsId('');
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['account-requests'] });
      queryClient.invalidateQueries({ queryKey: ['department-summary'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Approval failed');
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
      queryClient.invalidateQueries({ queryKey: ['account-requests'] });
      queryClient.invalidateQueries({ queryKey: ['department-summary'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Rejection failed');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-ems-500" />
            <span>Account Onboarding Requests</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Vet new Discord personnel, allocate unique EMS IDs, and grant initial department roles
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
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

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search candidate name or Discord ID..."
            className="w-full pl-9 pr-3 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
          />
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-3 px-4">Applicant</th>
                <th className="py-3 px-4">Discord ID</th>
                <th className="py-3 px-4">Submission Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Reviewer</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Retrieving onboarding requests...
                  </td>
                </tr>
              ) : filteredRequests?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No account requests matching the criteria.
                  </td>
                </tr>
              ) : (
                filteredRequests?.map((req) => (
                  <tr key={req.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {req.discordAvatarUrl ? (
                          <img
                            src={req.discordAvatarUrl}
                            alt={req.requestedDisplayName}
                            className="w-8 h-8 rounded-full border border-surface-border object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-white">
                            {req.requestedDisplayName?.substring(0, 2).toUpperCase() || 'EM'}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-white">{req.requestedDisplayName}</div>
                          <div className="text-[11px] text-slate-400">@{req.discordUsername}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {req.discordUserId}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {format(new Date(req.requestedAt), 'yyyy-MM-dd HH:mm')}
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
                    <td className="py-3 px-4 text-slate-400">
                      {req.reviewerName ? (
                        <div>
                          <span className="text-white">{req.reviewerName}</span>
                          {req.reviewNotes && (
                            <span className="block text-[10px] text-slate-500 truncate max-w-xs">
                              {req.reviewNotes}
                            </span>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {req.status === 'pending' && (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openApprove(req)}
                            icon={<CheckCircle className="w-3.5 h-3.5" />}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openReject(req)}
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

      {/* Approval Modal */}
      <Modal
        isOpen={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Approve Member Onboarding"
        description={`Grant departmental clearance to ${selectedRequest?.requestedDisplayName}`}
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
              Select Initial Role
            </label>
            <select
              value={selectedRoleIds[0] || 'role_ems_member'}
              onChange={(e) => setSelectedRoleIds([e.target.value])}
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
            >
              {roles?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.isSystemRole ? '(System Role)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Custom EMS ID Override (Optional)
            </label>
            <input
              type="text"
              value={customEmsId}
              onChange={(e) => setCustomEmsId(e.target.value)}
              placeholder="Leave empty for auto-incremented EMS ID (e.g. EMS-0001)"
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500 font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Format: EMS-XXXX. If omitted, next sequential ID will be safely allocated.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Review Notes (Audit Record)
            </label>
            <textarea
              rows={2}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Completed initial academy vetting and orientation."
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setApproveModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={approveMutation.isPending}
              onClick={() =>
                approveMutation.mutate({
                  initialRoleIds: selectedRoleIds,
                  customEmsId: customEmsId.trim() || undefined,
                  reviewNotes: reviewNotes.trim() || undefined,
                })
              }
              icon={<CheckCircle className="w-4 h-4" />}
            >
              Confirm Approval
            </Button>
          </div>
        </div>
      </Modal>

      {/* Rejection Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Account Request"
        description={`Provide mandatory rejection justification for ${selectedRequest?.requestedDisplayName}`}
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
              Rejection Reason (Visible to applicant)
            </label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="e.g. Did not meet minimum department prerequisite hours or failed background check."
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={rejectMutation.isPending}
              disabled={!reviewNotes.trim()}
              onClick={() =>
                rejectMutation.mutate({
                  reviewNotes: reviewNotes.trim(),
                })
              }
              icon={<XCircle className="w-4 h-4" />}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
