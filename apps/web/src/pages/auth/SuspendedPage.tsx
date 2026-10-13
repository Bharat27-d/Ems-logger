import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ShieldBan, LogOut } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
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
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-sm border-destructive/30 text-center shadow-sm">
        <CardContent className="p-6 space-y-4">
          <div className="w-12 h-12 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center justify-center mx-auto text-destructive">
            <ShieldBan className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-foreground tracking-tight">Account Suspended</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your EMS department credentials have been suspended by an administrator. Active duty privileges are revoked.
            </p>
          </div>

          {reason && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-xs text-destructive text-left">
              <span className="font-semibold block mb-0.5">Administrative Note:</span>
              {decodeURIComponent(reason)}
            </div>
          )}

          <div className="pt-2">
            <Button
              onClick={handleSignOut}
              variant="outline"
              className="w-full text-xs"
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
