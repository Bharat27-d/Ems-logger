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
import { Badge } from '../../components/ui/badge';
import { Modal } from '../../components/ui/modal';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <History className="w-5 h-5 text-primary" />
            Operational Audit Trail
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Append-only, immutable ledger of all administrative decisions, attendance changes, and role modifications
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            {logs?.length || 0} AUDIT ENTRIES
          </Badge>
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-3.5 sm:p-4 flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Target Category:</span>
          </div>

          <select
            value={targetTypeFilter}
            onChange={(e) => setTargetTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-background border border-input rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All Categories</option>
            <option value="session">Duty Sessions</option>
            <option value="user">Member Accounts</option>
            <option value="account_request">Account Onboarding</option>
            <option value="correction">Shift Corrections</option>
            <option value="loa">Leave of Absence (LOA)</option>
            <option value="epcr">Patient Care (ePCR)</option>
            <option value="announcement">Announcements</option>
            <option value="sop">SOP & Protocols</option>
            <option value="discipline">Discipline & Awards</option>
            <option value="role">Roles & Permissions</option>
            <option value="export">Report Exports</option>
            <option value="setting">System Settings</option>
          </select>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-44">Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target Category</TableHead>
                <TableHead>Target ID</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    Loading audit trail records...
                  </TableCell>
                </TableRow>
              ) : !logs || logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    No audit records found.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm:ss')}
                    </TableCell>
                    <TableCell className="font-medium text-xs text-foreground">
                      {log.actorDisplayName}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-primary font-medium">
                        {log.action}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="neutral" className="text-[10px]">{log.targetType}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {log.targetId.substring(0, 12)}...
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {log.reason || '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedLog(log)}
                        className="text-xs h-7 px-2"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" /> Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Metadata Inspector Modal */}
      <Modal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title="Audit Log Event Inspection"
        description={`Record ID: ${selectedLog?.id}`}
        maxWidth="lg"
      >
        <div className="space-y-3 text-xs font-mono">
          <div className="bg-muted/40 p-3 rounded-md border border-border space-y-1">
            <div>
              <span className="text-muted-foreground">Timestamp: </span>
              <span className="text-foreground">{selectedLog?.timestamp}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Actor: </span>
              <span className="text-foreground">
                {selectedLog?.actorDisplayName} ({selectedLog?.actorUid})
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Action: </span>
              <span className="text-primary font-semibold">{selectedLog?.action}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Target: </span>
              <span className="text-foreground">
                {selectedLog?.targetType} : {selectedLog?.targetId}
              </span>
            </div>
            {selectedLog?.reason && (
              <div>
                <span className="text-muted-foreground">Reason: </span>
                <span className="text-amber-400">{selectedLog.reason}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-muted-foreground font-sans mb-1 font-medium">
              Event Context & Diff Metadata
            </label>
            <pre className="p-3 bg-card border border-border rounded-md text-foreground overflow-x-auto text-[11px] leading-relaxed">
              {JSON.stringify(selectedLog?.metadata || {}, null, 2)}
            </pre>
          </div>

          <div className="flex justify-end pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
