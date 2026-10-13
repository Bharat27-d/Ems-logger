import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../ui/Badge';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { AttendanceSession } from '@ems/shared';

export const AppLayout: React.FC = () => {
  const { user, logout, isAdmin, isSupervisor } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const isOnDuty = !!attendanceData?.activeSession;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-ems-950/60 text-ems-400 border border-ems-800/60 font-semibold'
        : 'text-slate-400 hover:text-slate-100 hover:bg-surface-hover'
    }`;

  return (
    <div className="min-h-screen bg-surface-darkest flex flex-col">
      {/* Top Header */}
      <header className="h-16 bg-surface-dark border-b border-surface-border sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden text-slate-400 hover:text-white p-1"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-ems-600 flex items-center justify-center shadow-md shadow-ems-950">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white tracking-wider text-base uppercase">
                  EMS LOGGER
                </span>
                <span className="text-[10px] font-mono font-semibold bg-ems-950 text-ems-400 border border-ems-800/80 px-1.5 py-0.2 rounded">
                  OPS-v1
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                San Andreas Emergency Medical Services
              </p>
            </div>
          </div>
        </div>

        {/* Live Clock & Duty Status Pill */}
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 bg-surface-card border border-surface-border px-3 py-1 rounded-lg">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono text-xs font-semibold text-slate-200">
              {currentTime}
            </span>
          </div>

          {/* Active Duty Status Badge */}
          {isOnDuty ? (
            <Badge variant="active" dot className="px-3 py-1">
              ON DUTY
            </Badge>
          ) : (
            <Badge variant="neutral" className="px-3 py-1">
              OFF DUTY
            </Badge>
          )}

          {/* User Profile dropdown info */}
          <div className="flex items-center gap-3 pl-2 border-l border-surface-border">
            {user?.discordAvatarUrl ? (
              <img
                src={user.discordAvatarUrl}
                alt={user.displayName}
                className="w-8 h-8 rounded-full border border-surface-border object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-white">
                {user?.displayName?.substring(0, 2).toUpperCase() || 'EM'}
              </div>
            )}
            <div className="hidden lg:block text-left">
              <div className="text-xs font-semibold text-white leading-tight">
                {user?.displayName}
              </div>
              <div className="text-[11px] font-mono text-ems-400">
                {user?.emsId || 'PENDING ID'}
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="text-slate-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-surface-hover transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 flex">
        {/* Sidebar Navigation */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 bg-surface-dark border-r border-surface-border pt-16 md:pt-0 transform transition-transform duration-200 ease-in-out md:translate-x-0 md:static ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="h-full overflow-y-auto p-4 space-y-6">
            {/* Member Operations Section */}
            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2">
                Operations
              </div>
              <nav className="space-y-1">
                <NavLink to="/dashboard" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Clock className="w-4 h-4" />
                  <span>Duty & Clock-In</span>
                </NavLink>

                <NavLink to="/attendance-records" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <CalendarCheck className="w-4 h-4" />
                  <span>My Duty Records</span>
                </NavLink>

                <NavLink to="/profile" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                  <Shield className="w-4 h-4" />
                  <span>Member Profile</span>
                </NavLink>
              </nav>
            </div>

            {/* Department Administration Section */}
            {(isAdmin || isSupervisor) && (
              <div>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2 flex items-center justify-between">
                  <span>Administration</span>
                  <span className="text-[10px] text-amber-500 font-bold bg-amber-950 px-1 rounded">STAFF</span>
                </div>
                <nav className="space-y-1">
                  <NavLink to="/admin" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <Activity className="w-4 h-4" />
                    <span>Admin Overview</span>
                  </NavLink>

                  <NavLink to="/admin/duty-board" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <Radio className="w-4 h-4 text-emerald-400" />
                    <span>Department Duty Board</span>
                  </NavLink>

                  <NavLink to="/admin/account-requests" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <UserCheck className="w-4 h-4" />
                    <span>Account Requests</span>
                  </NavLink>

                  <NavLink to="/admin/members" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <Users className="w-4 h-4" />
                    <span>Member Roster</span>
                  </NavLink>

                  <NavLink to="/admin/corrections" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <AlertTriangle className="w-4 h-4" />
                    <span>Corrections</span>
                  </NavLink>

                  <NavLink to="/admin/reports" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Excel Reports</span>
                  </NavLink>

                  <NavLink to="/admin/roles" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <ClipboardList className="w-4 h-4" />
                    <span>Roles & Perms</span>
                  </NavLink>

                  <NavLink to="/admin/audit-logs" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <History className="w-4 h-4" />
                    <span>Audit Trail</span>
                  </NavLink>

                  <NavLink to="/admin/settings" onClick={() => setMobileMenuOpen(false)} className={navItemClass}>
                    <Settings className="w-4 h-4" />
                    <span>Department Settings</span>
                  </NavLink>
                </nav>
              </div>
            )}
          </div>
        </aside>

        {/* Content View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
