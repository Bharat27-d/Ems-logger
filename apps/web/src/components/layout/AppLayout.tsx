import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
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
  Sun,
  Moon,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../ui/badge';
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
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [sopDrawerOpen, setSopDrawerOpen] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [isDark, setIsDark] = useState(() => localStorage.getItem('ems_theme') !== 'light');

  const commandMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Sync HTML class for Obsidian Dark vs Clinical Light theme
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('ems_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('ems_theme', 'light');
    }
  }, [isDark]);

  // Close dropdown menus when clicking outside
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (commandMenuRef.current && !commandMenuRef.current.contains(e.target as Node)) {
        setCommandMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Close dropdowns on route change
  useEffect(() => {
    setCommandMenuOpen(false);
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setCommandMenuOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: attendanceData } = useQuery<{ activeSession: AttendanceSession | null }>({
    queryKey: ['my-active-attendance'],
    queryFn: () => api.get('/attendance/me'),
    refetchInterval: 10000,
  });

  const { data: deptConfig } = useQuery<{ departmentName?: string }>({
    queryKey: ['operations-config'],
    queryFn: () => api.get('/operations/config'),
  });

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

  const topNavClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap',
      isActive
        ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
        : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
    );

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex-1 flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-1 transition-colors',
      isActive ? 'text-primary font-semibold' : 'text-muted-foreground'
    );

  const isStaffRoute = location.pathname.startsWith('/admin') || location.pathname === '/duty-board';

  const commandLinks = [
    { to: '/admin', label: 'Command Hub', desc: 'Overview & KPIs', icon: <Activity className="w-4 h-4 text-primary" /> },
    { to: '/admin/duty-board', label: 'Live Duty Board', desc: 'Quotas & Force Out', icon: <Radio className="w-4 h-4 text-emerald-400" /> },
    {
      to: '/admin/account-requests',
      label: 'Onboarding',
      desc: 'Approve recruits',
      icon: <UserCheck className="w-4 h-4 text-amber-400" />,
      badge: staffSummary?.pendingRequestsCount,
    },
    { to: '/admin/members', label: 'Member Roster', desc: 'Ranks, certs, strikes', icon: <Users className="w-4 h-4 text-cyan-400" /> },
    { to: '/admin/corrections', label: 'Corrections', desc: 'Missed & edited shifts', icon: <AlertTriangle className="w-4 h-4 text-amber-400" /> },
    { to: '/admin/loa', label: 'LOA Approvals', desc: 'Leave requests', icon: <CalendarOff className="w-4 h-4 text-sky-400" /> },
    { to: '/admin/announcements', label: 'Bulletins', desc: 'Notices & handover', icon: <Megaphone className="w-4 h-4 text-rose-400" /> },
    { to: '/admin/reports', label: 'Excel Exports', desc: '5-sheet workbooks', icon: <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> },
    { to: '/admin/roles', label: 'Roles & Perms', desc: 'RBAC matrix', icon: <ClipboardList className="w-4 h-4 text-muted-foreground" /> },
    { to: '/admin/audit-logs', label: 'Audit Trail', desc: 'Immutable logs', icon: <History className="w-4 h-4 text-muted-foreground" /> },
    { to: '/admin/settings', label: 'Settings', desc: 'Units, hospitals, hooks', icon: <Settings className="w-4 h-4 text-muted-foreground" /> },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* TOP GLASS COMMAND BAR */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-card/75 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand + Desktop Pill Navigation */}
          <div className="flex items-center gap-4 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-emerald-400 text-slate-950 flex items-center justify-center shadow-sm">
                <Activity className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div className="hidden sm:flex flex-col">
                <span className="font-bold text-xs tracking-wide uppercase text-foreground leading-tight max-w-[170px] truncate">
                  {deptConfig?.departmentName || 'EMS PULSE'}
                </span>
                <span className="text-[10px] font-mono text-primary leading-none mt-0.5">
                  COMMAND CONSOLE
                </span>
              </div>
            </Link>

            {/* Primary Pill Nav (Desktop) */}
            <nav className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-muted/50 border border-border/70">
              <NavLink to="/dashboard" className={topNavClass}>
                <Clock className="w-3.5 h-3.5" />
                <span>Overview</span>
              </NavLink>
              <NavLink to="/active-roster" className={topNavClass}>
                <Radio className="w-3.5 h-3.5" />
                <span>Units</span>
              </NavLink>
              <NavLink to="/epcr" className={topNavClass}>
                <FileHeart className="w-3.5 h-3.5" />
                <span>ePCR</span>
              </NavLink>
              <NavLink to="/attendance-records" className={topNavClass}>
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Shifts</span>
              </NavLink>
              <NavLink to="/loa" className={topNavClass}>
                <CalendarOff className="w-3.5 h-3.5" />
                <span>Leave</span>
              </NavLink>
              <NavLink to="/sop" className={topNavClass}>
                <BookOpen className="w-3.5 h-3.5" />
                <span>SOPs</span>
              </NavLink>
            </nav>

            {/* Staff Command Popover Trigger */}
            {(isAdmin || isSupervisor) && (
              <div className="relative hidden lg:block" ref={commandMenuRef}>
                <button
                  onClick={() => setCommandMenuOpen((v) => !v)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer',
                    isStaffRoute || commandMenuOpen
                      ? 'bg-primary/15 text-primary border-primary/40'
                      : 'bg-muted/50 text-foreground border-border/80 hover:bg-muted'
                  )}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Command</span>
                  {!!staffSummary?.pendingRequestsCount && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 font-mono text-[10px] font-bold">
                      {staffSummary.pendingRequestsCount}
                    </span>
                  )}
                  <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', commandMenuOpen && 'rotate-180')} />
                </button>

                {commandMenuOpen && (
                  <div className="absolute left-0 mt-2 w-[480px] rounded-2xl border border-border bg-popover/95 backdrop-blur-xl shadow-2xl p-3 grid grid-cols-2 gap-1.5 z-50">
                    {commandLinks.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className={cn(
                          'flex items-center justify-between gap-2 p-2.5 rounded-xl transition-colors hover:bg-accent/70',
                          location.pathname === item.to && 'bg-primary/10 border border-primary/25'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-muted/60 border border-border/70 flex items-center justify-center shrink-0">
                            {item.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">{item.label}</div>
                            <div className="text-[10px] text-muted-foreground truncate">{item.desc}</div>
                          </div>
                        </div>
                        {!!item.badge && (
                          <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                            {item.badge}
                          </Badge>
                        )}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            {/* Live Duty Telemetry Pill */}
            {isOnDuty ? (
              <div className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 text-xs">
                <span
                  className={cn(
                    'w-2 h-2 rounded-full shrink-0',
                    isOnBreak ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                  )}
                />
                <span className="font-mono font-bold tabular-nums text-foreground">
                  {formatCompactTimer(liveElapsedSeconds)}
                </span>
                {activeSession?.unitCallsign && (
                  <span className="hidden xl:inline text-[11px] font-mono text-muted-foreground">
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
                  className="bg-background/80 border border-border rounded-full px-2 py-0.5 text-[11px] font-mono text-foreground cursor-pointer disabled:opacity-60"
                >
                  <option value="10-8">10-8</option>
                  <option value="10-97">10-97</option>
                  <option value="10-23">10-23</option>
                  <option value="10-15">10-15</option>
                  <option value="10-7">10-7</option>
                </select>
                <button
                  onClick={() => quickShiftUpdate.mutate({ breakAction: isOnBreak ? 'end' : 'start' })}
                  disabled={quickShiftUpdate.isPending}
                  title={isOnBreak ? 'Resume Duty' : 'Take Break (10-7)'}
                  className="p-1.5 rounded-full bg-background/80 hover:bg-background border border-border text-foreground cursor-pointer"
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
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-muted/40 hover:bg-muted text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-muted-foreground/60" />
                <span>Standby</span>
              </button>
            )}

            {/* Quick Jump */}
            <button
              onClick={() => setQuickJumpOpen(true)}
              className="p-2 rounded-full border border-border/80 bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Quick Jump (Ctrl+K)"
              aria-label="Quick Jump"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* SOP Drawer */}
            <button
              onClick={() => setSopDrawerOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-border/80 bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
              title="Open 10-Codes & Billing Quick Guide"
            >
              <BookOpen className="w-3.5 h-3.5 text-primary" />
              <span className="hidden xl:inline">Reference</span>
            </button>

            {/* Dark / Light Theme Toggle */}
            <button
              onClick={() => setIsDark((d) => !d)}
              className="p-2 rounded-full border border-border/80 bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title={isDark ? 'Switch to Clinical Light Theme' : 'Switch to Obsidian Dark Theme'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-primary" />}
            </button>

            {/* User Avatar Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-border/80 bg-muted/40 hover:bg-muted transition-colors cursor-pointer"
              >
                {user?.discordAvatarUrl ? (
                  <img
                    src={user.discordAvatarUrl}
                    alt={user.displayName}
                    className="w-7 h-7 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-[11px]">
                    {user?.displayName?.substring(0, 2).toUpperCase() || 'EM'}
                  </div>
                )}
                <span className="hidden md:inline text-xs font-semibold text-foreground max-w-[100px] truncate">
                  {user?.displayName?.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-popover/95 backdrop-blur-xl shadow-2xl p-2 z-50 space-y-1">
                  <div className="px-3 py-2 border-b border-border/70 mb-1">
                    <div className="text-xs font-semibold text-foreground truncate">{user?.displayName}</div>
                    <div className="text-[11px] font-mono text-muted-foreground truncate">
                      {user?.emsId || 'PENDING'} {user?.emsRank ? `• ${user.emsRank}` : ''}
                    </div>
                  </div>
                  <Link
                    to="/profile"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs hover:bg-accent transition-colors"
                  >
                    <Shield className="w-4 h-4 text-primary" />
                    <span>My Profile & Clearances</span>
                  </Link>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      setRenameModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs hover:bg-accent transition-colors cursor-pointer text-left"
                  >
                    <Pencil className="w-4 h-4 text-muted-foreground" />
                    <span>Rename Display Name</span>
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-72 bg-card border-r border-border h-full flex flex-col p-4 overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-emerald-400 text-slate-950 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
                <span className="font-bold text-xs uppercase">{deptConfig?.departmentName || 'EMS PULSE'}</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase text-muted-foreground px-2 mb-1">Operations</div>
              {[
                { to: '/dashboard', label: 'Overview', icon: <Clock className="w-4 h-4 text-primary" /> },
                { to: '/active-roster', label: 'On-Duty Units', icon: <Radio className="w-4 h-4 text-emerald-400" /> },
                { to: '/epcr', label: 'Patient Care (ePCR)', icon: <FileHeart className="w-4 h-4 text-rose-400" /> },
                { to: '/attendance-records', label: 'My Shifts', icon: <CalendarCheck className="w-4 h-4" /> },
                { to: '/loa', label: 'Leave (LOA)', icon: <CalendarOff className="w-4 h-4" /> },
                { to: '/sop', label: 'SOP & Billing', icon: <BookOpen className="w-4 h-4" /> },
                { to: '/profile', label: 'My Profile', icon: <Shield className="w-4 h-4" /> },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium',
                      isActive ? 'bg-primary/15 text-primary font-semibold' : 'text-muted-foreground hover:bg-muted'
                    )
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>

            {(isAdmin || isSupervisor) && (
              <div className="space-y-1 pt-2 border-t border-border">
                <div className="text-[10px] font-semibold uppercase text-muted-foreground px-2 mb-1">Command Staff</div>
                {commandLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium',
                        isActive ? 'bg-primary/15 text-primary font-semibold' : 'text-muted-foreground hover:bg-muted'
                      )
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {!!item.badge && (
                      <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                        {item.badge}
                      </Badge>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* MAIN CONTENT WORKSPACE */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card/90 backdrop-blur-xl border-t border-border flex items-center"
      >
        <NavLink to="/dashboard" className={mobileTabClass}>
          <Clock className="w-4 h-4" />
          <span>Overview</span>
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
          <span>SOPs</span>
        </button>
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex-1 flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-1 text-muted-foreground"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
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
