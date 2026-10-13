import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  History,
  Filter,
  Eye,
  Search,
  Clock,
  Shield,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '../../api/client';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { AuditLog } from '@ems/shared';
import { format } from 'date-fns';

export const AuditLogsPage: React.FC = () => {
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const { data: logs, isLoading } = useQuery<AuditLog[]>({
    queryKey: ['audit-logs', targetTypeFilter],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: '100',
        ...(targetTypeFilter ? { targetType: targetTypeFilter } : {}),
      });
      return api.get(`/admin/audit-logs?${params.toString()}`);
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <History className="w-5 h-5 text-ems-500" />
            <span>Operational Audit Trail</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Append-only, immutable ledger of all administrative decisions, attendance changes, and role modifications
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-4 shadow-sm flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
          <Filter className="w-3.5 h-3.5" />
          <span>Target Category:</span>
        </div>

        <select
          value={targetTypeFilter}
          onChange={(e) => setTargetTypeFilter(e.target.value)}
          className="px-3 py-1.5 bg-surface-card border border-surface-border rounded-lg text-xs text-white focus:outline-none focus:border-ems-500"
        >
          <option value="">All Categories</option>
          <option value="session">Duty Sessions</option>
          <option value="user">Member Accounts</option>
          <option value="account_request">Account Onboarding</option>
          <option value="correction">Shift Corrections</option>
          <option value="role">Roles & Permissions</option>
          <option value="export">Report Exports</option>
          <option value="setting">System Settings</option>
        </select>
      </div>

      {/* Logs Table */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                <th className="py-3 px-4">Authoritative Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target Type</th>
                <th className="py-3 px-4">Target ID</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Loading audit trail records...
                  </td>
                </tr>
              ) : logs?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                logs?.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm:ss')}
                    </td>
                    <td className="py-3 px-4 font-medium text-white">
                      {log.actorDisplayName}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs text-ems-400 font-semibold">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="neutral">{log.targetType}</Badge>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {log.targetId.substring(0, 12)}...
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                      {log.reason || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedLog(log)}
                        icon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Metadata Inspector Modal */}
      <Modal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title="Audit Log Event Inspection"
        description={`Record ${selectedLog?.id}`}
      >
        <div className="space-y-3 text-xs font-mono">
          <div className="bg-surface-card p-3 rounded-lg border border-surface-border space-y-1">
            <div>
              <span className="text-slate-500">Timestamp: </span>
              <span className="text-white">{selectedLog?.timestamp}</span>
            </div>
            <div>
              <span className="text-slate-500">Actor: </span>
              <span className="text-white">
                {selectedLog?.actorDisplayName} ({selectedLog?.actorUid})
              </span>
            </div>
            <div>
              <span className="text-slate-500">Action: </span>
              <span className="text-ems-400 font-bold">{selectedLog?.action}</span>
            </div>
            <div>
              <span className="text-slate-500">Target: </span>
              <span className="text-white">
                {selectedLog?.targetType} : {selectedLog?.targetId}
              </span>
            </div>
            {selectedLog?.reason && (
              <div>
                <span className="text-slate-500">Reason: </span>
                <span className="text-amber-300">{selectedLog.reason}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-slate-400 font-sans mb-1 font-medium">
              Event Context & Diff Metadata
            </label>
            <pre className="p-3 bg-surface-darkest border border-surface-border rounded-lg text-slate-300 overflow-x-auto text-[11px] leading-relaxed">
              {JSON.stringify(selectedLog?.metadata || {}, null, 2)}
            </pre>
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="secondary" size="sm" onClick={() => setSelectedLog(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
