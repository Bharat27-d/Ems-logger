import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, AlertCircle, Lock, Clock, FileHeart, Radio, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';

export const LoginPage: React.FC = () => {
  const { loginWithDiscord, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const errorParam = searchParams.get('error');

  return (
    <div className="min-h-screen bg-background grid grid-cols-1 lg:grid-cols-2">
      {/* Left Showcase Panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 border-r border-border/70 bg-gradient-to-br from-primary/10 via-background to-emerald-500/5 relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-emerald-400 text-slate-950 flex items-center justify-center shadow-md">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-wider uppercase text-foreground">EMS Pulse</div>
            <div className="text-[11px] font-mono text-primary">MEDICAL DISPATCH & CAD</div>
          </div>
        </div>

        <div className="space-y-6 max-w-lg relative z-10">
          <Badge variant="info" dot className="text-xs px-3 py-1">
            Standalone RP EMS Operations Portal
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground leading-tight">
            Modern duty logging, live unit telemetry & patient care reports.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Built for Emergency Medical Services departments—clock in with one click, broadcast your hospital and 10-code status, log ePCRs, and track weekly quotas effortlessly.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-4 rounded-2xl border border-border/80 bg-card/70 backdrop-blur-md space-y-1.5">
              <Clock className="w-5 h-5 text-primary" />
              <div className="text-xs font-semibold text-foreground">1-Click Shift Dispatch</div>
              <div className="text-[11px] text-muted-foreground">Live timer, breaks & unit status</div>
            </div>
            <div className="p-4 rounded-2xl border border-border/80 bg-card/70 backdrop-blur-md space-y-1.5">
              <Radio className="w-5 h-5 text-emerald-400" />
              <div className="text-xs font-semibold text-foreground">Live Fleet Roster</div>
              <div className="text-[11px] text-muted-foreground">Real-time 10-codes & hospitals</div>
            </div>
            <div className="p-4 rounded-2xl border border-border/80 bg-card/70 backdrop-blur-md space-y-1.5">
              <FileHeart className="w-5 h-5 text-rose-400" />
              <div className="text-xs font-semibold text-foreground">Patient Care (ePCR)</div>
              <div className="text-[11px] text-muted-foreground">Treatments, outcomes & billing</div>
            </div>
            <div className="p-4 rounded-2xl border border-border/80 bg-card/70 backdrop-blur-md space-y-1.5">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              <div className="text-xs font-semibold text-foreground">Quotas, LOA & Exports</div>
              <div className="text-[11px] text-muted-foreground">5-sheet Excel & audit trails</div>
            </div>
          </div>
        </div>

        <div className="text-xs text-muted-foreground font-mono relative z-10">
          Authorized Emergency Medical Services Personnel Portal
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm space-y-6">
          <div className="lg:hidden text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-emerald-400 text-slate-950 shadow-md mb-1">
              <Activity className="w-6 h-6 stroke-[2.5]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">EMS Pulse CAD</h1>
            <p className="text-xs text-muted-foreground">Medical Dispatch & Operations Portal</p>
          </div>

          <Card className="border-border/90 shadow-2xl">
            <CardContent className="p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-foreground">Sign in to Portal</h2>
                <p className="text-xs text-muted-foreground">
                  Authenticate with your verified Discord account to access your EMS station.
                </p>
              </div>

              {errorParam && (
                <div className="p-3.5 rounded-xl bg-destructive/15 border border-destructive/30 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                  <div className="text-xs text-destructive space-y-1">
                    <p className="font-semibold">Authentication Alert</p>
                    <p className="leading-relaxed">{decodeURIComponent(errorParam)}</p>
                  </div>
                </div>
              )}

              <Button
                onClick={loginWithDiscord}
                size="lg"
                className="w-full bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold shadow-md cursor-pointer"
                isLoading={isLoading}
                icon={
                  <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                  </svg>
                }
              >
                Continue with Discord
              </Button>

              <div className="pt-3 border-t border-border/70 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="w-3.5 h-3.5" />
                <span>Role-Based Access • Admin Vetting Required</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
