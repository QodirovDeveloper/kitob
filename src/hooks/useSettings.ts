"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_BACKGROUND } from "@/lib/backgrounds";
import { STRINGS, type Lang, type Strings } from "@/lib/i18n";
import { readLocal, writeLocal } from "@/lib/storage";

export type Settings = {
  lang: Lang;
  background: string;
  rain: boolean;
  volume: number;
  speed: number;
  night: boolean;
  textScale: number;
  font: "serif" | "sans";
  /** Satrlar orasi va matn kengligi. */
  spacing: "tight" | "normal" | "loose";
  width: "narrow" | "normal" | "wide";
  autoHide: boolean;
};

const DEFAULTS: Settings = {
  lang: "uz",
  background: DEFAULT_BACKGROUND,
  rain: true,
  volume: 0.6,
  speed: 1,
  night: false,
  textScale: 1,
  font: "serif",
  spacing: "normal",
  width: "normal",
  autoHide: true,
};

const KEY = "reading-rain:settings";
const listeners = new Set<() => void>();
let current: Settings | undefined;

function getSettings(): Settings {
  current ??= { ...DEFAULTS, ...readLocal<Partial<Settings>>(KEY) };
  return current;
}

export function updateSettings(change: Partial<Settings>) {
  current = { ...getSettings(), ...change };
  writeLocal(KEY, current);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Sozlamalar bitta joyda turadi, istalgan komponent o'qiy oladi. */
export function useSettings(): Settings & { t: Strings } {
  const settings = useSyncExternalStore(subscribe, getSettings, () => DEFAULTS);
  return { ...settings, t: STRINGS[settings.lang] };
}
