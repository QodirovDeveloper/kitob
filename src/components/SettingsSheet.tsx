"use client";

import type { ReactNode } from "react";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { BackgroundPicker } from "./BackgroundPicker";
import { Choice, Sheet, Slider, Switch } from "./ui";

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang, night, textScale, font, spacing, width, autoHide } = useSettings();
  return (
    <Sheet title={t.settings} closeLabel={t.close} onClose={onClose}>
      <p className="mb-2">{t.backgrounds}</p>
      <BackgroundPicker />
      <div className="mt-4 flex flex-col">
        <Row label={`${t.textSize}: ${Math.round(textScale * 100)}%`} wide>
          <Slider label={t.textSize} min={0.7} max={1.7} step={0.05} value={textScale} onChange={(value) => updateSettings({ textScale: value })} />
        </Row>
        <Row label={t.font}>
          <Choice
            value={font}
            options={[["serif", t.fontSerif], ["sans", t.fontSans]]}
            onChange={(value) => updateSettings({ font: value })}
          />
        </Row>
        <Row label={t.spacing}>
          <Choice
            value={spacing}
            options={[["tight", t.spacingTight], ["normal", t.normal], ["loose", t.spacingLoose]]}
            onChange={(value) => updateSettings({ spacing: value })}
          />
        </Row>
        <Row label={t.width}>
          <Choice
            value={width}
            options={[["narrow", t.widthNarrow], ["normal", t.normal], ["wide", t.widthWide]]}
            onChange={(value) => updateSettings({ width: value })}
          />
        </Row>
        <Row label={t.night} hint={t.nightHint}>
          <Switch label={t.night} checked={night} onChange={(on) => updateSettings({ night: on })} />
        </Row>
        <Row label={t.autoHide}>
          <Switch label={t.autoHide} checked={autoHide} onChange={(on) => updateSettings({ autoHide: on })} />
        </Row>
        <Row label={t.language}>
          <Choice value={lang} options={[["uz", "Oʻzbekcha"], ["en", "English"]]} onChange={(value) => updateSettings({ lang: value })} />
        </Row>
      </div>
    </Sheet>
  );
}

function Row({ label, hint, wide = false, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`border-t border-paper/10 py-2 ${wide ? "pt-3" : "flex min-h-13 items-center justify-between gap-4"}`}>
      <div>
        <p>{label}</p>
        {hint && <p className="mt-0.5 text-sm leading-snug text-paper/65">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
