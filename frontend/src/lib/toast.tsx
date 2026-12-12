import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface Toast { id: number; kind: 'success' | 'error'; text: string }
const ToastContext = createContext<(kind: Toast['kind'], text: string) => void>(() => {});

/** Lightweight toast stack; messages dismiss themselves after a few seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:items-end" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rise max-w-sm rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${
              t.kind === 'success' ? 'bg-ink text-paper ring-1 ring-line' : 'bg-coral-soft text-coral ring-1 ring-coral/40'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
