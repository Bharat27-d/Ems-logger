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
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../ui/badge';
import { Breadcrumbs, BreadcrumbItem } from '../ui/breadcrumbs';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { AttendanceSession } from '@ems/shared';
import { cn } from '../../lib/utils';
import { RenameUserModal } from '../modals/RenameUserModal';

export const AppLayout: React.FC = () => {
  const { user, logout, isAdmin, isSupervisor } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');

  // Ticking live clock in header
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  // Poll current user's active session status
  const { data: attendanceData } = useQuery<{ activeSession: AttendanceSession | null }>({
    queryKey: ['my-active-attendance'],
    queryFn: () => api.get('/attendance/me'),
    refetchInterval: 10000,
  });

  const { data: deptConfig } = useQuery<{ departmentName?: string }>({
    queryKey: ['operations-config'],
    queryFn: () => api.get('/operations/config'),
  });

  const activeSession = attendanceData?.activeSession;
  const isOnDuty = !!activeSession;
  const isOnBreak = !!activeSession?.breakStartedAt;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Determine dynamic breadcrumbs from URL
  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    const path = location.pathname;
    if (path === '/dashboard') {
      return [{ label: 'Operations' }, { label: 'Duty & Clock-In' }];
    }
    if (path === '/active-roster') {
      return [{ label: 'Operations' }, { label: 'Active On-Duty Roster' }];
    }
    if (path === '/epcr') {
      return [{ label: 'Operations' }, { label: 'Patient Care (ePCR)' }];
    }
    if (path === '/loa') {
      return [{ label: 'Operations' }, { label: 'Leave of Absence' }];
    }
    if (path === '/sop') {
      return [{ label: 'Operations' }, { label: 'SOP & Billing Guide' }];
    }
    if (path === '/attendance-records') {
      return [{ label: 'Operations' }, { label: 'My Duty Records' }];
    }
    if (path === '/profile') {
      return [{ label: 'Operations' }, { label: 'Member Profile' }];
    }
    if (path === '/admin') {
      return [{ label: 'Administration' }, { label: 'Command Overview' }];
    }
    if (path === '/admin/duty-board' || path === '/duty-board') {
      return [{ label: 'Administration' }, { label: 'Department Duty Board' }];
    }
    if (path === '/admin/loa') {
      return [{ label: 'Administration' }, { label: 'LOA Approvals' }];
    }
    if (path === '/admin/announcements') {
      return [{ label: 'Administration' }, { label: 'Announcements' }];
    }
    if (path === '/admin/account-requests') {
      return [{ label: 'Administration' }, { label: 'Account Requests' }];
    }
    if (path === '/admin/members') {
      return [{ label: 'Administration' }, { label: 'Member Roster' }];
    }
    if (path === '/admin/corrections') {
      return [{ label: 'Administration' }, { label: 'Duty Corrections' }];
    }
    if (path === '/admin/reports') {
      return [{ label: 'Administration' }, { label: 'Excel Reports' }];
    }
    if (path === '/admin/roles') {
      return [{ label: 'Administration' }, { label: 'Roles & Permissions' }];
    }
    if (path === '/admin/audit-logs') {
      return [{ label: 'Administration' }, { label: 'Audit Trail' }];
    }
    if (path === '/admin/settings') {
      return [{ label: 'Administration' }, { label: 'Department Settings' }];
    }
    return [{ label: 'Dashboard' }];
  }, [location.pathname]);

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors select-none',
      isActive
        ? 'bg-accent text-accent-foreground font-semibold shadow-2xs border-l-2 border-primary pl-2.5'
        : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
    );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Persistent Left Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border flex flex-col transition-transform duration-200 ease-in-out md:static md:translate-x-0',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-bold shadow-xs">
              <Activity className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-xs tracking-wider uppercase text-foreground leading-tight truncate max-w-[155px]">
                {deptConfig?.departmentName || 'SAN ANDREAS EMS'}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono leading-none mt-0.5">
                CAD & OPERATIONS
              </span>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-muted-foreground hover:text-foreground p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Operations Group */}
          <div>
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1.5">
              Operations
            </div>
            <nav className="space-y-0.5">
              <NavLink to="/dashboard" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <Clock className="w-4 h-4 shrink-0" />
                <span>Duty & Clock-In</span>
              </NavLink>

              <NavLink to="/active-roster" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <Radio className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>On-Duty Units</span>
              </NavLink>

              <NavLink to="/epcr" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <FileHeart className="w-4 h-4 shrink-0" />
                <span>Patient Care (ePCR)</span>
              </NavLink>

              <NavLink to="/loa" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <CalendarOff className="w-4 h-4 shrink-0" />
                <span>Leave of Absence</span>
              </NavLink>

              <NavLink to="/sop" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>SOP & Billing Guide</span>
              </NavLink>

              <NavLink to="/attendance-records" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <CalendarCheck className="w-4 h-4 shrink-0" />
                <span>My Duty Records</span>
              </NavLink>

              <NavLink to="/profile" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                <Shield className="w-4 h-4 shrink-0" />
                <span>Member Profile</span>
              </NavLink>
            </nav>
          </div>

          {/* Department Administration Group */}
          {(isAdmin || isSupervisor) && (
            <div>
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1.5 flex items-center justify-between">
                <span>Management</span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-semibold">
                  STAFF
                </span>
              </div>
              <nav className="space-y-0.5">
                <NavLink to="/admin" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Activity className="w-4 h-4 shrink-0" />
                  <span>Admin Overview</span>
                </NavLink>

                <NavLink to="/admin/duty-board" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Radio className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Live Duty Board</span>
                </NavLink>

                <NavLink to="/admin/account-requests" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>Account Requests</span>
                </NavLink>

                <NavLink to="/admin/members" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Member Roster</span>
                </NavLink>

                <NavLink to="/admin/corrections" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Duty Corrections</span>
                </NavLink>

                <NavLink to="/admin/loa" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <CalendarOff className="w-4 h-4 shrink-0" />
                  <span>LOA Approvals</span>
                </NavLink>

                <NavLink to="/admin/announcements" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span>Announcements</span>
                </NavLink>

                <NavLink to="/admin/reports" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>Excel Reports</span>
                </NavLink>

                <NavLink to="/admin/roles" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span>Roles & Perms</span>
                </NavLink>

                <NavLink to="/admin/audit-logs" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <History className="w-4 h-4 shrink-0" />
                  <span>Audit Trail</span>
                </NavLink>

                <NavLink to="/admin/settings" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>Department Settings</span>
                </NavLink>
              </nav>
            </div>
          )}
        </div>

        {/* User Profile Card at Bottom of Sidebar */}
        <div className="p-3 border-t border-border bg-card shrink-0">
          <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/40 border border-border/50">
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.discordAvatarUrl ? (
                <img
                  src={user.discordAvatarUrl}
                  alt={user.displayName}
                  className="w-7 h-7 rounded-full border border-border object-cover shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-[10px] text-foreground shrink-0">
                  {user?.displayName?.substring(0, 2).toUpperCase() || 'EM'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground truncate leading-tight">
                  {user?.displayName}
                </div>
                <div className="text-[10px] font-mono text-muted-foreground truncate">
                  {user?.emsId || 'PENDING ID'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => setRenameModalOpen(true)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-muted transition-colors cursor-pointer"
                title="Rename Officer Display Name"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive p-1 rounded-md hover:bg-muted transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content View with Top Bar */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-14 bg-card/60 backdrop-blur-xs border-b border-border sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-muted cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb Trail */}
            <Breadcrumbs items={breadcrumbs} />
          </div>

          {/* Right Header Status Bar */}
          <div className="flex items-center gap-3">
            {/* Live Clock Pill */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/30 text-xs font-mono text-foreground">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              <span>{currentTime}</span>
              <span className="text-[10px] text-muted-foreground">LOCAL</span>
            </div>

            {/* Active Duty Status Badge */}
            {isOnDuty ? (
              isOnBreak ? (
                <Badge variant="warning" dot className="px-2.5 py-1">
                  ON BREAK (10-7)
                </Badge>
              ) : (
                <Badge variant="active" dot className="px-2.5 py-1">
                  ON DUTY{activeSession?.unitCallsign ? ` • ${activeSession.unitCallsign}` : ''} ({activeSession?.dutyStatusCode || '10-8'})
                </Badge>
              )
            ) : (
              <Badge variant="neutral" dot className="px-2.5 py-1">
                OFF DUTY
              </Badge>
            )}
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>

      {/* Global Officer Rename Modal */}
      <RenameUserModal
        isOpen={renameModalOpen}
        onClose={() => setRenameModalOpen(false)}
      />
    </div>
  );
};
