import { useCallback, useEffect, useState } from 'react';

export interface StorageEstimateInfo {
  usage: number;
  quota: number;
  percent: number;
}

export function useStorageEstimate() {
  const [estimate, setEstimate] = useState<StorageEstimateInfo>({
    usage: 0,
    quota: 1,
    percent: 0,
  });

  const refresh = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
    try {
      const est = await navigator.storage.estimate();
      const usage = est.usage ?? 0;
      const quota = est.quota ?? 1;
      setEstimate({
        usage,
        quota,
        percent: Math.min(100, Math.round((usage / Math.max(1, quota)) * 100)),
      });
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...estimate, refresh };
}
