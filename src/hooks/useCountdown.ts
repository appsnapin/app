import { useCallback, useEffect, useRef, useState } from 'react';

export function useCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const timerRef = useRef<number | null>(null);
  const resolveRef = useRef<((completed: boolean) => void) | null>(null);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
    setSecondsLeft(0);
    if (resolveRef.current) {
      resolveRef.current(false);
      resolveRef.current = null;
    }
  }, []);

  const run = useCallback(
    (seconds: number, onTick?: (remaining: number) => void): Promise<boolean> => {
      cancel();
      if (seconds <= 0) {
        return Promise.resolve(true);
      }
      return new Promise((resolve) => {
        resolveRef.current = resolve;
        setRunning(true);
        let rem = seconds;
        setSecondsLeft(rem);
        onTick?.(rem);

        timerRef.current = window.setInterval(() => {
          rem -= 1;
          if (rem <= 0) {
            if (timerRef.current !== null) {
              window.clearInterval(timerRef.current);
              timerRef.current = null;
            }
            setRunning(false);
            setSecondsLeft(0);
            const done = resolveRef.current;
            resolveRef.current = null;
            done?.(true);
          } else {
            setSecondsLeft(rem);
            onTick?.(rem);
          }
        }, 1000);
      });
    },
    [cancel],
  );

  useEffect(() => () => cancel(), [cancel]);

  return { secondsLeft, running, run, cancel };
}
