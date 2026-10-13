import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Clock, ShieldAlert, RefreshCw, LogOut } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { AccountRequest } from '@ems/shared';
import { useAuth } from '../../contexts/AuthContext';

export const PendingApprovalPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const discordUserId = searchParams.get('discordUserId');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const { data: request, isLoading, refetch, isRefetching } = useQuery<AccountRequest | null>({
    queryKey: ['account-request-status', discordUserId],
    queryFn: () => {
      if (!discordUserId) return null;
      return api.get(`/account-requests/status/${discordUserId}`);
    },
    enabled: !!discordUserId,
    refetchInterval: 15000,
  });

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-surface-darkest flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-surface-dark border border-amber-900/40 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-14 h-14 bg-amber-950/80 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-800/80">
            <Clock className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Account Pending Approval
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Your Discord identity has been verified. Department access requires administrator clearance.
          </p>
        </div>

        {/* Status Box */}
        <div className="bg-surface-card border border-surface-border rounded-xl p-5 mb-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-surface-border">
            <span className="text-xs text-slate-400 uppercase font-medium">Clearance Status</span>
            <Badge variant="warning" dot>
              {request?.status ? request.status.toUpperCase() : 'PENDING REVIEW'}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block mb-0.5">Discord User ID</span>
              <span className="font-mono text-slate-200">{discordUserId || 'Unknown'}</span>
            </div>
            <div>
              <span className="text-slate-500 block mb-0.5">Requested Name</span>
              <span className="font-medium text-slate-200">
                {request?.requestedDisplayName || 'Cadet'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block mb-0.5">Submission Time</span>
              <span className="text-slate-300">
                {request?.requestedAt ? new Date(request.requestedAt).toLocaleDateString() : 'Just now'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block mb-0.5">EMS ID Allocation</span>
              <span className="text-amber-400 font-mono">Assigned on Approval</span>
            </div>
          </div>
        </div>

        <div className="bg-surface-darkest/60 border border-surface-border rounded-xl p-4 mb-6 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-300 leading-relaxed">
            Duty hours cannot be logged and protected rosters cannot be viewed while your account is pending. Once an EMS supervisor or administrator approves your request, you will receive an EMS ID and duty clearance.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <Button
            onClick={() => refetch()}
            variant="secondary"
            className="w-full sm:flex-1 text-xs"
            isLoading={isLoading || isRefetching}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Check Status
          </Button>

          <Button
            onClick={handleSignOut}
            variant="ghost"
            className="w-full sm:w-auto text-xs text-slate-400"
            icon={<LogOut className="w-3.5 h-3.5" />}
          >
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
};
