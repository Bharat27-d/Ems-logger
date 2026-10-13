import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ShieldBan, LogOut } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';

export const SuspendedPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-surface-darkest flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface-dark border border-rose-900/60 rounded-2xl p-6 sm:p-8 shadow-2xl text-center">
        <div className="w-14 h-14 bg-rose-950/80 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-800">
          <ShieldBan className="w-8 h-8 text-rose-400" />
        </div>
        <h1 className="text-xl font-bold text-white tracking-tight">Account Suspended</h1>
        <p className="text-xs text-slate-400 mt-2 leading-relaxed">
          Your EMS department credentials have been suspended by an administrator. All active duty privileges are temporarily or permanently revoked.
        </p>

        {reason && (
          <div className="mt-4 p-3 bg-surface-card border border-rose-900/40 rounded-xl text-xs text-rose-300 text-left">
            <span className="font-semibold text-rose-400 block mb-1">Administrative Note:</span>
            {decodeURIComponent(reason)}
          </div>
        )}

        <div className="mt-6">
          <Button onClick={handleSignOut} variant="secondary" className="w-full text-xs" icon={<LogOut className="w-4 h-4" />}>
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
};
