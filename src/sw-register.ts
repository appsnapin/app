import { registerSW } from 'virtual:pwa-register';
import { useUiStore } from './store/ui';

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  const updateSW = registerSW({
    onNeedRefresh() {
      useUiStore.getState().pushToast({
        kind: 'info',
        message: 'A new version is ready',
        actionLabel: 'Refresh',
        onAction: () => {
          void updateSW(true);
        },
      });
    },
    onOfflineReady() {
      // Ready for offline use
    },
  });
}
