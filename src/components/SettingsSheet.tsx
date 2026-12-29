"use client";

import type { ReactNode } from "react";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { BackgroundPicker } from "./BackgroundPicker";
import { Choice, Sheet, Slider, Switch } from "./ui";

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang, night, textScale, serif, spacing, width, autoHide } = useSettings();
  return (
    <Sheet title={t.settings} closeLabel={t.close} onClose={onClose}>
      <BackgroundPicker />
      <div className="mt-3 flex flex-col">
        <Row label={`${t.textSize}: ${Math.round(textScale * 100)}%`} wide>
          <Slider label={t.textSize} min={0.7} max={1.7} step={0.05} value={textScale} onChange={(value) => updateSettings({ textScale: value })} />
        </Row>
        <Row label={t.font}>
          <Choice
            value={serif ? "serif" : "sans"}
            options={[["sans", t.fontSans], ["serif", t.fontSerif]]}
            onChange={(value) => updateSettings({ serif: value === "serif" })}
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
        <Row label={t.night}>
          <Switch label={t.night} checked={night} onChange={(on) => updateSettings({ night: on })} />
        </Row>
        <Row label={t.autoHide}>
          <Switch label={t.autoHide} checked={autoHide} onChange={(on) => updateSettings({ autoHide: on })} />
        </Row>
        <Row label={t.language}>
          <Choice value={lang} options={[["uz", "O'zbekcha"], ["en", "English"]]} onChange={(value) => updateSettings({ lang: value })} />
        </Row>
      </div>
    </Sheet>
  );
}

function Row({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`py-2 ${wide ? "" : "flex min-h-11 items-center justify-between gap-4"}`}>
      <p>{label}</p>
      {children}
    </div>
  );
}
