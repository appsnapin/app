import { create } from 'zustand';

export interface ToastItem {
  id: string;
  kind: 'info' | 'success' | 'error';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface UiStore {
  toasts: ToastItem[];
  storageWarning: boolean;
  privateModeBanner: boolean;
  swUpdateReady: boolean;
  swRefreshFn: (() => void) | null;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  setStorageWarning: (v: boolean) => void;
  setPrivateModeBanner: (v: boolean) => void;
  setSwUpdate: (ready: boolean, refreshFn?: () => void) => void;
}

export const useUiStore = create<UiStore>((set) => ({
  toasts: [],
  storageWarning: false,
  privateModeBanner: false,
  swUpdateReady: false,
  swRefreshFn: null,
  pushToast: (toast) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
    if (!toast.actionLabel) {
      const ms = toast.kind === 'error' ? 7000 : 4000;
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, ms);
    }
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setStorageWarning: (v) => set({ storageWarning: v }),
  setPrivateModeBanner: (v) => set({ privateModeBanner: v }),
  setSwUpdate: (ready, refreshFn) =>
    set({ swUpdateReady: ready, swRefreshFn: refreshFn ?? null }),
}));
