import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';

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
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-sm w-full border-destructive/30 text-center shadow-sm">
          <CardContent className="p-6 space-y-4">
            <div className="w-12 h-12 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center justify-center mx-auto text-destructive">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">Authentication Failed</h2>
              <p className="text-xs text-muted-foreground">{error}</p>
            </div>
            <div className="pt-2">
              <Button onClick={() => navigate('/login')} variant="default" className="w-full text-xs">
                Return to Login
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
        <div>
          <h2 className="text-sm font-semibold text-foreground tracking-wide">
            Verifying EMS Credentials...
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Establishing authenticated session</p>
        </div>
      </div>
    </div>
  );
};
