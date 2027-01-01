import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Clock,
  Radio,
  FileHeart,
  CalendarOff,
  BookOpen,
  CalendarCheck,
  Shield,
  Activity,
  Users,
  UserCheck,
  AlertTriangle,
  FileSpreadsheet,
  Settings,
  Megaphone,
  History,
  ClipboardList,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface QuickJumpItem {
  label: string;
  description: string;
  to?: string;
  action?: () => void;
  group: 'Operations' | 'Command Staff';
  icon: React.ReactNode;
}

interface QuickJumpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSopDrawer: () => void;
}

export const QuickJumpModal: React.FC<QuickJumpModalProps> = ({
  isOpen,
  onClose,
  onOpenSopDrawer,
}) => {
  const navigate = useNavigate();
  const { isAdmin, isSupervisor } = useAuth();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const items: QuickJumpItem[] = useMemo(() => {
    const base: QuickJumpItem[] = [
      {
        label: 'Duty Station (Home)',
        description: 'Clock in/out, change 10-codes, toggle break, view active units',
        to: '/dashboard',
        group: 'Operations',
        icon: <Clock className="w-4 h-4 text-primary" />,
      },
      {
        label: 'On-Duty Units Roster',
        description: 'See every medic currently on shift, their station & 10-code',
        to: '/active-roster',
        group: 'Operations',
        icon: <Radio className="w-4 h-4 text-emerald-400" />,
      },
      {
        label: 'Patient Care Reports (ePCR)',
        description: 'Log a medical call, treatment, transport, or billing invoice',
        to: '/epcr',
        group: 'Operations',
        icon: <FileHeart className="w-4 h-4 text-rose-400" />,
      },
      {
        label: 'Quick SOP & 10-Codes Drawer',
        description: 'Open slide-over 10-codes, billing prices, and SOPs right here',
        action: () => {
          onClose();
          onOpenSopDrawer();
        },
        group: 'Operations',
        icon: <BookOpen className="w-4 h-4 text-amber-400" />,
      },
      {
        label: 'Leave of Absence (LOA)',
        description: 'Submit or manage personal Leave of Absence dates',
        to: '/loa',
        group: 'Operations',
        icon: <CalendarOff className="w-4 h-4 text-sky-400" />,
      },
      {
        label: 'My Duty Records & Missed Shifts',
        description: 'Inspect shift history or submit correction / missed shift requests',
        to: '/attendance-records',
        group: 'Operations',
        icon: <CalendarCheck className="w-4 h-4 text-muted-foreground" />,
      },
      {
        label: 'Member Profile & Clearances',
        description: 'View EMS ID, rank, certifications, and commendations',
        to: '/profile',
        group: 'Operations',
        icon: <Shield className="w-4 h-4 text-muted-foreground" />,
      },
    ];

    if (isAdmin || isSupervisor) {
      base.push(
        {
          label: 'Command Overview',
          description: 'Department-wide KPIs, pending inbox, and 7-day trend',
          to: '/admin',
          group: 'Command Staff',
          icon: <Activity className="w-4 h-4 text-primary" />,
        },
        {
          label: 'Live Duty Board & Force Clock-Out',
          description: 'Monitor weekly quotas, overdue shifts, and force-close sessions',
          to: '/admin/duty-board',
          group: 'Command Staff',
          icon: <Radio className="w-4 h-4 text-emerald-400" />,
        },
        {
          label: 'Account Onboarding Requests',
          description: 'Approve or reject new Discord recruits',
          to: '/admin/account-requests',
          group: 'Command Staff',
          icon: <UserCheck className="w-4 h-4 text-amber-400" />,
        },
        {
          label: 'Member Roster, Ranks & Strikes',
          description: 'Assign ranks, certifications, quotas, commendations, or strikes',
          to: '/admin/members',
          group: 'Command Staff',
          icon: <Users className="w-4 h-4 text-muted-foreground" />,
        },
        {
          label: 'Duty Corrections & Missed Shifts',
          description: 'Approve or reject shift time adjustments',
          to: '/admin/corrections',
          group: 'Command Staff',
          icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
        },
        {
          label: 'LOA Approvals',
          description: 'Review pending Leave of Absence applications',
          to: '/admin/loa',
          group: 'Command Staff',
          icon: <CalendarOff className="w-4 h-4 text-sky-400" />,
        },
        {
          label: 'Announcements & Handover',
          description: 'Publish pinned department alerts or shift handover notes',
          to: '/admin/announcements',
          group: 'Command Staff',
          icon: <Megaphone className="w-4 h-4 text-primary" />,
        },
        {
          label: 'Excel Reports & Exports',
          description: 'Download 5-worksheet .xlsx attendance workbooks',
          to: '/admin/reports',
          group: 'Command Staff',
          icon: <FileSpreadsheet className="w-4 h-4 text-emerald-400" />,
        },
        {
          label: 'Roles & Permissions',
          description: 'Configure RBAC roles and permissions matrix',
          to: '/admin/roles',
          group: 'Command Staff',
          icon: <ClipboardList className="w-4 h-4 text-muted-foreground" />,
        },
        {
          label: 'Audit Trail',
          description: 'Inspect immutable administrative & duty logs',
          to: '/admin/audit-logs',
          group: 'Command Staff',
          icon: <History className="w-4 h-4 text-muted-foreground" />,
        },
        {
          label: 'Department Settings & Webhooks',
          description: 'Configure hospitals, units, ranks, quotas, and Discord webhooks',
          to: '/admin/settings',
          group: 'Command Staff',
          icon: <Settings className="w-4 h-4 text-muted-foreground" />,
        }
      );
    }

    return base;
  }, [isAdmin, isSupervisor, onClose, onOpenSopDrawer]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();
  const filtered = items.filter(
    (i) =>
      !q ||
      i.label.toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      i.group.toLowerCase().includes(q)
  );

  const selectItem = (item: QuickJumpItem) => {
    if (item.action) {
      item.action();
    } else if (item.to) {
      navigate(item.to);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick navigation"
        className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                selectItem(filtered[0]);
              }
            }}
            placeholder="Jump to any page, SOP guide, ePCR, or command tool..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-muted text-muted-foreground border border-border">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching views found.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.label}
                onClick={() => selectItem(item)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left hover:bg-accent/70 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-muted/60 border border-border/70 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {item.description}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono text-muted-foreground hidden sm:inline">
                    {item.group}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
