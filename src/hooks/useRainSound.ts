"use client";

import { useCallback, useEffect, useRef } from "react";
import { RainSound } from "@/lib/sound/player";

/** `start` ni bosish hodisasi ichida chaqirish kerak, aks holda brauzer ovozga ruxsat bermaydi. */
export function useRainSound(enabled: boolean, volume: number) {
  const sound = useRef<RainSound | null>(null);
  const level = enabled ? volume : 0;

  const start = useCallback(() => {
    sound.current ??= new RainSound();
    sound.current.setVolume(level);
    sound.current.start().catch((error) => console.warn("Ovoz ishga tushmadi:", error));
  }, [level]);

  const stop = useCallback(() => {
    void sound.current?.dispose();
    sound.current = null;
  }, []);

  const fadeOut = useCallback(() => sound.current?.fadeOut(), []);

  useEffect(() => sound.current?.setVolume(level), [level]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) void sound.current?.pause();
      else void sound.current?.start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [stop]);

  return { start, stop, fadeOut };
}
