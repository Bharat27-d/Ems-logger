import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, Trash2, Search, Radio, DollarSign, ShieldAlert, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { SopProtocol, SopCategory } from '@ems/shared';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Modal } from '../../components/ui/modal';
import { toast } from '../../components/ui/toast';

export const SopReferencePage: React.FC = () => {
  const { hasPermission, isAdmin, isSupervisor } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission('operations.manage') || isAdmin || isSupervisor;

  const [categoryFilter, setCategoryFilter] = useState<'all' | SopCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [category, setCategory] = useState<SopCategory>('billing');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { data: items, isLoading } = useQuery<SopProtocol[]>({
    queryKey: ['sop-protocols'],
    queryFn: () => api.get('/operations/sop'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/operations/sop', payload),
    onSuccess: () => {
      setModalOpen(false);
      setCode('');
      setTitle('');
      setAmount('');
      setDescription('');
      setFormError(null);
      toast.success('Reference Added', 'SOP / Billing entry saved.');
      queryClient.invalidateQueries({ queryKey: ['sop-protocols'] });
    },
    onError: (err: any) => setFormError(err.message || 'Failed to add entry'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/operations/sop/${id}`),
    onSuccess: () => {
      toast.info('Removed', 'SOP entry removed.');
      queryClient.invalidateQueries({ queryKey: ['sop-protocols'] });
    },
  });

  const filtered = (items || []).filter((item) => {
    const matchCat = categoryFilter === 'all' || item.category === categoryFilter;
    const term = searchTerm.toLowerCase();
    const matchSearch =
      !term ||
      item.title.toLowerCase().includes(term) ||
      item.description.toLowerCase().includes(term) ||
      (item.code && item.code.toLowerCase().includes(term));
    return matchCat && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            SOPs, Radio 10-Codes & Billing Guide
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quick in-shift medical RP protocols, standard hospital billing amounts, and radio call codes
          </p>
        </div>

        {canManage && (
          <Button
            variant="default"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
          >
            Add Reference Item
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-md border border-border p-0.5 bg-muted/40 text-xs">
            {[
              { id: 'all', label: 'All' },
              { id: 'ten_codes', label: '10-Codes' },
              { id: 'billing', label: 'Billing' },
              { id: 'protocol', label: 'SOP Protocols' },
              { id: 'fleet', label: 'Fleet Rules' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategoryFilter(tab.id as any)}
                className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${
                  categoryFilter === tab.id ? 'bg-card text-foreground font-semibold' : 'text-muted-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="w-full md:w-72">
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code, procedure, or rule..."
              icon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="py-12 text-center text-xs text-muted-foreground">Loading EMS SOPs & reference guide...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <Card key={item.id} className="border-border">
              <CardHeader className="py-3 px-4 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2 min-w-0">
                  {item.category === 'ten_codes' ? (
                    <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : item.category === 'billing' ? (
                    <DollarSign className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-primary shrink-0" />
                  )}
                  {item.code && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {item.code}
                    </Badge>
                  )}
                  <CardTitle className="text-xs font-semibold truncate">{item.title}</CardTitle>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.amount !== null && item.amount !== undefined && (
                    <Badge variant="success" className="font-mono text-[11px]">
                      ${item.amount.toLocaleString()}
                    </Badge>
                  )}
                  {canManage && (
                    <button
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="text-muted-foreground hover:text-destructive p-1 cursor-pointer"
                      title="Delete item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-4 text-xs text-muted-foreground leading-relaxed">
                {item.description}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add SOP / Billing / 10-Code Item"
        description="Visible to all approved EMS department personnel."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({
              category,
              code: code || null,
              title,
              amount: amount ? Number(amount) : null,
              description,
            });
          }}
          className="space-y-4 text-xs"
        >
          {formError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium block">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SopCategory)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md"
              >
                <option value="ten_codes">10-Codes</option>
                <option value="billing">Billing & Charges</option>
                <option value="protocol">SOP Protocol</option>
                <option value="fleet">Fleet Rules</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium block">Code (Optional)</label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 10-8 / MED-05" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium block">Title *</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Trauma Resuscitation" required />
            </div>
            {category === 'billing' && (
              <div className="space-y-1">
                <label className="font-medium block">Standard Amount ($)</label>
                <Input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="750" />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="font-medium block">Description / Procedure *</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" size="sm" isLoading={createMutation.isPending}>
              Save Item
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
