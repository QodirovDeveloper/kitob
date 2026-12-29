"use client";

import { useCallback, useEffect, useState } from "react";
import { useNoCopy } from "@/hooks/useNoCopy";
import { useRainSound } from "@/hooks/useRainSound";
import { useSettings } from "@/hooks/useSettings";
import type { Book } from "@/lib/types";
import { Backdrop } from "./Backdrop";
import { Home } from "./Home";
import { Reader } from "./Reader";

export function App() {
  const settings = useSettings();
  useNoCopy();
  const [book, setBook] = useState<Book | null>(null);
  const sound = useRainSound(settings.rain, settings.volume);

  const open = useCallback((next: Book) => {
    setBook(next);
    window.location.hash = "read";
  }, []);

  const close = useCallback(() => {
    setBook(null);
    window.history.replaceState(null, "", window.location.pathname);
    sound.stop();
  }, [sound]);

  // Telefondagi "orqaga" tugmasi saytdan chiqarib yubormasin, kitobni yopsin.
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === "#read") return;
      setBook(null);
      sound.stop();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [sound]);

  return (
    <main className="fixed inset-0 overflow-hidden" lang={settings.lang}>
      <Backdrop backgroundId={settings.background} moving={settings.rain} dim={settings.night} />
      {book ? (
        <Reader key={book.id} book={book} onClose={close} onInteract={sound.start} onSleep={sound.fadeOut} />
      ) : (
        <Home onOpen={open} onInteract={sound.start} />
      )}
    </main>
  );
}
