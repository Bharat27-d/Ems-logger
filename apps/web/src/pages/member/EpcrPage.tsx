import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileHeart, Plus, Search, DollarSign, Activity, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { PatientCareReport, EpcrOutcome } from '@ems/shared';
import { Card, CardContent } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Modal } from '../../components/ui/modal';
import { StatCard } from '../../components/ui/stat-card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../../components/ui/table';
import { toast } from '../../components/ui/toast';
import { format } from 'date-fns';

const OUTCOME_LABELS: Record<EpcrOutcome, { label: string; variant: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }> = {
  treated_on_scene: { label: 'Treated on Scene', variant: 'success' },
  transported: { label: 'Transported', variant: 'info' },
  icu_admitted: { label: 'ICU Admitted', variant: 'warning' },
  doa: { label: 'DOA', variant: 'danger' },
  refused_care: { label: 'Refused Care', variant: 'neutral' },
};

export const EpcrPage: React.FC = () => {
  const { hasPermission, isAdmin, isSupervisor } = useAuth();
  const queryClient = useQueryClient();
  const canViewAll = hasPermission('epcr.view_all') || isAdmin || isSupervisor;

  const [scope, setScope] = useState<'mine' | 'all'>(canViewAll ? 'all' : 'mine');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<PatientCareReport | null>(null);

  // Form state
  const [patientName, setPatientName] = useState('');
  const [patientCid, setPatientCid] = useState('');
  const [location, setLocation] = useState('');
  const [incidentType, setIncidentType] = useState('MVA / Traffic Collision');
  const [injuries, setInjuries] = useState('');
  const [treatmentGiven, setTreatmentGiven] = useState('');
  const [outcome, setOutcome] = useState<EpcrOutcome>('transported');
  const [hospital, setHospital] = useState('Pillbox Hill Medical Center');
  const [partnerName, setPartnerName] = useState('');
  const [billingAmount, setBillingAmount] = useState('750');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { data: config } = useQuery<{ stations: string[] }>({
    queryKey: ['operations-config'],
    queryFn: () => api.get('/operations/config'),
  });

  const { data: reports, isLoading } = useQuery<PatientCareReport[]>({
    queryKey: ['epcr-reports', scope, outcomeFilter, searchTerm],
    queryFn: () => {
      const params = new URLSearchParams({
        scope,
        outcome: outcomeFilter,
        ...(searchTerm ? { search: searchTerm } : {}),
      });
      return api.get(`/epcr?${params.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/epcr', payload),
    onSuccess: () => {
      setModalOpen(false);
      setPatientName('');
      setPatientCid('');
      setLocation('');
      setInjuries('');
      setTreatmentGiven('');
      setNotes('');
      setFormError(null);
      toast.success('ePCR Logged', 'Patient Care Report saved and linked to your record.');
      queryClient.invalidateQueries({ queryKey: ['epcr-reports'] });
      queryClient.invalidateQueries({ queryKey: ['my-attendance-summary'] });
    },
    onError: (err: any) => {
      setFormError(err.message || 'Failed to save report');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({
      patientName,
      patientCid: patientCid || null,
      location,
      incidentType,
      injuries,
      treatmentGiven,
      outcome,
      hospital: hospital || null,
      partnerName: partnerName || null,
      billingAmount: Number(billingAmount || 0),
      notes: notes || null,
    });
  };

  const totalCalls = reports?.length || 0;
  const totalBilling = (reports || []).reduce((acc, r) => acc + (r.billingAmount || 0), 0);
  const transportedOrIcu = (reports || []).filter(
    (r) => r.outcome === 'transported' || r.outcome === 'icu_admitted'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <FileHeart className="w-5 h-5 text-primary" />
            Patient Care Reports (ePCR)
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Log emergency medical calls, field treatments, hospital transports, and RP billing totals
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
        >
          Log Patient Report
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <StatCard
          title="Logged Calls"
          value={totalCalls}
          subtitle={scope === 'all' ? 'Department total (filtered)' : 'Your logged reports'}
          icon={<Activity className="w-3.5 h-3.5" />}
        />
        <StatCard
          title="Transports & ICU"
          value={transportedOrIcu}
          subtitle="Hospital admissions"
          icon={<FileHeart className="w-3.5 h-3.5" />}
          variant="success"
        />
        <StatCard
          title="Total Billing Logged"
          value={`$${totalBilling.toLocaleString()}`}
          subtitle="Combined medical invoices"
          icon={<DollarSign className="w-3.5 h-3.5" />}
        />
      </div>

      <Card>
        <CardContent className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {canViewAll && (
              <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
                <button
                  onClick={() => setScope('all')}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                    scope === 'all' ? 'bg-card text-foreground font-semibold' : 'text-muted-foreground'
                  }`}
                >
                  All Department
                </button>
                <button
                  onClick={() => setScope('mine')}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                    scope === 'mine' ? 'bg-card text-foreground font-semibold' : 'text-muted-foreground'
                  }`}
                >
                  My Reports
                </button>
              </div>
            )}

            <select
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-background border border-input rounded-md text-xs text-foreground"
            >
              <option value="all">All Outcomes</option>
              <option value="treated_on_scene">Treated on Scene</option>
              <option value="transported">Transported</option>
              <option value="icu_admitted">ICU Admitted</option>
              <option value="doa">DOA</option>
              <option value="refused_care">Refused Care</option>
            </select>
          </div>

          <div className="w-full md:w-72">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search patient, medic, location, injury..."
              icon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table className="border-0 rounded-none">
            <TableHeader>
              <TableRow>
                <TableHead>Date & Time</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Incident & Location</TableHead>
                <TableHead>Treatment</TableHead>
                <TableHead>Attending Medic</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead className="text-right">Billing</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    Loading Patient Care Reports...
                  </TableCell>
                </TableRow>
              ) : !reports || reports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                    No Patient Care Reports found. Click "Log Patient Report" to add one.
                  </TableCell>
                </TableRow>
              ) : (
                reports.map((r) => {
                  const outcomeInfo = OUTCOME_LABELS[r.outcome] || OUTCOME_LABELS.treated_on_scene;
                  return (
                    <TableRow
                      key={r.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedReport(r)}
                      title="Click to inspect full Patient Care Report"
                    >
                      <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(r.createdAt), 'dd MMM HH:mm')}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-semibold text-foreground">{r.patientName}</div>
                        {r.patientCid && <div className="text-[10px] font-mono text-muted-foreground">CID: {r.patientCid}</div>}
                      </TableCell>
                      <TableCell className="text-xs max-w-[200px]">
                        <div className="font-medium text-foreground truncate">{r.incidentType}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{r.location}</div>
                      </TableCell>
                      <TableCell className="text-xs max-w-[220px]">
                        <div className="text-foreground truncate">{r.injuries}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{r.treatmentGiven}</div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium text-foreground">{r.memberName}</div>
                        <div className="text-[10px] font-mono text-muted-foreground">
                          {r.emsId || 'N/A'} {r.partnerName ? `• w/ ${r.partnerName}` : ''}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={outcomeInfo.variant} className="text-[10px]">
                          {outcomeInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-emerald-400">
                        ${(r.billingAmount || 0).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Patient Care Report (ePCR)"
        description="Record incident details, treatments administered, and billing."
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Patient Name *</label>
              <Input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="e.g. John Doe" required />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Patient State ID / CID</label>
              <Input value={patientCid} onChange={(e) => setPatientCid(e.target.value)} placeholder="Optional CID" />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Incident Location *</label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Legion Square / Highway 1" required />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Incident Type *</label>
              <select
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
              >
                <option value="MVA / Traffic Collision">MVA / Traffic Collision</option>
                <option value="GSW / Shooting">GSW / Shooting</option>
                <option value="Stabbing / Laceration">Stabbing / Laceration</option>
                <option value="Fall / Blunt Trauma">Fall / Blunt Trauma</option>
                <option value="Cardiac / Respiratory">Cardiac / Respiratory</option>
                <option value="Overdose / Poisoning">Overdose / Poisoning</option>
                <option value="Drowning / Air Rescue">Drowning / Air Rescue</option>
                <option value="Other Medical">Other Medical</option>
              </select>
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-medium text-foreground block">Injuries / Assessment *</label>
            <Input
              value={injuries}
              onChange={(e) => setInjuries(e.target.value)}
              placeholder="e.g. Unconscious, GSW to left shoulder, moderate blood loss"
              required
            />
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-medium text-foreground block">Treatments Administered *</label>
            <textarea
              rows={2}
              value={treatmentGiven}
              onChange={(e) => setTreatmentGiven(e.target.value)}
              placeholder="e.g. Tourniquet applied, IV saline, morphine 5mg, transported to Pillbox ER"
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-xs text-foreground"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Outcome *</label>
              <select
                value={outcome}
                onChange={(e) => {
                  const next = e.target.value as EpcrOutcome;
                  setOutcome(next);
                  if (next === 'treated_on_scene' || next === 'refused_care') {
                    setHospital('');
                  } else if (!hospital) {
                    setHospital(config?.stations?.[0] || 'Pillbox Hill Medical Center');
                  }
                }}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
              >
                <option value="treated_on_scene">Treated on Scene</option>
                <option value="transported">Transported</option>
                <option value="icu_admitted">ICU Admitted</option>
                <option value="doa">DOA</option>
                <option value="refused_care">Refused Care</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Hospital</label>
              <select
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md text-xs text-foreground"
              >
                <option value="">None (Scene Only)</option>
                {(config?.stations || ['Pillbox Hill Medical Center', 'Sandy Shores Medical Center', 'Paleto Bay Care Center']).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Billing Amount ($)</label>
              <Input
                type="number"
                min={0}
                value={billingAmount}
                onChange={(e) => setBillingAmount(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Partner (Optional)</label>
              <Input value={partnerName} onChange={(e) => setPartnerName(e.target.value)} placeholder="Partner name if applicable" />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-foreground block">Additional Notes</label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="PD unit on scene, follow-up, etc." />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" size="sm" isLoading={createMutation.isPending} icon={<CheckCircle2 className="w-4 h-4" />}>
              Submit ePCR
            </Button>
          </div>
        </form>
      </Modal>

      {/* ePCR Full Report Inspector Modal */}
      <Modal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title={selectedReport ? `ePCR — ${selectedReport.patientName}` : 'ePCR Details'}
        description={
          selectedReport
            ? `Logged ${format(new Date(selectedReport.createdAt), 'dd MMM yyyy HH:mm')} by ${selectedReport.memberName}`
            : undefined
        }
        maxWidth="lg"
      >
        {selectedReport && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-md bg-muted/40 border border-border">
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">Incident</span>
                <span className="font-semibold text-foreground">{selectedReport.incidentType}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">Location</span>
                <span className="font-medium text-foreground">{selectedReport.location}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">Outcome</span>
                <span className="font-medium text-foreground">
                  {OUTCOME_LABELS[selectedReport.outcome]?.label || selectedReport.outcome}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[10px] uppercase">Hospital / Billing</span>
                <span className="font-mono text-emerald-400 font-semibold">
                  ${(selectedReport.billingAmount || 0).toLocaleString()}
                  {selectedReport.hospital ? ` • ${selectedReport.hospital}` : ''}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground font-medium block">Injuries / Assessment</span>
              <p className="p-2.5 rounded-md bg-card border border-border text-foreground">{selectedReport.injuries}</p>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground font-medium block">Treatments Administered</span>
              <p className="p-2.5 rounded-md bg-card border border-border text-foreground whitespace-pre-wrap">
                {selectedReport.treatmentGiven}
              </p>
            </div>

            {(selectedReport.partnerName || selectedReport.notes) && (
              <div className="space-y-1">
                <span className="text-muted-foreground font-medium block">Crew & Notes</span>
                <p className="p-2.5 rounded-md bg-card border border-border text-muted-foreground">
                  {selectedReport.partnerName ? `Partner: ${selectedReport.partnerName}. ` : ''}
                  {selectedReport.notes || ''}
                </p>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-border">
              <Button variant="outline" size="sm" onClick={() => setSelectedReport(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
