import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  Save,
  CheckCircle,
  AlertCircle,
  Hash,
  Clock,
  Shield,
  Bell,
  Truck,
  Send,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { toast } from '../../components/ui/toast';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { SystemSettings } from '@ems/shared';

export const SystemSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Core Form states
  const [departmentName, setDepartmentName] = useState('');
  const [reportingTimezone, setReportingTimezone] = useState('Asia/Kolkata');
  const [emsIdPrefix, setEmsIdPrefix] = useState('EMS');
  const [emsIdPadding, setEmsIdPadding] = useState(4);
  const [allowSelfCorrectionRequests, setAllowSelfCorrectionRequests] = useState(true);
  const [maxSessionHoursWarning, setMaxSessionHoursWarning] = useState(16);

  // RP Operations & Webhook states
  const [stationsText, setStationsText] = useState('');
  const [unitsText, setUnitsText] = useState('');
  const [ranksText, setRanksText] = useState('');
  const [certificationsText, setCertificationsText] = useState('');
  const [defaultWeeklyQuotaHours, setDefaultWeeklyQuotaHours] = useState(6);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState('');
  const [discordNotifyClockEvents, setDiscordNotifyClockEvents] = useState(true);
  const [discordNotifyRequests, setDiscordNotifyRequests] = useState(true);
  const [discordNotifyOverdue, setDiscordNotifyOverdue] = useState(true);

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
      setStationsText((settings.stations || []).join(', '));
      setUnitsText((settings.units || []).join(', '));
      setRanksText((settings.ranks || []).join(', '));
      setCertificationsText((settings.certificationsList || []).join(', '));
      setDefaultWeeklyQuotaHours(settings.defaultWeeklyQuotaHours ?? 6);
      setDiscordWebhookUrl(settings.discordWebhookUrl || '');
      setDiscordNotifyClockEvents(settings.discordNotifyClockEvents ?? true);
      setDiscordNotifyRequests(settings.discordNotifyRequests ?? true);
      setDiscordNotifyOverdue(settings.discordNotifyOverdue ?? true);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => api.patch('/admin/settings', payload),
    onSuccess: () => {
      setSuccessMessage('Department system settings updated successfully.');
      setErrorMessage(null);
      toast.success('Settings Saved', 'Department configuration updated.');
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      queryClient.invalidateQueries({ queryKey: ['operations-config'] });
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      const msg = err.message || 'Failed to update system settings';
      setErrorMessage(msg);
      toast.error('Save Failed', msg);
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: () => api.post('/admin/settings/test-webhook', { discordWebhookUrl }),
    onSuccess: () => {
      toast.success('Webhook Delivered', 'Check your Discord channel for the test embed.');
    },
    onError: (err: any) => {
      toast.error('Webhook Test Failed', err.message || 'Could not reach Discord webhook URL');
    },
  });

  const parseCsv = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      departmentName: departmentName.trim(),
      reportingTimezone: reportingTimezone.trim(),
      emsIdPrefix: emsIdPrefix.trim().toUpperCase(),
      emsIdPadding: Number(emsIdPadding),
      allowSelfCorrectionRequests,
      maxSessionHoursWarning: Number(maxSessionHoursWarning),
      stations: parseCsv(stationsText),
      units: parseCsv(unitsText),
      ranks: parseCsv(ranksText),
      certificationsList: parseCsv(certificationsText),
      defaultWeeklyQuotaHours: Number(defaultWeeklyQuotaHours),
      discordWebhookUrl: discordWebhookUrl.trim() || null,
      discordNotifyClockEvents,
      discordNotifyRequests,
      discordNotifyOverdue,
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary" />
            Department System Settings
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure operational parameters, RP units/hospitals/ranks, weekly quotas, and Discord webhooks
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
                <label className="block font-medium text-foreground">Department Organization Name</label>
                <Input
                  type="text"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block font-medium text-foreground">Reporting & Calculation Timezone (IANA)</label>
                <Input
                  type="text"
                  value={reportingTimezone}
                  onChange={(e) => setReportingTimezone(e.target.value)}
                  className="font-mono"
                  required
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* EMS ID Format */}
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
                  className="font-mono uppercase"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block font-medium text-foreground">Sequence Zero Padding (Digits)</label>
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

        {/* RP Dispatch Presets & Quotas */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-border/60">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Truck className="w-3.5 h-3.5 text-primary" />
              RP Units, Hospitals, Ranks & Weekly Quota
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            <div className="space-y-1">
              <label className="block font-medium text-foreground">Hospitals / Stations (comma-separated)</label>
              <Input
                value={stationsText}
                onChange={(e) => setStationsText(e.target.value)}
                placeholder="Pillbox Hill Medical Center, Sandy Shores Medical Center, Paleto Bay Care Center"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-foreground">Fleet Units / Callsigns (comma-separated)</label>
              <Input
                value={unitsText}
                onChange={(e) => setUnitsText(e.target.value)}
                placeholder="Rescue-1, Rescue-2, Medic-10, MedEvac-1, Command-1"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-medium text-foreground">Department Ranks (comma-separated)</label>
                <Input
                  value={ranksText}
                  onChange={(e) => setRanksText(e.target.value)}
                  placeholder="Cadet, EMT-Basic, Paramedic, Lieutenant, Chief"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-medium text-foreground">Certifications (comma-separated)</label>
                <Input
                  value={certificationsText}
                  onChange={(e) => setCertificationsText(e.target.value)}
                  placeholder="FTO, MedEvac Pilot, Surgical, Search & Rescue"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-foreground">Default Weekly Duty Quota (Hours)</label>
              <Input
                type="number"
                min={0}
                max={168}
                value={defaultWeeklyQuotaHours}
                onChange={(e) => setDefaultWeeklyQuotaHours(Number(e.target.value))}
                className="w-full sm:w-48 font-mono"
              />
            </div>
          </CardContent>
        </Card>

        {/* Discord Webhook Alerts */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-border/60">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-primary" />
              One-Way Discord Webhook Alerts (Standalone)
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-medium text-foreground">Discord Channel Webhook URL</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="url"
                  value={discordWebhookUrl}
                  onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="font-mono flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={testWebhookMutation.isPending}
                  disabled={!discordWebhookUrl.trim()}
                  onClick={() => testWebhookMutation.mutate()}
                  icon={<Send className="w-3.5 h-3.5" />}
                >
                  Test Webhook
                </Button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordNotifyClockEvents}
                  onChange={(e) => setDiscordNotifyClockEvents(e.target.checked)}
                  className="rounded border-border"
                />
                <span>Notify on Clock-In & Clock-Out events</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordNotifyRequests}
                  onChange={(e) => setDiscordNotifyRequests(e.target.checked)}
                  className="rounded border-border"
                />
                <span>Notify on Onboarding, Corrections, Missed Shifts & LOA requests</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordNotifyOverdue}
                  onChange={(e) => setDiscordNotifyOverdue(e.target.checked)}
                  className="rounded border-border"
                />
                <span>Notify on Supervisor Force Clock-Out / Overdue Alerts</span>
              </label>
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
                  Allow Member Shift Correction & Missed Shift Requests
                </span>
                <span className="text-[11px] text-muted-foreground block">
                  Permits personnel to submit interval corrections and missed shifts subject to supervisor approval.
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
