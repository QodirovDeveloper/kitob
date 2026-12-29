"use client";

import { useEffect } from "react";

const EVENTS = ["copy", "cut", "contextmenu", "dragstart"] as const;

/**
 * Saytdagi matndan nusxa olinmasin: Ctrl+C, o'ng tugma menyusi va matnni tortib chiqarish ishlamaydi.
 * Matnni tanlashning o'zi CSS da yopilgan (globals.css, body). Yozish maydonlariga tegilmaydi.
 *
 * Bu oddiy to'siq: ekran rasmi yoki brauzerning dasturchi oynasini hech bir sayt yopa olmaydi.
 */
export function useNoCopy() {
  useEffect(() => {
    const stop = (event: Event) => {
      if (!(event.target instanceof Element && event.target.closest("input, textarea"))) event.preventDefault();
    };
    for (const name of EVENTS) document.addEventListener(name, stop);
    return () => {
      for (const name of EVENTS) document.removeEventListener(name, stop);
    };
  }, []);
}
