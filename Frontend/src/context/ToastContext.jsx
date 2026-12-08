import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { Link } from 'react-router-dom';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (message, opts = {}) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((t) => [...t.slice(-2), { id, message, type: opts.type || 'success', image: opts.image, action: opts.action }]);
      setTimeout(() => dismiss(id), opts.duration || 3800);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm items-center gap-3 bg-ink p-3 pr-2 text-white">
            {t.image ? (
              <img src={t.image} alt="" className="h-12 w-10 rounded-lg bg-white object-cover" />
            ) : t.type === 'error' ? (
              <AlertCircle className="ml-1 h-5 w-5 shrink-0 text-red-300" />
            ) : (
              <CheckCircle2 className="ml-1 h-5 w-5 shrink-0 text-ice-100" />
            )}
            <p className="flex-1 text-sm">{t.message}</p>
            {t.action && (
              <Link to={t.action.to} onClick={() => dismiss(t.id)} className="px-2 py-1.5 text-xs uppercase tracking-luxe text-white underline underline-offset-4">
                {t.action.label}
              </Link>
            )}
            <button onClick={() => dismiss(t.id)} className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
