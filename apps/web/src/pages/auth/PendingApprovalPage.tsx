import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Clock, ShieldAlert, RefreshCw, LogOut } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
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
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardContent className="p-6 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center justify-center mx-auto mb-2 text-amber-400">
              <Clock className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-foreground tracking-tight">
              Account Pending Clearance
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your Discord identity has been verified. Department access requires administrator clearance.
            </p>
          </div>

          {/* Status Box */}
          <div className="bg-muted/40 border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-border">
              <span className="text-xs text-muted-foreground uppercase font-medium">Clearance Status</span>
              <Badge variant="warning" dot className="text-[10px]">
                {request?.status ? request.status.toUpperCase() : 'PENDING REVIEW'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-muted-foreground block text-[11px] mb-0.5">Discord ID</span>
                <span className="font-mono text-foreground font-medium">{discordUserId || 'Unknown'}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[11px] mb-0.5">Candidate</span>
                <span className="font-medium text-foreground">
                  {request?.requestedDisplayName || 'Cadet'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[11px] mb-0.5">Submitted</span>
                <span className="text-foreground">
                  {request?.requestedAt ? new Date(request.requestedAt).toLocaleDateString() : 'Just now'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[11px] mb-0.5">EMS ID</span>
                <span className="text-amber-400 font-mono text-xs">Awaiting Approval</span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-card border border-border rounded-md flex items-start gap-2.5 text-xs text-muted-foreground">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Once an EMS supervisor or administrator approves your request, your EMS ID will be generated and duty tracking enabled.
            </p>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button
              onClick={() => refetch()}
              variant="outline"
              className="flex-1 text-xs"
              isLoading={isLoading || isRefetching}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Check Status
            </Button>

            <Button
              onClick={handleSignOut}
              variant="ghost"
              className="text-xs text-muted-foreground"
              icon={<LogOut className="w-3.5 h-3.5" />}
            >
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
