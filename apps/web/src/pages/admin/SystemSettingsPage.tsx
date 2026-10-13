import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  Save,
  CheckCircle,
  AlertCircle,
  Globe,
  Hash,
  Clock,
  Shield,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { SystemSettings } from '@ems/shared';

export const SystemSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form states
  const [departmentName, setDepartmentName] = useState('');
  const [reportingTimezone, setReportingTimezone] = useState('Asia/Kolkata');
  const [emsIdPrefix, setEmsIdPrefix] = useState('EMS');
  const [emsIdPadding, setEmsIdPadding] = useState(4);
  const [allowSelfCorrectionRequests, setAllowSelfCorrectionRequests] = useState(true);
  const [maxSessionHoursWarning, setMaxSessionHoursWarning] = useState(16);

  const { data: settings } = useQuery<SystemSettings>({
    queryKey: ['system-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  useEffect(() => {
    if (settings) {
      setDepartmentName(settings.departmentName || '');
      setReportingTimezone(settings.reportingTimezone || 'Asia/Kolkata');
      setEmsIdPrefix(settings.emsIdPrefix || 'EMS');
      setEmsIdPadding(settings.emsIdPadding || 4);
      setAllowSelfCorrectionRequests(settings.allowSelfCorrectionRequests ?? true);
      setMaxSessionHoursWarning(settings.maxSessionHoursWarning || 16);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => api.patch('/admin/settings', payload),
    onSuccess: () => {
      setSuccessMessage('Department system settings updated successfully.');
      setErrorMessage(null);
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to update system settings');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      departmentName: departmentName.trim(),
      reportingTimezone: reportingTimezone.trim(),
      emsIdPrefix: emsIdPrefix.trim().toUpperCase(),
      emsIdPadding: Number(emsIdPadding),
      allowSelfCorrectionRequests,
      maxSessionHoursWarning: Number(maxSessionHoursWarning),
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary" />
            Department System Settings
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure operational parameters, reporting timezone boundaries, and EMS ID sequences
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-md text-xs text-emerald-400 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Department Identity Card */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-border/60">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-primary" />
              Department Identification
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <label className="block font-medium text-foreground">
                  Department Organization Name
                </label>
                <Input
                  type="text"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  placeholder="e.g. San Andreas Emergency Medical Services"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block font-medium text-foreground">
                  Reporting & Calculation Timezone (IANA)
                </label>
                <Input
                  type="text"
                  value={reportingTimezone}
                  onChange={(e) => setReportingTimezone(e.target.value)}
                  placeholder="e.g. Asia/Kolkata or America/New_York"
                  className="font-mono"
                  required
                />
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Authoritative timezone used for midnight duty splits and weekly summaries.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* EMS ID Format & Sequence */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-border/60">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Hash className="w-3.5 h-3.5 text-primary" />
              EMS Identifier Allocation Format
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <label className="block font-medium text-foreground">EMS ID Prefix</label>
                <Input
                  type="text"
                  value={emsIdPrefix}
                  onChange={(e) => setEmsIdPrefix(e.target.value.toUpperCase())}
                  placeholder="e.g. EMS"
                  className="font-mono uppercase"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block font-medium text-foreground">
                  Sequence Zero Padding (Digits)
                </label>
                <Input
                  type="number"
                  min={3}
                  max={8}
                  value={emsIdPadding}
                  onChange={(e) => setEmsIdPadding(Number(e.target.value))}
                  className="font-mono"
                  required
                />
              </div>
            </div>

            <div className="p-3 bg-muted/40 rounded-md border border-border text-xs text-foreground flex items-center justify-between">
              <span className="text-muted-foreground">Preview of next generated EMS ID:</span>
              <strong className="font-mono text-primary">
                {emsIdPrefix}-{String(1).padStart(emsIdPadding, '0')}
              </strong>
            </div>
          </CardContent>
        </Card>

        {/* Operational Compliance Rules */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-border/60">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-primary" />
              Duty Invariants & Operational Rules
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            <div className="space-y-1">
              <label className="block font-medium text-foreground">
                Maximum Shift Duration Warning Threshold (Hours)
              </label>
              <Input
                type="number"
                min={4}
                max={48}
                value={maxSessionHoursWarning}
                onChange={(e) => setMaxSessionHoursWarning(Number(e.target.value))}
                className="w-full sm:w-48 font-mono"
                required
              />
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Shifts remaining open beyond this threshold will be flagged as anomalies for command review.
              </p>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={allowSelfCorrectionRequests}
                onChange={(e) => setAllowSelfCorrectionRequests(e.target.checked)}
                className="mt-0.5 rounded border-border text-primary focus:ring-ring w-4 h-4"
              />
              <div>
                <span className="font-medium text-foreground block">
                  Allow Member Shift Correction Requests
                </span>
                <span className="text-[11px] text-muted-foreground block">
                  Permits personnel to submit interval corrections subject to supervisor approval.
                </span>
              </div>
            </label>
          </CardContent>
        </Card>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="default"
            size="default"
            isLoading={updateMutation.isPending}
            icon={<Save className="w-4 h-4" />}
          >
            Save Department Settings
          </Button>
        </div>
      </form>
    </div>
  );
};
