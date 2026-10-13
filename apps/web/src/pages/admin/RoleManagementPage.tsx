import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  Plus,
  Edit,
  Check,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Role, Permission } from '@ems/shared';

export const RoleManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);

  // Form states
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  // Fetch Roles
  const { data: roles, isLoading: loadingRoles } = useQuery<Role[]>({
    queryKey: ['roles-list'],
    queryFn: () => api.get('/roles'),
  });

  // Fetch All Permissions
  const { data: permissions } = useQuery<Permission[]>({
    queryKey: ['permissions-list'],
    queryFn: () => api.get('/permissions'),
  });

  const saveRoleMutation = useMutation({
    mutationFn: (payload: any) => {
      if (editingRole) {
        return api.patch(`/roles/${editingRole.id}`, payload);
      }
      return api.post('/roles', payload);
    },
    onSuccess: () => {
      setRoleModalOpen(false);
      setEditingRole(null);
      setRoleName('');
      setRoleDescription('');
      setSelectedPermissionIds([]);
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['roles-list'] });
    },
    onError: (err: any) => {
      setActionError(err.message || 'Saving role failed');
    },
  });

  const openCreate = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDescription('');
    setSelectedPermissionIds([]);
    setActionError(null);
    setRoleModalOpen(true);
  };

  const openEdit = (role: Role) => {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDescription(role.description);
    setSelectedPermissionIds(role.permissionIds || []);
    setActionError(null);
    setRoleModalOpen(true);
  };

  const handlePermToggle = (permId: string) => {
    if (selectedPermissionIds.includes(permId)) {
      setSelectedPermissionIds(selectedPermissionIds.filter((id) => id !== permId));
    } else {
      setSelectedPermissionIds([...selectedPermissionIds, permId]);
    }
  };

  // Group permissions by resource for matrix display
  const permissionsByResource = React.useMemo(() => {
    if (!permissions) return new Map<string, Permission[]>();
    const map = new Map<string, Permission[]>();
    for (const p of permissions) {
      const list = map.get(p.resource) || [];
      list.push(p);
      map.set(p.resource, list);
    }
    return map;
  }, [permissions]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Shield className="w-5 h-5 text-ems-500" />
            <span>Role-Based Access Control</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure department roles, assign capability matrices, and manage granular permissions
          </p>
        </div>

        <Button onClick={openCreate} variant="primary" size="sm" icon={<Plus className="w-4 h-4" />}>
          Create Custom Role
        </Button>
      </div>

      {/* Roles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loadingRoles ? (
          <div className="col-span-full py-12 text-center text-slate-500 text-xs">
            Loading roles and permissions...
          </div>
        ) : (
          roles?.map((role) => (
            <div
              key={role.id}
              className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-white text-base">{role.name}</h3>
                  {role.isSystemRole ? (
                    <Badge variant="neutral" className="gap-1">
                      <Lock className="w-2.5 h-2.5" /> SYSTEM
                    </Badge>
                  ) : (
                    <Badge variant="info">CUSTOM</Badge>
                  )}
                </div>

                <p className="text-xs text-slate-400 mb-4 line-clamp-2">
                  {role.description}
                </p>

                <div className="text-[11px] font-mono text-slate-500 mb-3">
                  ID: {role.id}
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-300 font-medium pb-4 border-b border-surface-border">
                  <span>Granted Permissions:</span>
                  <span className="font-mono text-ems-400 font-bold">
                    {role.permissionIds?.length || 0}
                  </span>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">
                  {role.isActive ? 'Active' : 'Deactivated'}
                </span>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openEdit(role)}
                  icon={<Edit className="w-3.5 h-3.5" />}
                  className="text-xs"
                >
                  Edit Role
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Role Create/Edit Modal */}
      <Modal
        isOpen={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : 'Create Department Role'}
        description="Select capabilities granted to personnel holding this role."
        maxWidth="lg"
      >
        <div className="space-y-4">
          {actionError && (
            <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Role Name</label>
            <input
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g. Paramedic Field Officer"
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
            <input
              type="text"
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              placeholder="e.g. Advanced life support personnel authorized for field supervisor duties."
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Permission Capability Matrix
            </label>
            <div className="space-y-4 max-h-64 overflow-y-auto pr-2 border border-surface-border rounded-xl p-3 bg-surface-card/40">
              {Array.from(permissionsByResource.entries()).map(([resource, perms]) => (
                <div key={resource} className="space-y-1.5">
                  <div className="text-[11px] font-mono font-semibold text-ems-400 uppercase tracking-wider">
                    {resource}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perms.map((p) => (
                      <label
                        key={p.id}
                        className="flex items-start gap-2 p-2 bg-surface-card border border-surface-border rounded-lg cursor-pointer hover:bg-surface-hover/80 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissionIds.includes(p.id)}
                          onChange={() => handlePermToggle(p.id)}
                          className="mt-0.5 rounded border-slate-700 text-ems-600 focus:ring-ems-500"
                        />
                        <div>
                          <span className="font-semibold text-white block">{p.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{p.key}</span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setRoleModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={saveRoleMutation.isPending}
              onClick={() =>
                saveRoleMutation.mutate({
                  name: roleName.trim(),
                  description: roleDescription.trim(),
                  permissionIds: selectedPermissionIds,
                })
              }
            >
              {editingRole ? 'Save Role Updates' : 'Create Role'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
