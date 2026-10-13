import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { XCircle, LogOut } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { useAuth } from '../../contexts/AuthContext';

export const RejectedPage: React.FC = () => {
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
      <Card className="w-full max-w-sm border-border text-center shadow-sm">
        <CardContent className="p-6 space-y-4">
          <div className="w-12 h-12 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center justify-center mx-auto text-destructive">
            <XCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-foreground tracking-tight">Access Request Declined</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your application for EMS department access was reviewed and declined by department command.
            </p>
          </div>

          {reason && (
            <div className="p-3 bg-muted/40 border border-border rounded-md text-xs text-muted-foreground text-left">
              <span className="font-semibold text-foreground block mb-0.5">Reason:</span>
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
              Return to Login
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
