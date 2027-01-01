import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X, BookOpen, Search, Radio, DollarSign, ShieldAlert } from 'lucide-react';
import { api } from '../../api/client';
import { SopProtocol, SopCategory } from '@ems/shared';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';

interface SopQuickDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SopQuickDrawer: React.FC<SopQuickDrawerProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<'all' | SopCategory>('all');
  const [search, setSearch] = useState('');

  const { data: items, isLoading } = useQuery<SopProtocol[]>({
    queryKey: ['sop-protocols'],
    queryFn: () => api.get('/operations/sop'),
    enabled: isOpen,
  });

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = (items || []).filter((item) => {
    const matchTab = tab === 'all' || item.category === tab;
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      (item.code && item.code.toLowerCase().includes(q));
    return matchTab && matchSearch;
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onClose} />
      <aside
        className="relative z-10 w-full max-w-md bg-card border-l border-border h-full flex flex-col shadow-2xl"
        aria-label="Quick SOP and Billing Reference"
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-foreground leading-tight">
                Quick Reference Guide
              </h2>
              <p className="text-[11px] text-muted-foreground">
                10-Codes, Billing Prices & Medical SOPs
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            aria-label="Close reference drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-border space-y-3 shrink-0">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 10-code, treatment, or price..."
            icon={<Search className="w-3.5 h-3.5" />}
            autoFocus
          />

          <div className="flex flex-wrap gap-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'ten_codes', label: '10-Codes' },
              { id: 'billing', label: 'Billing' },
              { id: 'protocol', label: 'Protocols' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-muted-foreground">Loading guide...</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No reference items match "{search}".
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-lg border border-border/80 bg-muted/25 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.category === 'ten_codes' ? (
                      <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : item.category === 'billing' ? (
                      <DollarSign className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-primary shrink-0" />
                    )}
                    {item.code && (
                      <Badge variant="outline" className="font-mono text-[10px] px-1.5">
                        {item.code}
                      </Badge>
                    )}
                    <span className="text-xs font-semibold text-foreground truncate">
                      {item.title}
                    </span>
                  </div>
                  {item.amount !== null && item.amount !== undefined && (
                    <Badge variant="success" className="font-mono text-[10px] shrink-0">
                      ${item.amount.toLocaleString()}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
