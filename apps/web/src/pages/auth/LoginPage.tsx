import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, Shield, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';

export const LoginPage: React.FC = () => {
  const { loginWithDiscord, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const errorParam = searchParams.get('error');

  return (
    <div className="min-h-screen bg-surface-darkest flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-ems-600 shadow-xl shadow-ems-950 mb-4 border border-ems-500/40">
            <Activity className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white uppercase">
            EMS LOGGER
          </h1>
          <p className="text-sm text-slate-400 mt-1 font-medium">
            San Andreas Emergency Medical Services Operations
          </p>
        </div>

        {/* Card */}
        <div className="bg-surface-dark border border-surface-border rounded-2xl p-6 sm:p-8 shadow-2xl">
          {errorParam && (
            <div className="mb-6 p-4 rounded-xl bg-rose-950/60 border border-rose-800/60 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-200">
                <p className="font-semibold text-rose-300">Authentication Alert</p>
                <p className="mt-0.5">{decodeURIComponent(errorParam)}</p>
              </div>
            </div>
          )}

          <div className="space-y-4 text-center">
            <p className="text-xs text-slate-400 leading-relaxed">
              Official duty logging, attendance compliance, and incident response tracking for authorized department personnel.
            </p>

            <div className="pt-2">
              <Button
                onClick={loginWithDiscord}
                size="lg"
                className="w-full bg-[#5865F2] hover:bg-[#4752C4] border-transparent font-medium py-3 text-sm shadow-md"
                isLoading={isLoading}
                icon={
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                  </svg>
                }
              >
                Continue with Discord
              </Button>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-surface-border flex items-center justify-center gap-2 text-xs text-slate-500 font-medium">
            <Shield className="w-3.5 h-3.5 text-slate-400" />
            <span>Role-Based Access Control Enforced</span>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-slate-500">
          New personnel must submit Discord identity for department command approval before EMS access is granted.
        </p>
      </div>
    </div>
  );
};
