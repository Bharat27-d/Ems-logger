import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface-darkest flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface-dark border border-surface-border rounded-2xl p-6 sm:p-8 shadow-2xl text-center">
        <div className="w-14 h-14 bg-amber-950/80 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-800">
          <ShieldAlert className="w-8 h-8 text-amber-400" />
        </div>
        <h1 className="text-xl font-bold text-white tracking-tight">403 — Clearance Denied</h1>
        <p className="text-xs text-slate-400 mt-2 leading-relaxed">
          You do not have the required permissions or assigned roles to access this department resource.
        </p>

        <div className="mt-6">
          <Button onClick={() => navigate('/dashboard')} variant="primary" className="w-full text-xs" icon={<ArrowLeft className="w-4 h-4" />}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
};
