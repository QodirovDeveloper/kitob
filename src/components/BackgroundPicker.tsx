"use client";

import { updateSettings, useSettings } from "@/hooks/useSettings";
import { BACKGROUNDS, findBackground, type Background } from "@/lib/backgrounds";

export function BackgroundPicker() {
  const { t, lang, background } = useSettings();
  const current = findBackground(background).id;
  return (
    <ul aria-label={t.backgrounds} className="grid grid-cols-3 gap-3 p-1">
      {BACKGROUNDS.map((item) => {
        const selected = item.id === current;
        return (
          <li key={item.id}>
            <button type="button" aria-pressed={selected} onClick={() => updateSettings({ background: item.id })} className="group w-full rounded-[3px] text-left">
              <span
                className={`block h-14 rounded-[3px] ring-1 transition ${selected ? "ring-paper ring-offset-3 ring-offset-panel" : "ring-paper/15 group-hover:ring-paper/45"}`}
                style={{ background: preview(item) }}
              />
              <span className={`mt-2 block text-sm leading-tight ${selected ? "text-paper" : "text-paper/65"}`}>{item.name[lang]}</span>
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
