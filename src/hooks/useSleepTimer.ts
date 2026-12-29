"use client";

import { useCallback, useEffect, useState } from "react";

/** Uyqu taymeri: belgilangan daqiqadan keyin `onEnd` chaqiriladi. */
export function useSleepTimer(onEnd: () => void) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [minutesLeft, setMinutesLeft] = useState(0);

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => {
      const left = endsAt - Date.now();
      setMinutesLeft(Math.ceil(left / 60_000));
      if (left > 0) return;
      setEndsAt(null);
      onEnd();
    }, 1000);
    return () => clearInterval(timer);
  }, [endsAt, onEnd]);

  const start = useCallback((minutes: number) => {
    setMinutesLeft(minutes);
    setEndsAt(minutes > 0 ? Date.now() + minutes * 60_000 : null);
  }, []);

  return { minutesLeft: endsAt === null ? 0 : minutesLeft, start };
}
