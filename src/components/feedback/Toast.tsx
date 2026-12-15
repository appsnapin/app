import { X } from 'lucide-react';
import { useUiStore } from '@/store/ui';

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[600] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-md pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto glass rounded-full px-4 py-3 flex items-center justify-between gap-3 shadow-lg ${
            t.kind === 'error' ? 'border-danger/40 text-danger' : 'text-cocoa-900'
          }`}
        >
          <span className="text-[0.875rem] font-medium pl-1">{t.message}</span>
          <div className="flex items-center gap-2 shrink-0">
            {t.actionLabel && t.onAction && (
              <button
                type="button"
                onClick={() => {
                  t.onAction?.();
                  dismiss(t.id);
                }}
                className="text-[0.8125rem] font-semibold text-rose-700 hover:underline px-2 py-1 cursor-pointer"
              >
                {t.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-full hover:bg-blush-200/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
