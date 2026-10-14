import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/modal';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';
import { toast } from '../ui/toast';
import { User, AlertCircle, CheckCircle, ShieldCheck } from 'lucide-react';

interface RenameUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRenamed?: (newName: string) => void;
}

export const RenameUserModal: React.FC<RenameUserModalProps> = ({
  isOpen,
  onClose,
  onRenamed,
}) => {
  const { user, refreshUser } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(user?.displayName || '');
      setError(null);
      setSuccess(null);
    }
  }, [isOpen, user?.displayName]);

  const trimmed = displayName.trim();
  const isUnchanged = trimmed === (user?.displayName || '').trim();
  const isValid = trimmed.length >= 2 && trimmed.length <= 50;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isValid || isUnchanged || isLoading) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await api.patch('/members/me', { displayName: trimmed });
      await refreshUser();
      toast.success('Display Name Updated', `Officer name set to "${trimmed}"`);
      onRenamed?.(trimmed);
      onClose();
    } catch (err: any) {
      const msg = err.message || 'Failed to update name. Please try again.';
      setError(msg);
      toast.error('Rename Failed', msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onClose}
      title="Rename Officer Display Name"
      description="Update your in-game or departmental call name. This name is reflected on the Live Duty Board, shift logs, and reports."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="display-name-input" className="text-xs font-medium text-foreground">
              Officer Display Name <span className="text-destructive">*</span>
            </label>
            <span
              className={`text-[11px] font-mono ${
                trimmed.length > 50 || (trimmed.length > 0 && trimmed.length < 2)
                  ? 'text-destructive'
                  : 'text-muted-foreground'
              }`}
            >
              {trimmed.length}/50
            </span>
          </div>

          <Input
            id="display-name-input"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. John Miller, Dr. Sarah Connor"
            icon={<User className="w-4 h-4" />}
            disabled={isLoading}
            autoFocus
            maxLength={50}
          />

          <p className="text-[11px] text-muted-foreground">
            Must be between 2 and 50 characters. Use your official EMS designation or in-character name.
          </p>
        </div>

        {/* Live Preview Box */}
        <div className="p-3 rounded-md bg-muted/40 border border-border/60 text-xs space-y-1.5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-3 h-3 text-primary" />
            <span>Duty Board Preview</span>
          </div>
          <div className="flex items-center gap-2 font-medium">
            <span className="text-foreground">{trimmed || 'Officer Name'}</span>
            <span className="text-muted-foreground font-mono text-[11px]">
              • {user?.emsId || 'EMS-PENDING'}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border/60">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isLoading}
            className="text-xs"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant="default"
            disabled={!isValid || isUnchanged || isLoading}
            isLoading={isLoading}
            className="text-xs px-4"
          >
            {isUnchanged ? 'No Changes' : 'Save Name'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
