import React, { useState, useEffect, useMemo } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Clock,
  Shield,
  Users,
  FileSpreadsheet,
  Settings,
  History,
  LogOut,
  UserCheck,
  ClipboardList,
  Menu,
  X,
  Activity,
  CalendarCheck,
  AlertTriangle,
  Radio,
  Pencil,
  FileHeart,
  CalendarOff,
  BookOpen,
  Megaphone,
  Search,
  ChevronDown,
  Coffee,
  Play,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../ui/badge';
import { Breadcrumbs, BreadcrumbItem } from '../ui/breadcrumbs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { AttendanceSession, DutyStatusCode, DepartmentDutySummary } from '@ems/shared';
import { cn } from '../../lib/utils';
import { RenameUserModal } from '../modals/RenameUserModal';
import { QuickJumpModal } from '../modals/QuickJumpModal';
import { SopQuickDrawer } from '../drawers/SopQuickDrawer';
import { toast } from '../ui/toast';

function formatCompactTimer(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AppLayout: React.FC = () => {
  const { user, logout, isAdmin, isSupervisor } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [sopDrawerOpen, setSopDrawerOpen] = useState(false);
  const [staffMenuExpanded, setStaffMenuExpanded] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());

  // 1-second timer tick for live header shift clock
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Quick Jump
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Active session polling
  const { data: attendanceData } = useQuery<{ activeSession: AttendanceSession | null }>({
    queryKey: ['my-active-attendance'],
    queryFn: () => api.get('/attendance/me'),
    refetchInterval: 10000,
  });

  const { data: deptConfig } = useQuery<{ departmentName?: string }>({
    queryKey: ['operations-config'],
    queryFn: () => api.get('/operations/config'),
  });

  // Staff pending count badge
  const { data: staffSummary } = useQuery<DepartmentDutySummary>({
    queryKey: ['department-summary'],
    queryFn: () => api.get('/reports/summary'),
    enabled: isAdmin || isSupervisor,
    refetchInterval: 30000,
  });

  const activeSession = attendanceData?.activeSession;
  const isOnDuty = !!activeSession;
  const isOnBreak = !!activeSession?.breakStartedAt;

  const liveElapsedSeconds = useMemo(() => {
    if (!activeSession) return 0;
    const startMs = new Date(activeSession.clockInAt).getTime();
    const savedBreak = activeSession.totalBreakSeconds || 0;
    const activeBreak = activeSession.breakStartedAt
      ? Math.max(0, Math.floor((nowMs - new Date(activeSession.breakStartedAt).getTime()) / 1000))
      : 0;
    return Math.max(0, Math.floor((nowMs - startMs) / 1000) - savedBreak - activeBreak);
  }, [activeSession, nowMs]);

  const quickShiftUpdate = useMutation({
    mutationFn: (payload: { dutyStatusCode?: DutyStatusCode; breakAction?: 'start' | 'end' }) =>
      api.patch('/attendance/active', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['my-active-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['active-duty-roster'] });
      toast.success('Status Updated', 'Radio / break state updated.');
    },
    onError: (err: any) => toast.error('Update Failed', err.message || 'Could not update status'),
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    const path = location.pathname;
    if (path === '/dashboard') return [{ label: 'Duty Station' }];
    if (path === '/active-roster') return [{ label: 'Operations' }, { label: 'On-Duty Units' }];
    if (path === '/epcr') return [{ label: 'Operations' }, { label: 'Patient Care (ePCR)' }];
    if (path === '/loa') return [{ label: 'Operations' }, { label: 'Leave of Absence' }];
    if (path === '/sop') return [{ label: 'Operations' }, { label: 'SOP & Billing Guide' }];
    if (path === '/attendance-records') return [{ label: 'Operations' }, { label: 'My Duty Records' }];
    if (path === '/profile') return [{ label: 'Operations' }, { label: 'Member Profile' }];
    if (path === '/admin') return [{ label: 'Command' }, { label: 'Overview' }];
    if (path === '/admin/duty-board' || path === '/duty-board')
      return [{ label: 'Command' }, { label: 'Live Duty Board' }];
    if (path === '/admin/account-requests') return [{ label: 'Command' }, { label: 'Onboarding' }];
    if (path === '/admin/members') return [{ label: 'Command' }, { label: 'Member Roster' }];
    if (path === '/admin/corrections') return [{ label: 'Command' }, { label: 'Corrections' }];
    if (path === '/admin/loa') return [{ label: 'Command' }, { label: 'LOA Approvals' }];
    if (path === '/admin/announcements') return [{ label: 'Command' }, { label: 'Announcements' }];
    if (path === '/admin/reports') return [{ label: 'Command' }, { label: 'Excel Reports' }];
    if (path === '/admin/roles') return [{ label: 'Command' }, { label: 'Roles & Perms' }];
    if (path === '/admin/audit-logs') return [{ label: 'Command' }, { label: 'Audit Trail' }];
    if (path === '/admin/settings') return [{ label: 'Command' }, { label: 'Settings' }];
    return [{ label: 'Duty Station' }];
  }, [location.pathname]);

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all select-none',
      isActive
        ? 'bg-primary/15 text-foreground font-semibold border border-primary/25 shadow-2xs'
        : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 border border-transparent'
    );

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex-1 flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-1 transition-colors',
      isActive ? 'text-primary font-semibold' : 'text-muted-foreground'
    );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-card/95 backdrop-blur-md border-r border-border flex flex-col transition-transform duration-200 ease-in-out md:sticky md:top-0 md:h-screen md:translate-x-0',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold shadow-sm shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-xs tracking-wider uppercase text-foreground leading-tight truncate max-w-[155px]">
                {deptConfig?.departmentName || 'SAN ANDREAS EMS'}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono leading-none mt-0.5">
                EMS CAD PORTAL
              </span>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-muted-foreground hover:text-foreground p-1"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div>
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
              Operations
            </div>
            <nav className="space-y-1">
              <NavLink to="/dashboard" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 shrink-0 text-primary" />
                  <span>Duty Station</span>
                </span>
                {isOnDuty && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </NavLink>

              <NavLink to="/active-roster" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <Radio className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>On-Duty Units</span>
                </span>
              </NavLink>

              <NavLink to="/epcr" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <FileHeart className="w-4 h-4 shrink-0" />
                  <span>Patient Care (ePCR)</span>
                </span>
              </NavLink>

              <NavLink to="/attendance-records" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <CalendarCheck className="w-4 h-4 shrink-0" />
                  <span>My Shifts</span>
                </span>
              </NavLink>

              <NavLink to="/loa" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <CalendarOff className="w-4 h-4 shrink-0" />
                  <span>Leave (LOA)</span>
                </span>
              </NavLink>

              <NavLink to="/sop" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>SOP & Billing</span>
                </span>
              </NavLink>

              <NavLink to="/profile" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <span className="flex items-center gap-2.5">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>My Profile</span>
                </span>
              </NavLink>
            </nav>
          </div>

          {(isAdmin || isSupervisor) && (
            <div>
              <button
                type="button"
                onClick={() => setStaffMenuExpanded((v) => !v)}
                className="w-full px-3 mb-2 flex items-center justify-between text-[10px] font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  Command Staff
                  {!!staffSummary?.pendingRequestsCount && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[9px]">
                      {staffSummary.pendingRequestsCount}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    'w-3.5 h-3.5 transition-transform',
                    staffMenuExpanded ? 'rotate-0' : '-rotate-90'
                  )}
                />
              </button>

              {staffMenuExpanded && (
                <nav className="space-y-1">
                  <NavLink to="/admin" end onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <Activity className="w-4 h-4 shrink-0" />
                      <span>Command Hub</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/duty-board" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <Radio className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>Live Duty Board</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/account-requests" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <UserCheck className="w-4 h-4 shrink-0" />
                      <span>Onboarding</span>
                    </span>
                    {!!staffSummary?.pendingRequestsCount && (
                      <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                        {staffSummary.pendingRequestsCount}
                      </Badge>
                    )}
                  </NavLink>

                  <NavLink to="/admin/members" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 shrink-0" />
                      <span>Member Roster</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/corrections" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Corrections</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/loa" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <CalendarOff className="w-4 h-4 shrink-0" />
                      <span>LOA Approvals</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/announcements" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <Megaphone className="w-4 h-4 shrink-0" />
                      <span>Announcements</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/reports" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      <span>Excel Reports</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/roles" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <ClipboardList className="w-4 h-4 shrink-0" />
                      <span>Roles & Perms</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/audit-logs" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <History className="w-4 h-4 shrink-0" />
                      <span>Audit Trail</span>
                    </span>
                  </NavLink>

                  <NavLink to="/admin/settings" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <span className="flex items-center gap-2.5">
                      <Settings className="w-4 h-4 shrink-0" />
                      <span>Settings</span>
                    </span>
                  </NavLink>
                </nav>
              )}
            </div>
          )}
        </div>

        {/* User Footer Card */}
        <div className="p-3 border-t border-border bg-card/80 shrink-0">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/40 border border-border/60">
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.discordAvatarUrl ? (
                <img
                  src={user.discordAvatarUrl}
                  alt={user.displayName}
                  className="w-8 h-8 rounded-full border border-border object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-xs text-foreground shrink-0">
                  {user?.displayName?.substring(0, 2).toUpperCase() || 'EM'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground truncate leading-tight">
                  {user?.displayName}
                </div>
                <div className="text-[10px] font-mono text-muted-foreground truncate">
                  {user?.emsId || 'PENDING'} {user?.emsRank ? `• ${user.emsRank}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => setRenameModalOpen(true)}
                className="text-muted-foreground hover:text-foreground p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer"
                title="Rename Officer Display Name"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Command Bar */}
        <header className="h-14 bg-card/75 backdrop-blur-md border-b border-border sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden text-muted-foreground hover:text-foreground p-1.5 rounded-md hover:bg-muted cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Breadcrumbs items={breadcrumbs} />
          </div>

          {/* Right Quick Controls */}
          <div className="flex items-center gap-2">
            {/* Ctrl+K Quick Jump Trigger */}
            <button
              onClick={() => setQuickJumpOpen(true)}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-muted/35 hover:bg-muted/70 text-xs text-muted-foreground transition-colors cursor-pointer"
              title="Quick Jump (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick Jump...</span>
              <kbd className="px-1.5 py-0.2 rounded bg-background/80 border border-border font-mono text-[10px]">
                Ctrl+K
              </kbd>
            </button>

            {/* Slide-Over SOP & 10-Codes Button */}
            <button
              onClick={() => setSopDrawerOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-muted/35 hover:bg-muted/70 text-xs text-foreground transition-colors cursor-pointer"
              title="Open 10-Codes & Billing Quick Guide"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">SOP / 10-Codes</span>
            </button>

            {/* Interactive Global Live Duty Pill */}
            {isOnDuty ? (
              <div className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs">
                <span
                  className={cn(
                    'w-2 h-2 rounded-full shrink-0',
                    isOnBreak ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                  )}
                />
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatCompactTimer(liveElapsedSeconds)}
                </span>
                {activeSession?.unitCallsign && (
                  <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground">
                    • {activeSession.unitCallsign}
                  </span>
                )}
                <select
                  aria-label="Quick 10-Code Status"
                  disabled={isOnBreak || quickShiftUpdate.isPending}
                  value={activeSession?.dutyStatusCode || '10-8'}
                  onChange={(e) =>
                    quickShiftUpdate.mutate({ dutyStatusCode: e.target.value as DutyStatusCode })
                  }
                  className="bg-background/80 border border-border rounded px-1.5 py-0.5 text-[11px] font-mono text-foreground cursor-pointer disabled:opacity-60"
                >
                  <option value="10-8">10-8</option>
                  <option value="10-97">10-97</option>
                  <option value="10-23">10-23</option>
                  <option value="10-15">10-15</option>
                  <option value="10-7">10-7</option>
                </select>
                <button
                  onClick={() =>
                    quickShiftUpdate.mutate({ breakAction: isOnBreak ? 'end' : 'start' })
                  }
                  disabled={quickShiftUpdate.isPending}
                  title={isOnBreak ? 'Resume Duty' : 'Take Break (10-7)'}
                  className="p-1 rounded bg-background/70 hover:bg-background border border-border text-foreground cursor-pointer"
                >
                  {isOnBreak ? (
                    <Play className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Coffee className="w-3 h-3 text-amber-400" />
                  )}
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-muted-foreground/60" />
                <span>OFF DUTY</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur-md border-t border-border flex items-center"
      >
        <NavLink to="/dashboard" className={mobileTabClass}>
          <Clock className="w-4 h-4" />
          <span>Duty</span>
        </NavLink>
        <NavLink to="/active-roster" className={mobileTabClass}>
          <Radio className="w-4 h-4" />
          <span>Units</span>
        </NavLink>
        <NavLink to="/epcr" className={mobileTabClass}>
          <FileHeart className="w-4 h-4" />
          <span>ePCR</span>
        </NavLink>
        <button
          onClick={() => setSopDrawerOpen(true)}
          className="flex-1 flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-1 text-muted-foreground"
        >
          <BookOpen className="w-4 h-4" />
          <span>SOP</span>
        </button>
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex-1 flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-1 text-muted-foreground"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Modals & Drawers */}
      <RenameUserModal isOpen={renameModalOpen} onClose={() => setRenameModalOpen(false)} />
      <QuickJumpModal
        isOpen={quickJumpOpen}
        onClose={() => setQuickJumpOpen(false)}
        onOpenSopDrawer={() => setSopDrawerOpen(true)}
      />
      <SopQuickDrawer isOpen={sopDrawerOpen} onClose={() => setSopDrawerOpen(false)} />
    </div>
  );
};
