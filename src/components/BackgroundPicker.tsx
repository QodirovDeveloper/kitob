"use client";

import { updateSettings, useSettings } from "@/hooks/useSettings";
import { BACKGROUNDS, findBackground, type Background } from "@/lib/backgrounds";

export function BackgroundPicker() {
  const { t, lang, background } = useSettings();
  const current = findBackground(background).id;
  return (
    <ul aria-label={t.backgrounds} className="grid grid-cols-3 gap-x-2 gap-y-3">
      {BACKGROUNDS.map((item) => {
        const selected = item.id === current;
        return (
          <li key={item.id}>
            <button type="button" aria-pressed={selected} onClick={() => updateSettings({ background: item.id })} className="group w-full rounded-lg text-center">
              <span
                className={`block h-12 rounded-lg ring-2 transition ${selected ? "ring-accent" : "ring-transparent group-hover:ring-white/30"}`}
                style={{ background: preview(item) }}
              />
              <span className={`mt-1.5 block text-xs leading-tight ${selected ? "text-white" : "text-white/60"}`}>{item.name[lang]}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function preview(item: Background): string {
  return item.kind === "video" ? `center / cover url("${item.poster}")` : item.color;
}
