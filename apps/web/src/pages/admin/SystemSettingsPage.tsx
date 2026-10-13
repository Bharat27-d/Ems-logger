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
import { Button } from '../../components/ui/Button';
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

  const { data: settings, isLoading } = useQuery<SystemSettings>({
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
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
          <Settings className="w-5 h-5 text-ems-500" />
          <span>Department System Settings</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Configure operational parameters, reporting timezone boundaries, and EMS ID sequences
        </p>
      </div>

      {successMessage && (
        <div className="p-4 bg-emerald-950/80 border border-emerald-800 rounded-xl text-xs text-emerald-300 flex items-center gap-2.5">
          <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-rose-950/80 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Department Identity Card */}
        <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Shield className="w-4 h-4 text-ems-400" />
            <span>Department Identification</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Department Organization Name
              </label>
              <input
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="e.g. San Andreas Emergency Medical Services"
                className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white focus:outline-none focus:border-ems-500"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Reporting & Calculation Timezone (IANA)
              </label>
              <input
                type="text"
                value={reportingTimezone}
                onChange={(e) => setReportingTimezone(e.target.value)}
                placeholder="e.g. Asia/Kolkata or America/New_York"
                className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white font-mono focus:outline-none focus:border-ems-500"
                required
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Authoritative timezone used for midnight duty splits and weekly summaries.
              </p>
            </div>
          </div>
        </div>

        {/* EMS ID Format & Sequence */}
        <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Hash className="w-4 h-4 text-ems-400" />
            <span>EMS Identifier Allocation Format</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-300 mb-1">EMS ID Prefix</label>
              <input
                type="text"
                value={emsIdPrefix}
                onChange={(e) => setEmsIdPrefix(e.target.value.toUpperCase())}
                placeholder="e.g. EMS"
                className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white font-mono focus:outline-none focus:border-ems-500 uppercase"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Sequence Zero Padding (Digits)
              </label>
              <input
                type="number"
                min={3}
                max={8}
                value={emsIdPadding}
                onChange={(e) => setEmsIdPadding(Number(e.target.value))}
                className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white font-mono focus:outline-none focus:border-ems-500"
                required
              />
            </div>
          </div>

          <div className="p-3 bg-surface-card rounded-lg border border-surface-border text-xs text-slate-300">
            Preview format of next assigned EMS ID:{' '}
            <strong className="font-mono text-ems-400">
              {emsIdPrefix}-{String(1).padStart(emsIdPadding, '0')}
            </strong>
          </div>
        </div>

        {/* Operational Compliance Rules */}
        <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-ems-400" />
            <span>Duty Invariants & Operational Rules</span>
          </h2>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Maximum Shift Duration Warning Threshold (Hours)
              </label>
              <input
                type="number"
                min={4}
                max={48}
                value={maxSessionHoursWarning}
                onChange={(e) => setMaxSessionHoursWarning(Number(e.target.value))}
                className="w-full sm:w-48 px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white font-mono focus:outline-none focus:border-ems-500"
                required
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Shifts remaining open beyond this threshold will be flagged as anomalies for command review.
              </p>
            </div>

            <label className="flex items-center gap-3 cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={allowSelfCorrectionRequests}
                onChange={(e) => setAllowSelfCorrectionRequests(e.target.checked)}
                className="rounded border-slate-700 text-ems-600 focus:ring-ems-500 w-4 h-4"
              />
              <div>
                <span className="font-semibold text-white block">
                  Allow Member Shift Correction Requests
                </span>
                <span className="text-[11px] text-slate-400 block">
                  Permits personnel to submit interval corrections subject to supervisor approval.
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            size="md"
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
