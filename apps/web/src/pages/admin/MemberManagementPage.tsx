import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Search,
  Filter,
  Shield,
  ShieldAlert,
  UserX,
  UserCheck,
  Edit,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { User, Role } from '@ems/shared';
import { useAuth } from '../../contexts/AuthContext';

export const MemberManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');

  // Selected Member for action
  const [selectedMember, setSelectedMember] = useState<User | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);

  // Form states
  const [displayName, setDisplayName] = useState('');
  const [emsId, setEmsId] = useState('');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Fetch Members
  const { data: members, isLoading } = useQuery<User[]>({
    queryKey: ['members-roster', searchTerm, statusFilter, roleFilter],
    queryFn: () => {
      const params = new URLSearchParams({
        ...(searchTerm ? { search: searchTerm } : {}),
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(roleFilter !== 'all' ? { roleId: roleFilter } : {}),
      });
      return api.get(`/members?${params.toString()}`);
    },
  });

  // Fetch Roles for selector
  const { data: roles } = useQuery<Role[]>({
    queryKey: ['roles-list'],
    queryFn: () => api.get('/roles'),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) =>
      api.patch(`/members/${selectedMember?.uid}`, payload),
    onSuccess: () => {
      setEditModalOpen(false);
      setSelectedMember(null);
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['members-roster'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Update failed');
    },
  });

  const suspendMutation = useMutation({
    mutationFn: (reason: string) =>
      api.post(`/members/${selectedMember?.uid}/suspend`, { reason }),
    onSuccess: () => {
      setSuspendModalOpen(false);
      setSelectedMember(null);
      setSuspendReason('');
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['members-roster'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Suspension failed');
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (uid: string) => api.post(`/members/${uid}/reactivate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members-roster'] });
    },
  });

  const openEdit = (member: User) => {
    setSelectedMember(member);
    setDisplayName(member.displayName || '');
    setEmsId(member.emsId || '');
    setSelectedRoleIds(member.roleIds || []);
    setActionError(null);
    setEditModalOpen(true);
  };

  const openSuspend = (member: User) => {
    setSelectedMember(member);
    setSuspendReason('');
    setActionError(null);
    setSuspendModalOpen(true);
  };

  const handleRoleToggle = (roleId: string) => {
    if (selectedRoleIds.includes(roleId)) {
      if (selectedRoleIds.length === 1) return; // Must have at least 1 role
      setSelectedRoleIds(selectedRoleIds.filter((id) => id !== roleId));
    } else {
      setSelectedRoleIds([...selectedRoleIds, roleId]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-ems-500" />
            <span>Department Member Roster</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Personnel profiles, role assignments, EMS ID allocation, and access suspensions
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="suspended">Suspended</option>
            <option value="pending">Pending</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
          >
            <option value="all">All Roles</option>
            {roles?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, Discord, or EMS ID..."
            className="w-full pl-9 pr-3 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
          />
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">EMS ID</th>
                <th className="py-3 px-4">Discord ID</th>
                <th className="py-3 px-4">Assigned Roles</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Loading personnel roster...
                  </td>
                </tr>
              ) : members?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No department members found matching the search.
                  </td>
                </tr>
              ) : (
                members?.map((m) => (
                  <tr key={m.uid} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {m.discordAvatarUrl ? (
                          <img
                            src={m.discordAvatarUrl}
                            alt={m.displayName}
                            className="w-8 h-8 rounded-full border border-surface-border object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-white">
                            {m.displayName?.substring(0, 2).toUpperCase() || 'EM'}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-white">{m.displayName}</div>
                          <div className="text-[11px] text-slate-400">@{m.discordUsername}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-ems-400">
                      {m.emsId || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">{m.discordUserId}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {m.roleIds?.map((rId) => (
                          <span
                            key={rId}
                            className="px-2 py-0.5 rounded bg-surface-card border border-surface-border text-[11px] text-slate-300"
                          >
                            {rId.replace('role_', '').replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {m.accountStatus === 'approved' ? (
                        <Badge variant="success">APPROVED</Badge>
                      ) : m.accountStatus === 'suspended' ? (
                        <Badge variant="danger">SUSPENDED</Badge>
                      ) : (
                        <Badge variant="warning">{m.accountStatus.toUpperCase()}</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(m)}
                          icon={<Edit className="w-3.5 h-3.5" />}
                        >
                          Edit
                        </Button>

                        {m.accountStatus === 'approved' && m.uid !== currentUser?.uid && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openSuspend(m)}
                            icon={<UserX className="w-3.5 h-3.5 text-rose-400" />}
                          >
                            Suspend
                          </Button>
                        )}

                        {m.accountStatus === 'suspended' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => reactivateMutation.mutate(m.uid)}
                            icon={<UserCheck className="w-3.5 h-3.5 text-emerald-400" />}
                          >
                            Reactivate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Member Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Member Information"
        description={`Update roles and profile for ${selectedMember?.displayName}`}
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
              Official Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Assigned EMS ID
            </label>
            <input
              type="text"
              value={emsId}
              onChange={(e) => setEmsId(e.target.value)}
              placeholder="e.g. EMS-0001"
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white font-mono focus:outline-none focus:border-ems-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Assigned Department Roles
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {roles?.map((r) => (
                <label
                  key={r.id}
                  className="flex items-center gap-2.5 p-2 bg-surface-card border border-surface-border rounded-lg cursor-pointer hover:bg-surface-hover/80 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedRoleIds.includes(r.id)}
                    onChange={() => handleRoleToggle(r.id)}
                    className="rounded border-slate-700 text-ems-600 focus:ring-ems-500"
                  />
                  <div>
                    <span className="font-semibold text-white">{r.name}</span>
                    <span className="text-[11px] text-slate-400 block">{r.description}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={updateMutation.isPending}
              onClick={() =>
                updateMutation.mutate({
                  displayName: displayName.trim() || undefined,
                  emsId: emsId.trim() || undefined,
                  roleIds: selectedRoleIds,
                })
              }
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      {/* Suspend Confirmation Modal */}
      <Modal
        isOpen={suspendModalOpen}
        onClose={() => setSuspendModalOpen(false)}
        title="Suspend Member Account"
        description={`Suspend ${selectedMember?.displayName} and revoke active token sessions.`}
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
              Administrative Justification for Suspension
            </label>
            <textarea
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="e.g. Disciplinary suspension pending internal affairs review."
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setSuspendModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={suspendMutation.isPending}
              disabled={!suspendReason.trim()}
              onClick={() => suspendMutation.mutate(suspendReason.trim())}
              icon={<UserX className="w-4 h-4" />}
            >
              Confirm Suspension
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
