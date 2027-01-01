import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  Filter,
  CheckCircle,
  FileText,
  Clock,
  Users,
} from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { toast } from '../../components/ui/toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../components/ui/table';
import { User, DailyDutyAllocation, WeeklyDutyAllocation } from '@ems/shared';

export const ReportsExportPage: React.FC = () => {
  const [period, setPeriod] = useState<string>('current_week');
  const [selectedMemberUid, setSelectedMemberUid] = useState<string>('');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');

  // Fetch Members for filter dropdown
  const { data: members } = useQuery<User[]>({
    queryKey: ['members-roster-export'],
    queryFn: () => api.get('/members?status=approved'),
  });

  // Fetch Live Daily Allocations
  const { data: dailyData, isLoading: loadingDaily } = useQuery<DailyDutyAllocation[]>({
    queryKey: ['reports-daily-preview'],
    queryFn: () => api.get('/reports/daily'),
  });

  // Fetch Live Weekly Allocations
  const { data: weeklyData, isLoading: loadingWeekly } = useQuery<WeeklyDutyAllocation[]>({
    queryKey: ['reports-weekly-preview'],
    queryFn: () => api.get('/reports/weekly'),
  });

  const handleDownload = async () => {
    if (period === 'custom') {
      if (!customStartDate || !customEndDate) {
        toast.warning('Date Range Required', 'Please select both start and end dates for custom export.');
        return;
      }
      if (customEndDate < customStartDate) {
        toast.warning('Invalid Date Range', 'End date must be on or after start date.');
        return;
      }
    }

    setIsExporting(true);
    try {
      const payload = {
        period,
        memberUid: selectedMemberUid || undefined,
        startDate: period === 'custom' ? customStartDate : undefined,
        endDate: period === 'custom' ? customEndDate : undefined,
        reportType: 'full_workbook',
      };

      const dateStr = new Date().toISOString().substring(0, 10);
      await api.download(
        '/reports/export',
        payload,
        `EMS_Duty_Attendance_Report_${dateStr}.xlsx`
      );
      toast.success('Workbook Exported', 'Your 5-worksheet Excel report has been downloaded.');
    } catch (err: any) {
      console.error('Export download error:', err);
      toast.error('Export Failed', err?.message || 'Failed to generate Excel report. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            Attendance Reports & Excel Exports
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Generate office-ready 5-worksheet Excel workbooks (.xlsx) with boundary-split duty allocations
          </p>
        </div>

        <Button
          onClick={handleDownload}
          variant="default"
          size="sm"
          isLoading={isExporting}
          icon={<Download className="w-4 h-4" />}
          className="shadow-xs"
        >
          Export Workbook (.xlsx)
        </Button>
      </div>

      {/* Export Controls Card */}
      <Card>
        <CardHeader className="py-3.5 px-5 border-b border-border/60">
          <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Export Parameters & Filter Configuration
          </CardTitle>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1">
              <label className="block font-medium text-foreground">Reporting Period</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="current_week">Current Reporting Week</option>
                <option value="previous_week">Previous Reporting Week</option>
                <option value="last_7_days">Rolling 7 Days</option>
                <option value="last_14_days">Rolling 14 Days</option>
                <option value="custom">Custom Date Range</option>
                <option value="all">Lifetime Records (All)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-foreground">Target Member Filter</label>
              <select
                value={selectedMemberUid}
                onChange={(e) => setSelectedMemberUid(e.target.value)}
                className="w-full px-3 py-2 bg-background/50 border border-input rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">All Department Members</option>
                {members?.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName} ({m.emsId || 'No ID'})
                  </option>
                ))}
              </select>
            </div>

            {period === 'custom' && (
              <>
                <div className="space-y-1">
                  <label className="block font-medium text-foreground">Start Date</label>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-background/50 border border-input rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-medium text-foreground">End Date</label>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-background/50 border border-input rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              </>
            )}
          </div>

          {/* Worksheets Information Badge Bar */}
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground mr-1">Workbook Sections:</span>
            <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground border border-border font-mono">
              1. Attendance Details
            </span>
            <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground border border-border font-mono">
              2. Daily Summary
            </span>
            <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground border border-border font-mono">
              3. Weekly Summary
            </span>
            <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground border border-border font-mono">
              4. Member Summary
            </span>
            <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground border border-border font-mono">
              5. Export Information
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Live Allocation Preview Card */}
      <Card>
        <CardHeader className="py-3 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
            <button
              onClick={() => setActiveTab('daily')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'daily'
                  ? 'bg-card text-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Daily Allocations Preview (Midnight Split)
            </button>
            <button
              onClick={() => setActiveTab('weekly')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'weekly'
                  ? 'bg-card text-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Weekly Allocations Preview (Monday Split)
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {activeTab === 'daily' ? (
            <Table className="border-0 rounded-none">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">Calendar Date</TableHead>
                  <TableHead>Member</TableHead>
                  <TableHead>EMS ID</TableHead>
                  <TableHead>Allocated Minutes</TableHead>
                  <TableHead>Allocated Hours</TableHead>
                  <TableHead>Session Count</TableHead>
                  <TableHead className="text-right">Timezone</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingDaily ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                      Loading daily duty allocations...
                    </TableCell>
                  </TableRow>
                ) : !dailyData || dailyData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                      No daily allocations recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  dailyData.slice(0, 50).map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-xs font-medium text-foreground">{row.date}</TableCell>
                      <TableCell className="text-xs text-foreground">{row.memberName}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.emsId || 'N/A'}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.allocatedMinutes}m</TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-emerald-400">
                        {row.allocatedHours.toFixed(2)}h
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.sessionCount}</TableCell>
                      <TableCell className="text-right font-mono text-[10px] text-muted-foreground">{row.timezone}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
            <Table className="border-0 rounded-none">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">Week Period (Mon-Sun)</TableHead>
                  <TableHead>Member</TableHead>
                  <TableHead>EMS ID</TableHead>
                  <TableHead>Weekly Total Hours</TableHead>
                  <TableHead>Completed Shifts</TableHead>
                  <TableHead className="text-right">Open Sessions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingWeekly ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                      Loading weekly duty allocations...
                    </TableCell>
                  </TableRow>
                ) : !weeklyData || weeklyData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                      No weekly allocations recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  weeklyData.slice(0, 50).map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-xs font-medium text-foreground">
                        {row.weekStart} → {row.weekEnd}
                      </TableCell>
                      <TableCell className="text-xs text-foreground">{row.memberName}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.emsId || 'N/A'}</TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-emerald-400">
                        {row.totalHours.toFixed(2)}h ({row.totalMinutes}m)
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.completedSessions} shifts</TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground">{row.openSessions}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
