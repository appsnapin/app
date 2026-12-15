import { useMemo } from 'react';
import { detectShareCapabilities } from '@/core/share/capabilities';

export function useCapabilities() {
  return useMemo(() => {
    const share = detectShareCapabilities();
    const hasCamera =
      typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
    const hasWebGL2 = (() => {
      if (typeof document === 'undefined') return false;
      try {
        return Boolean(document.createElement('canvas').getContext('webgl2'));
      } catch {
        return false;
      }
    })();
    const isLowPower =
      typeof navigator !== 'undefined' &&
      (((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2 ||
        (navigator.hardwareConcurrency ?? 8) <= 4);

    return {
      ...share,
      hasCamera,
      hasWebGL2,
      isLowPower,
    };
  }, []);
}
