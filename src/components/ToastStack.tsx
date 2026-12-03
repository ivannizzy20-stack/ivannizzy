import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:bottom-4 sm:right-4 z-[60] flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto bg-zinc-950 text-white border border-zinc-700 px-4 py-3 flex items-start justify-between gap-3 shadow-lg"
        >
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            {toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-white shrink-0 mt-0.5" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-white shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            aria-label="Fechar notificação"
            onClick={() => dismissToast(toast.id)}
            className="text-zinc-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
