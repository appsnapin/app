import { useEffect, useState } from 'react';
import { useSettingsStore } from '@/store/settings';

export function useReducedMotion(): boolean {
  const override = useSettingsStore((s) => s.reducedMotionOverride);
  const [systemPref, setSystemPref] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystemPref(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return override || systemPref;
}
