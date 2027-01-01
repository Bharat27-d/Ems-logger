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
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Modal } from '../../components/ui/modal';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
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
      const wasEdit = !!editingRole;
      setRoleModalOpen(false);
      setEditingRole(null);
      setRoleName('');
      setRoleDescription('');
      setSelectedPermissionIds([]);
      setActionError(null);
      toast.success(wasEdit ? 'Role Updated' : 'Role Created', 'Permissions matrix saved.');
      queryClient.invalidateQueries({ queryKey: ['roles-list'] });
    },
    onError: (err: any) => {
      const msg = err.message || 'Saving role failed';
      setActionError(msg);
      toast.error('Save Role Failed', msg);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Role-Based Access Control
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure department roles, assign capability matrices, and manage granular permissions
          </p>
        </div>

        <Button onClick={openCreate} variant="default" size="sm" icon={<Plus className="w-4 h-4" />}>
          Create Custom Role
        </Button>
      </div>

      {/* Roles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {loadingRoles ? (
          <div className="col-span-full py-12 text-center text-muted-foreground text-xs">
            Loading roles and permissions...
          </div>
        ) : (
          roles?.map((role) => (
            <Card key={role.id} className="flex flex-col justify-between">
              <CardHeader className="p-4 pb-3">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h3 className="font-semibold text-foreground text-sm">{role.name}</h3>
                  {role.isSystemRole ? (
                    <Badge variant="neutral" className="gap-1 text-[10px]">
                      <Lock className="w-2.5 h-2.5" /> SYSTEM
                    </Badge>
                  ) : (
                    <Badge variant="info" className="text-[10px]">CUSTOM</Badge>
                  )}
                </div>

                <p className="text-xs text-muted-foreground line-clamp-2">
                  {role.description}
                </p>
              </CardHeader>

              <CardContent className="p-4 pt-0 space-y-3">
                <div className="text-[10px] font-mono text-muted-foreground">
                  ID: {role.id}
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2.5 border-t border-border/60">
                  <span>Granted Permissions:</span>
                  <span className="font-mono text-foreground font-semibold">
                    {role.permissionIds?.length || 0}
                  </span>
                </div>

                <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground">
                    {role.isActive ? 'Active' : 'Deactivated'}
                  </span>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(role)}
                    className="text-xs h-7 px-2"
                  >
                    <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                  </Button>
                </div>
              </CardContent>
            </Card>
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
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">Role Name</label>
            <Input
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g. Paramedic Field Officer"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-foreground">Description</label>
            <Input
              type="text"
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              placeholder="e.g. Advanced life support personnel authorized for field supervisor duties."
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Permission Capability Matrix
            </label>
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1 border border-border rounded-md p-3 bg-muted/20">
              {Array.from(permissionsByResource.entries()).map(([resource, perms]) => (
                <div key={resource} className="space-y-1">
                  <div className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-wider">
                    {resource}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {perms.map((p) => (
                      <label
                        key={p.id}
                        className="flex items-start gap-2 p-1.5 bg-card border border-border/60 rounded-md cursor-pointer hover:border-border text-xs text-foreground"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissionIds.includes(p.id)}
                          onChange={() => handlePermToggle(p.id)}
                          className="mt-0.5 rounded border-border text-primary focus:ring-ring"
                        />
                        <div>
                          <span className="font-medium text-foreground block text-xs">{p.name}</span>
                          <span className="text-[10px] font-mono text-muted-foreground">{p.key}</span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setRoleModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              isLoading={saveRoleMutation.isPending}
              disabled={roleName.trim().length < 2}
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
