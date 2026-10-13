import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  Clock,
  Calendar,
  Activity,
  Search,
  Filter,
  CheckCircle2,
  Radio,
  Timer,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  Eye,
  CalendarDays,
  Shield,
} from 'lucide-react';
import { api } from '../../api/client';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { AttendanceSession } from '@ems/shared';

export interface DutyBoardMember {
  uid: string;
  emsId: string | null;
  displayName: string;
  discordUsername: string;
  discordDisplayName: string | null;
  discordAvatarUrl: string | null;
  roleIds: string[];
  roleNames: string[];
  isOnDuty: boolean;
  activeSession: {
    id: string;
    clockInAt: string;
    elapsedSeconds: number;
  } | null;
  dutyMinutesToday: number;
  dutyMinutesThisWeek: number;
  dutyMinutesAllTime: number;
  totalShiftsCount: number;
  lastClockOutAt: string | null;
}

export interface DepartmentDutyBoardData {
  summary: {
    currentlyOnDutyCount: number;
    totalDepartmentMinutesToday: number;
    totalDepartmentMinutesThisWeek: number;
    totalApprovedMembersCount: number;
    reportingTimezone: string;
    generatedAt: string;
  };
  members: DutyBoardMember[];
}

function formatHoursAndMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0h 00m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}

function formatElapsedSeconds(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export const DepartmentDutyBoardPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on_duty' | 'off_duty'>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<DutyBoardMember | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(Date.now());

  // Live timer tick every second for active shift timers
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch duty board data with 15s auto-poll
  const { data, isLoading, isRefetching, refetch } = useQuery<DepartmentDutyBoardData>({
    queryKey: ['department-duty-board'],
    queryFn: () => api.get<DepartmentDutyBoardData>('/attendance/duty-board'),
    refetchInterval: 15000,
  });

  // Query selected member's recent shift history
  const { data: memberHistoryData, isLoading: loadingHistory } = useQuery<{ records: AttendanceSession[] }>({
    queryKey: ['member-recent-shifts', selectedMember?.uid],
    queryFn: () => api.get<{ records: AttendanceSession[] }>(`/attendance/records?memberUid=${selectedMember?.uid}&limit=10`),
    enabled: !!selectedMember && historyModalOpen,
  });

  const members = data?.members || [];
  const summary = data?.summary;

  // Extract all unique role names for filter
  const allRoles = Array.from(new Set(members.flatMap((m) => m.roleNames))).filter(Boolean);

  // Filter members
  const filteredMembers = members.filter((member) => {
    const matchesSearch =
      searchTerm.trim() === '' ||
      member.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.discordUsername.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (member.emsId && member.emsId.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'on_duty' && member.isOnDuty) ||
      (statusFilter === 'off_duty' && !member.isOnDuty);

    const matchesRole = selectedRole === 'all' || member.roleNames.includes(selectedRole);

    return matchesSearch && matchesStatus && matchesRole;
  });

  const onDutyMembers = members.filter((m) => m.isOnDuty);

  const handleOpenHistory = (member: DutyBoardMember) => {
    setSelectedMember(member);
    setHistoryModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <Activity className="w-6 h-6 text-ems-500" />
              Department Duty Board
            </h1>
            <Badge variant="active" dot className="animate-pulse">
              LIVE MONITOR
            </Badge>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Real-time on-duty status, active shift timers, and department-wide duty hours roster
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            isLoading={isRefetching}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />}
          >
            Refresh Data
          </Button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Currently On Duty"
          value={summary?.currentlyOnDutyCount ?? 0}
          subtitle="Officers actively clocked in"
          icon={<Radio className="w-5 h-5" />}
          variant={summary && summary.currentlyOnDutyCount > 0 ? 'success' : 'default'}
        />

        <StatCard
          title="Department Hours (Today)"
          value={formatHoursAndMinutes(summary?.totalDepartmentMinutesToday ?? 0)}
          subtitle={`Calendar day (${summary?.reportingTimezone || 'Asia/Kolkata'})`}
          icon={<Clock className="w-5 h-5 text-ems-400" />}
        />

        <StatCard
          title="Department Hours (This Week)"
          value={formatHoursAndMinutes(summary?.totalDepartmentMinutesThisWeek ?? 0)}
          subtitle="Monday to Sunday cumulative"
          icon={<Calendar className="w-5 h-5 text-indigo-400" />}
        />

        <StatCard
          title="Active Personnel Roster"
          value={summary?.totalApprovedMembersCount ?? 0}
          subtitle="Approved department members"
          icon={<Users className="w-5 h-5 text-amber-400" />}
        />
      </div>

      {/* Spotlight: Active Personnel Currently On Duty */}
      <div className="bg-surface-dark border border-surface-border rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <h2 className="text-base font-semibold text-white">Active Duty Units ({onDutyMembers.length})</h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            Auto-refreshing every 15s
          </span>
        </div>

        {onDutyMembers.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-800 rounded-lg bg-surface-card/40">
            <Radio className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-300">No personnel currently clocked in</p>
            <p className="text-xs text-slate-500 mt-1">Officers will appear here live when they clock in for duty.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {onDutyMembers.map((member) => {
              const clockInMs = member.activeSession ? new Date(member.activeSession.clockInAt).getTime() : currentTime;
              const liveElapsedSec = Math.max(0, Math.floor((currentTime - clockInMs) / 1000));

              return (
                <div
                  key={member.uid}
                  className="bg-surface-card border border-emerald-900/50 hover:border-emerald-700/60 rounded-xl p-4 transition-all shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        {member.discordAvatarUrl ? (
                          <img
                            src={member.discordAvatarUrl}
                            alt={member.displayName}
                            className="w-10 h-10 rounded-full border border-emerald-500/40 object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-white text-xs">
                            {member.displayName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="text-sm font-bold text-white leading-tight">
                            {member.displayName}
                          </div>
                          <div className="text-xs font-mono font-semibold text-ems-400">
                            {member.emsId || 'NO ID'}
                          </div>
                        </div>
                      </div>

                      <Badge variant="active" dot className="text-[10px] px-2 py-0.5">
                        ON DUTY
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1 mb-3">
                      {member.roleNames.map((role) => (
                        <span
                          key={role}
                          className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Active Timer Box */}
                  <div className="bg-surface-darkest/70 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-slate-400">Current Shift</div>
                      <div className="font-mono text-base font-bold text-emerald-400 flex items-center gap-1.5">
                        <Timer className="w-4 h-4 animate-spin text-emerald-500" style={{ animationDuration: '4s' }} />
                        {formatElapsedSeconds(liveElapsedSec)}
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenHistory(member)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      History <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Department Roster Table */}
      <div className="bg-surface-dark border border-surface-border rounded-xl shadow-sm overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 sm:p-5 border-b border-surface-border bg-surface-card/30 flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Officer Name, Callsign, or EMS ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-surface-dark border border-surface-border rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-ems-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-surface-dark border border-surface-border p-1 rounded-lg text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  statusFilter === 'all' ? 'bg-ems-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                All Status
              </button>
              <button
                onClick={() => setStatusFilter('on_duty')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  statusFilter === 'on_duty' ? 'bg-emerald-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                On Duty ({onDutyMembers.length})
              </button>
              <button
                onClick={() => setStatusFilter('off_duty')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  statusFilter === 'off_duty' ? 'bg-slate-700 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Off Duty
              </button>
            </div>

            {/* Role Filter */}
            {allRoles.length > 0 && (
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="bg-surface-dark border border-surface-border text-xs text-white rounded-lg px-3 py-2 focus:outline-none focus:border-ems-500"
              >
                <option value="all">All Roles & Ranks</option>
                {allRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Members Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-surface-border bg-surface-card/60 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Personnel</th>
                <th className="py-3 px-4">Roles / Rank</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Today's Duty</th>
                <th className="py-3 px-4">This Week</th>
                <th className="py-3 px-4">All-Time</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-ems-500" />
                    Loading department duty records...
                  </td>
                </tr>
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No members match the current search or filters.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  return (
                    <tr
                      key={member.uid}
                      className="hover:bg-surface-hover/50 transition-colors group"
                    >
                      {/* Member Info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {member.discordAvatarUrl ? (
                            <img
                              src={member.discordAvatarUrl}
                              alt={member.displayName}
                              className="w-9 h-9 rounded-full border border-surface-border object-cover"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-white text-xs">
                              {member.displayName.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-white flex items-center gap-1.5">
                              {member.displayName}
                            </div>
                            <div className="text-xs font-mono font-medium text-ems-400">
                              {member.emsId || 'PENDING'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Roles */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {member.roleNames.map((role) => (
                            <span
                              key={role}
                              className="text-[11px] bg-surface-card border border-surface-border text-slate-300 px-2 py-0.5 rounded"
                            >
                              {role}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {member.isOnDuty ? (
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                            <span className="font-semibold text-xs text-emerald-400">ON DUTY</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">OFF DUTY</span>
                        )}
                      </td>

                      {/* Today */}
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-200">
                        {formatHoursAndMinutes(member.dutyMinutesToday)}
                      </td>

                      {/* Weekly */}
                      <td className="py-3.5 px-4">
                        <div>
                          <div className="font-mono font-bold text-white text-sm">
                            {formatHoursAndMinutes(member.dutyMinutesThisWeek)}
                          </div>
                          {/* Visual progress bar towards 10h weekly standard requirement */}
                          <div className="w-24 bg-surface-darkest rounded-full h-1.5 mt-1 overflow-hidden border border-slate-800">
                            <div
                              className="bg-ems-500 h-full rounded-full"
                              style={{ width: `${Math.min(100, (member.dutyMinutesThisWeek / 600) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* All-Time */}
                      <td className="py-3.5 px-4 font-mono text-slate-400 text-xs">
                        {formatHoursAndMinutes(member.dutyMinutesAllTime)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenHistory(member)}
                          className="text-xs"
                          icon={<Eye className="w-3.5 h-3.5" />}
                        >
                          View History
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Member History Modal */}
      {selectedMember && (
        <Modal
          isOpen={historyModalOpen}
          onClose={() => setHistoryModalOpen(false)}
          title={`Shift History — ${selectedMember.displayName} (${selectedMember.emsId || 'No ID'})`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 bg-surface-card p-3 rounded-lg text-center">
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Today</div>
                <div className="text-sm font-bold font-mono text-white">
                  {formatHoursAndMinutes(selectedMember.dutyMinutesToday)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase">This Week</div>
                <div className="text-sm font-bold font-mono text-ems-400">
                  {formatHoursAndMinutes(selectedMember.dutyMinutesThisWeek)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Completed Shifts</div>
                <div className="text-sm font-bold font-mono text-white">
                  {selectedMember.totalShiftsCount}
                </div>
              </div>
            </div>

            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Recent Attendance Records
            </div>

            {loadingHistory ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-ems-500" />
                Fetching session records...
              </div>
            ) : memberHistoryData?.records && memberHistoryData.records.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {memberHistoryData.records.map((session) => (
                  <div
                    key={session.id}
                    className="p-3 bg-surface-card/60 border border-surface-border rounded-lg flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="text-slate-200 font-medium">
                        {new Date(session.clockInAt).toLocaleDateString()} — {new Date(session.clockInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {session.clockOutAt
                          ? `Out: ${new Date(session.clockOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Currently In Progress'}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-mono font-bold text-white">
                        {session.durationSeconds !== null
                          ? formatHoursAndMinutes(Math.round(session.durationSeconds / 60))
                          : 'ACTIVE'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-slate-500 text-xs">
                No recorded shifts found for this member yet.
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
