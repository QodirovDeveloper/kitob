"use client";

import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { findBackground, type VideoBackground } from "@/lib/backgrounds";

type Props = {
  backgroundId: string;
  /** Video yuradimi yoki to'xtab turadimi. */
  moving: boolean;
  dim: boolean;
};

/** Ekranning butun orqa foni: video yoki bir xil rang. Video ustida faqat matn o'qilishi uchun soya bor. */
export function Backdrop({ backgroundId, moving, dim }: Props) {
  const background = findBackground(backgroundId);
  return (
    <div className="absolute inset-0" aria-hidden="true">
      {background.kind === "video" ? (
        <>
          <VideoBackdrop background={background} moving={moving} />
          <div className="absolute inset-0 bg-linear-to-b from-ink/25 via-ink/35 to-ink/85" />
        </>
      ) : (
        <div className="appear absolute inset-0" style={{ background: background.color }} />
      )}
      <div className={`absolute inset-0 bg-black transition-opacity duration-700 ${dim ? "opacity-55" : "opacity-0"}`} />
    </div>
  );
}

function VideoBackdrop({ background, moving }: { background: VideoBackground; moving: boolean }) {
  const isWide = useMediaQuery("(min-aspect-ratio: 1/1)");
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const { src, poster } = isWide && background.wide ? background.wide : background;
  return (
    <div key={src} className="appear absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${poster}")` }}>
      {!still && <LoopingVideo src={src} moving={moving} />}
    </div>
  );
}

/** Video rostdan yura boshlagandagina ko'rinadi. Brauzer uni boshlatmasa, orqadagi rasm qoladi. */
function LoopingVideo({ src, moving }: { src: string; moving: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true; // ovozsiz bo'lmasa, brauzer o'zi boshlatmaydi
    const sync = () => {
      if (!moving || document.hidden) video.pause();
      else if (video.paused) video.play().catch(() => {});
    };
    sync();
    // Batareya tejash rejimida telefon videoni faqat ekranga bosilganda boshlatadi.
    document.addEventListener("pointerup", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("pointerup", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [moving]);

  return (
    <video
      ref={ref}
      className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${started ? "" : "opacity-0"}`}
      src={src}
      onPlaying={() => setStarted(true)}
      muted
      loop
      playsInline
      preload="auto"
    />
  );
}
