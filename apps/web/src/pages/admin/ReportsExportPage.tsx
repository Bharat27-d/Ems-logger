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
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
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
    } catch (err) {
      console.error('Export download error:', err);
      alert('Failed to generate Excel report. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
            <span>Attendance Reports & Excel Exports</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Generate office-ready 5-worksheet Excel workbooks (.xlsx) with boundary-split duty allocations
          </p>
        </div>

        <Button
          onClick={handleDownload}
          variant="primary"
          size="md"
          isLoading={isExporting}
          icon={<Download className="w-4 h-4" />}
          className="bg-emerald-600 hover:bg-emerald-700 border-emerald-500/40 text-xs shadow-md"
        >
          Export Workbook (.xlsx)
        </Button>
      </div>

      {/* Export Controls Toolbar */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm space-y-4">
        <h2 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
          Export Parameters & Filter Configuration
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-400 mb-1">Reporting Period</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white focus:outline-none focus:border-ems-500"
            >
              <option value="current_week">Current Reporting Week</option>
              <option value="previous_week">Previous Reporting Week</option>
              <option value="last_7_days">Rolling 7 Days</option>
              <option value="last_14_days">Rolling 14 Days</option>
              <option value="custom">Custom Date Range</option>
              <option value="all">Lifetime Records (All)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-400 mb-1">Target Member</label>
            <select
              value={selectedMemberUid}
              onChange={(e) => setSelectedMemberUid(e.target.value)}
              className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white focus:outline-none focus:border-ems-500"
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
              <div>
                <label className="block font-medium text-slate-400 mb-1">Start Date</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white focus:outline-none focus:border-ems-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-400 mb-1">End Date</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-card border border-surface-border rounded-lg text-white focus:outline-none focus:border-ems-500"
                />
              </div>
            </>
          )}
        </div>

        {/* Worksheets Information Badge Bar */}
        <div className="pt-3 border-t border-surface-border flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300">Generated Worksheets:</span>
          <span className="px-2 py-0.5 rounded bg-surface-card border border-surface-border font-mono text-slate-300">
            1. Attendance Details
          </span>
          <span className="px-2 py-0.5 rounded bg-surface-card border border-surface-border font-mono text-slate-300">
            2. Daily Summary
          </span>
          <span className="px-2 py-0.5 rounded bg-surface-card border border-surface-border font-mono text-slate-300">
            3. Weekly Summary
          </span>
          <span className="px-2 py-0.5 rounded bg-surface-card border border-surface-border font-mono text-slate-300">
            4. Member Summary
          </span>
          <span className="px-2 py-0.5 rounded bg-surface-card border border-surface-border font-mono text-slate-300">
            5. Export Information
          </span>
        </div>
      </div>

      {/* Live Allocation Preview Tabs */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-surface-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'daily'
                  ? 'bg-ems-950 text-ems-400 border border-ems-800'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Daily Allocations Preview (Midnight Split)
            </button>
            <button
              onClick={() => setActiveTab('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'weekly'
                  ? 'bg-ems-950 text-ems-400 border border-ems-800'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Weekly Allocations Preview (Monday Split)
            </button>
          </div>
        </div>

        {activeTab === 'daily' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                  <th className="py-2.5 px-4">Calendar Date</th>
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-4">EMS ID</th>
                  <th className="py-2.5 px-4">Allocated Minutes</th>
                  <th className="py-2.5 px-4">Allocated Hours</th>
                  <th className="py-2.5 px-4">Session Count</th>
                  <th className="py-2.5 px-4">Timezone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border/50">
                {loadingDaily ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      Loading daily duty allocations...
                    </td>
                  </tr>
                ) : dailyData?.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No daily allocations recorded.
                    </td>
                  </tr>
                ) : (
                  dailyData?.slice(0, 50).map((row, idx) => (
                    <tr key={idx} className="hover:bg-surface-hover/50">
                      <td className="py-2.5 px-4 font-mono font-medium text-white">{row.date}</td>
                      <td className="py-2.5 px-4 text-slate-200">{row.memberName}</td>
                      <td className="py-2.5 px-4 font-mono text-ems-400">{row.emsId || 'N/A'}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-300">{row.allocatedMinutes}m</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-emerald-400">
                        {row.allocatedHours}h
                      </td>
                      <td className="py-2.5 px-4 text-slate-400">{row.sessionCount}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-500">{row.timezone}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-surface-card border-b border-surface-border text-slate-400 uppercase font-mono tracking-wider">
                  <th className="py-2.5 px-4">Week Interval</th>
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-4">EMS ID</th>
                  <th className="py-2.5 px-4">Total Minutes</th>
                  <th className="py-2.5 px-4">Total Hours</th>
                  <th className="py-2.5 px-4">Completed Shifts</th>
                  <th className="py-2.5 px-4">In-Progress Shifts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border/50">
                {loadingWeekly ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      Loading weekly duty allocations...
                    </td>
                  </tr>
                ) : weeklyData?.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No weekly allocations recorded.
                    </td>
                  </tr>
                ) : (
                  weeklyData?.slice(0, 50).map((row, idx) => (
                    <tr key={idx} className="hover:bg-surface-hover/50">
                      <td className="py-2.5 px-4 font-mono font-medium text-white">
                        {row.weekStart} → {row.weekEnd}
                      </td>
                      <td className="py-2.5 px-4 text-slate-200">{row.memberName}</td>
                      <td className="py-2.5 px-4 font-mono text-ems-400">{row.emsId || 'N/A'}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-300">{row.totalMinutes}m</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-emerald-400">
                        {row.totalHours}h
                      </td>
                      <td className="py-2.5 px-4 text-slate-300">{row.completedSessions}</td>
                      <td className="py-2.5 px-4 text-slate-400">{row.openSessions}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
