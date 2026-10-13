import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api, ApiError } from '../../api/client';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';

interface DirectAuthResponse {
  accountStatus: 'pending' | 'approved' | 'suspended' | 'rejected';
  customToken?: string | null;
  user: any;
  discordUserId: string;
  rejectionReason?: string | null;
}

export const OAuthCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { signInWithToken } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('Verifying EMS Credentials...');
  const hasProcessedRef = useRef(false);

  useEffect(() => {
    if (hasProcessedRef.current) return;

    const processAuth = async () => {
      hasProcessedRef.current = true;

      // 1. Check for legacy / backend redirect customToken query param
      const customToken = searchParams.get('customToken');
      if (customToken) {
        setStatusText('Signing in to EMS CAD...');
        try {
          await signInWithToken(customToken);
          navigate('/dashboard', { replace: true });
        } catch (err) {
          console.error('Failed to sign in with Firebase custom token:', err);
          setError((err as Error).message || 'Failed to authenticate session token with Firebase');
        }
        return;
      }

      // 2. Check for Discord implicit grant token in URL hash fragment (#access_token=...)
      const rawHash = window.location.hash.startsWith('#')
        ? window.location.hash.substring(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(rawHash);

      const hashError = hashParams.get('error_description') || hashParams.get('error');
      if (hashError) {
        setError(`Discord authorization rejected: ${decodeURIComponent(hashError)}`);
        return;
      }

      const accessToken = hashParams.get('access_token');
      if (accessToken) {
        setStatusText('Verifying Discord credentials...');
        try {
          // Attempt client-side Discord profile fetch (bypasses server rate limits completely)
          let discordUser: any = null;
          try {
            const discordRes = await fetch('https://discord.com/api/users/@me', {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            });
            if (discordRes.ok) {
              discordUser = await discordRes.json();
            }
          } catch (fetchErr) {
            console.warn('Direct client profile fetch skipped, falling back to server profile fetch', fetchErr);
          }

          setStatusText('Authorizing departmental access...');
          const authResult = await api.post<DirectAuthResponse>('/auth/discord-direct', {
            accessToken,
            discordUser,
          });

          // Clear hash from URL for clean address bar
          if (window.history.replaceState) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }

          if (authResult.accountStatus === 'pending') {
            navigate(`/pending-approval?discordUserId=${authResult.discordUserId || discordUser?.id}`, {
              replace: true,
            });
            return;
          }

          if (authResult.accountStatus === 'suspended') {
            navigate(
              `/suspended?reason=${encodeURIComponent(authResult.rejectionReason || 'Contact administration')}`,
              { replace: true }
            );
            return;
          }

          if (authResult.accountStatus === 'rejected') {
            navigate(
              `/rejected?reason=${encodeURIComponent(authResult.rejectionReason || 'Contact administration')}`,
              { replace: true }
            );
            return;
          }

          if (authResult.customToken) {
            setStatusText('Access granted. Loading dashboard...');
            await signInWithToken(authResult.customToken);
            navigate('/dashboard', { replace: true });
            return;
          }

          setError('Authentication completed but no session token was issued.');
        } catch (err) {
          console.error('Direct Discord authentication failed:', err);
          const message =
            err instanceof ApiError
              ? err.message
              : (err as Error).message || 'Failed to authenticate Discord session';
          setError(message);
        }
        return;
      }

      // 3. Fallback: neither customToken nor access_token was found
      const queryError = searchParams.get('error');
      if (queryError) {
        setError(decodeURIComponent(queryError));
      } else {
        setError('No authentication token or authorization code found in callback.');
      }
    };

    processAuth();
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
          <h2 className="text-sm font-semibold text-foreground tracking-wide">{statusText}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Establishing authenticated session</p>
        </div>
      </div>
    </div>
  );
};

