import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

interface ToastContextType {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

// Standalone toast helper that can be called anywhere
type ToastListener = (toast: Omit<ToastItem, 'id'>) => void;
let globalToastListener: ToastListener | null = null;

export const toast = {
  success: (title: string, description?: string, duration?: number) => {
    globalToastListener?.({ type: 'success', title, description, duration });
  },
  error: (title: string, description?: string, duration?: number) => {
    globalToastListener?.({ type: 'error', title, description, duration });
  },
  info: (title: string, description?: string, duration?: number) => {
    globalToastListener?.({ type: 'info', title, description, duration });
  },
  warning: (title: string, description?: string, duration?: number) => {
    globalToastListener?.({ type: 'warning', title, description, duration });
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastItem = { ...t, id };
    setToasts((prev) => [...prev.slice(-4), newToast]); // Keep at most 5 visible toasts
    return id;
  }, []);

  useEffect(() => {
    globalToastListener = addToast;
    return () => {
      globalToastListener = null;
    };
  }, [addToast]);

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <Toaster toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      toasts: [],
      addToast: () => '',
      removeToast: () => {},
      toast,
    };
  }
  return { ...context, toast };
};

const typeIcons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
  error: <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />,
  info: <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
};

const typeBorders: Record<ToastType, string> = {
  success: 'border-emerald-500/30',
  error: 'border-rose-500/30',
  info: 'border-blue-500/30',
  warning: 'border-amber-500/30',
};

export const Toaster: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-50 flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((t) => (
        <ToastSingle key={t.id} item={t} onDismiss={() => onDismiss(t.id)} />
      ))}
    </div>
  );
};

const ToastSingle: React.FC<{
  item: ToastItem;
  onDismiss: () => void;
}> = ({ item, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss();
    }, item.duration || 4000);
    return () => clearTimeout(timer);
  }, [item, onDismiss]);

  return (
    <div
      className={cn(
        'pointer-events-auto flex items-start gap-3 p-3.5 rounded-lg border bg-card text-card-foreground shadow-lg transition-all animate-in fade-in slide-in-from-bottom-3 duration-200',
        typeBorders[item.type]
      )}
    >
      {typeIcons[item.type]}
      <div className="flex-1 min-w-0 pr-1">
        <p className="text-xs font-semibold text-foreground leading-tight">{item.title}</p>
        {item.description && (
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{item.description}</p>
        )}
      </div>
      <button
        onClick={onDismiss}
        className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors cursor-pointer shrink-0 -mr-1 -mt-1"
        aria-label="Dismiss toast"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
