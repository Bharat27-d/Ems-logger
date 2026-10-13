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
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Department Member Roster
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Personnel profiles, role assignments, EMS ID allocation, and access suspensions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            {members?.length || 0} TOTAL MEMBERS
          </Badge>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-background border border-input rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="all">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
              <option value="pending">Pending</option>
            </select>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-background border border-input rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="all">All Department Roles</option>
              {roles?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full md:w-72">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, Discord, or EMS ID..."
              icon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
        </CardContent>
      </Card>

      {/* Members Table */}
      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-48">Member</TableHead>
                <TableHead>EMS ID</TableHead>
                <TableHead>Discord ID</TableHead>
                <TableHead>Assigned Roles</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    Loading personnel roster...
                  </TableCell>
                </TableRow>
              ) : !members || members.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    No department members found matching the search.
                  </TableCell>
                </TableRow>
              ) : (
                members.map((m) => (
                  <TableRow key={m.uid}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {m.discordAvatarUrl ? (
                          <img
                            src={m.discordAvatarUrl}
                            alt={m.displayName}
                            className="w-7 h-7 rounded-full border border-border object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-[10px] text-foreground shrink-0">
                            {m.displayName?.substring(0, 2).toUpperCase() || 'EM'}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-xs text-foreground">{m.displayName}</div>
                          <div className="text-[10px] text-muted-foreground">@{m.discordUsername}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {m.emsId || '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{m.discordUserId}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {m.roleIds?.map((rId) => (
                          <span
                            key={rId}
                            className="px-1.5 py-0.2 rounded bg-secondary text-secondary-foreground border border-border text-[10px] font-medium"
                          >
                            {rId.replace('role_', '').replace(/_/g, ' ').toUpperCase()}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      {m.accountStatus === 'approved' ? (
                        <Badge variant="success" dot className="text-[10px]">
                          APPROVED
                        </Badge>
                      ) : m.accountStatus === 'suspended' ? (
                        <Badge variant="danger" dot className="text-[10px]">
                          SUSPENDED
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">PENDING</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(m)}
                          className="h-7 px-2 text-xs"
                        >
                          <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                        </Button>

                        {m.accountStatus === 'approved' && m.uid !== currentUser?.uid && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => openSuspend(m)}
                            className="h-7 px-2 text-xs"
                          >
                            <UserX className="w-3.5 h-3.5 mr-1" /> Suspend
                          </Button>
                        )}

                        {m.accountStatus === 'suspended' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => reactivateMutation.mutate(m.uid)}
                            isLoading={reactivateMutation.isPending}
                            className="h-7 px-2 text-xs"
                          >
                            <UserCheck className="w-3.5 h-3.5 mr-1" /> Reactivate
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Member Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Member Profile & Roles"
        description={`Updating credentials for ${selectedMember?.displayName}.`}
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">Display Name</label>
            <Input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">EMS Badge ID</label>
            <Input
              type="text"
              value={emsId}
              onChange={(e) => setEmsId(e.target.value)}
              placeholder="e.g. EMS-101"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">Assigned Roles</label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-2 border border-border rounded-md bg-muted/20">
              {roles?.map((r) => (
                <label key={r.id} className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRoleIds.includes(r.id)}
                    onChange={() => handleRoleToggle(r.id)}
                    className="rounded border-border text-primary focus:ring-ring"
                  />
                  <span>{r.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              isLoading={updateMutation.isPending}
              onClick={() =>
                updateMutation.mutate({
                  displayName,
                  emsId,
                  roleIds: selectedRoleIds,
                })
              }
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      {/* Suspend Member Modal */}
      <Modal
        isOpen={suspendModalOpen}
        onClose={() => setSuspendModalOpen(false)}
        title="Suspend Member Account"
        description={`Suspend ${selectedMember?.displayName}'s access. They will not be able to clock in.`}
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
              Official Suspension Reason
            </label>
            <textarea
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="e.g. Disciplinary suspension pending IA review for protocol breach"
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setSuspendModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              isLoading={suspendMutation.isPending}
              onClick={() => suspendMutation.mutate(suspendReason)}
            >
              Confirm Suspension
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
