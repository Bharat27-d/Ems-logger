import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const OAuthCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { signInWithToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const customToken = searchParams.get('customToken');
    if (!customToken) {
      setError('No custom token found in OAuth callback parameters.');
      return;
    }

    signInWithToken(customToken)
      .then(() => {
        navigate('/dashboard', { replace: true });
      })
      .catch((err) => {
        console.error('Failed to sign in with Firebase custom token:', err);
        setError((err as Error).message || 'Failed to authenticate session token with Firebase');
      });
  }, [searchParams, signInWithToken, navigate]);

  if (error) {
    return (
      <div className="min-h-screen bg-surface-darkest flex items-center justify-center p-4">
        <div className="bg-surface-dark border border-rose-900/50 rounded-2xl p-6 max-w-md w-full text-center">
          <div className="w-12 h-12 bg-rose-950 rounded-full flex items-center justify-center mx-auto mb-4 border border-rose-800">
            <AlertCircle className="w-6 h-6 text-rose-400" />
          </div>
          <h2 className="text-lg font-bold text-white mb-2">Authentication Failed</h2>
          <p className="text-xs text-slate-400 mb-6">{error}</p>
          <Button onClick={() => navigate('/login')} variant="primary" className="w-full">
            Return to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-darkest flex items-center justify-center p-4">
      <div className="text-center">
        <Loader2 className="w-10 h-10 animate-spin text-ems-500 mx-auto mb-4" />
        <h2 className="text-base font-semibold text-white tracking-wide">
          Verifying EMS Credentials...
        </h2>
        <p className="text-xs text-slate-400 mt-1">Establishing authenticated session</p>
      </div>
    </div>
  );
};
