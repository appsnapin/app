import { useEffect, useState } from 'react';

export type CameraPermissionState = 'prompt' | 'granted' | 'denied' | 'unknown';

export function usePermissionState(): CameraPermissionState {
  const [state, setState] = useState<CameraPermissionState>('unknown');

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return;
    }
    let permStatus: PermissionStatus | null = null;
    let mounted = true;

    navigator.permissions
      .query({ name: 'camera' as PermissionName })
      .then((res) => {
        if (!mounted) return;
        permStatus = res;
        setState(res.state as CameraPermissionState);
        res.onchange = () => {
          if (mounted) setState(res.state as CameraPermissionState);
        };
      })
      .catch(() => {
        if (mounted) setState('unknown');
      });

    return () => {
      mounted = false;
      if (permStatus) permStatus.onchange = null;
    };
  }, []);

  return state;
}
