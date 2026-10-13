import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';

export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-sm border-border text-center shadow-sm">
        <CardContent className="p-6 space-y-4">
          <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center justify-center mx-auto text-amber-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-foreground tracking-tight">403 — Clearance Denied</h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              You do not have the required permissions or assigned roles to access this department resource.
            </p>
          </div>

          <div className="pt-2">
            <Button
              onClick={() => navigate('/dashboard')}
              variant="default"
              className="w-full text-xs"
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
            >
              Back to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
