"use client";

import { Check, Copy, MessageSquareText, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useSettings } from "@/hooks/useSettings";
import { useIsPhone } from "@/hooks/useMediaQuery";
import type { Anchor } from "@/hooks/useTextSelection";
import { copyText } from "@/lib/copy";
import { COLORS, type Color, type Highlight } from "@/lib/marks";
import { IconButton } from "./ui";

export const SWATCH: Record<Color, string> = {
  yellow: "bg-[#f5cf5b]",
  green: "bg-[#7ed39b]",
  blue: "bg-[#7fb5ff]",
  pink: "bg-[#ff9dbb]",
};

type Props = {
  anchor: Anchor;
  /** Bosilgan belgi. Yangi tanlov bo'lsa, `undefined`. */
  mark?: Highlight;
  /** Nusxa olinadigan matn. */
  quote: string;
  onColor: (color: Color) => void;
  onNote: () => void;
  onRemove: () => void;
};

const WIDTH = 296;
const HEIGHT = 48;

/** Tanlangan matn yonida chiqadigan kichik panel: rang, eslatma, nusxa. */
export function MarkToolbar({ anchor, mark, quote, onColor, onNote, onRemove }: Props) {
  const { t } = useSettings();
  const isPhone = useIsPhone();
  const [copied, setCopied] = useState(false);
  const copy = () => void copyText(quote).then(setCopied);

  // Telefonda panel pastda, bosh barmoq yonida turadi: matnni ham, telefonning o'z menyusini ham to'smaydi.
  if (isPhone) {
    return (
      <div
        data-toolbar
        role="toolbar"
        aria-label={t.highlightWith}
        className="appear fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-20 rounded-2xl border border-white/10 glass p-2 shadow-2xl select-none [animation-duration:150ms]"
        onMouseDown={(event) => event.preventDefault()}
      >
        {mark?.note && <NoteText note={mark.note} onClick={onNote} />}
        <div className="flex justify-around">
          <Colors current={mark?.color} onColor={onColor} />
        </div>
        <div className="mt-1 flex gap-2">
          <Action icon={<MessageSquareText />} name={t.note} onClick={onNote} />
          <Action icon={copied ? <Check /> : <Copy />} name={copied ? t.copied : t.copyShort} onClick={copy} />
          {mark && <Action icon={<Trash2 />} name={t.remove} onClick={onRemove} />}
        </div>
      </div>
    );
  }

  // Panel tanlangan matn ostida turadi. Joy bo'lmasa, tepaga o'tadi.
  const fitsBelow = anchor.bottom + HEIGHT + 90 < window.innerHeight;
  const top = fitsBelow ? anchor.bottom + 12 : Math.max(8, anchor.top - HEIGHT - 12);
  const left = Math.min(window.innerWidth - WIDTH - 8, Math.max(8, anchor.center - WIDTH / 2));

  return (
    <div
      data-toolbar
      role="toolbar"
      aria-label={t.highlightWith}
      style={{ top, left, width: WIDTH }}
      className="appear fixed z-20 rounded-2xl border border-white/10 glass shadow-2xl select-none [animation-duration:150ms]"
      // Bosilganda tanlov yo'qolib qolmasin.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="flex h-12 items-center justify-between px-2">
        <Colors current={mark?.color} onColor={onColor} />
        <span className="h-5 w-px bg-white/15" />
        <IconButton label={t.note} onClick={onNote}>
          <MessageSquareText />
        </IconButton>
        <IconButton label={copied ? t.copied : t.copy} onClick={copy}>
          {copied ? <Check /> : <Copy />}
        </IconButton>
        {mark && (
          <IconButton label={t.remove} onClick={onRemove}>
            <Trash2 />
          </IconButton>
        )}
      </div>
      {mark?.note && <NoteText note={mark.note} onClick={onNote} />}
    </div>
  );
}

function Colors({ current, onColor }: { current?: Color; onColor: (color: Color) => void }) {
  const { t } = useSettings();
  return COLORS.map((color) => (
    <button
      key={color}
      type="button"
      aria-label={`${t.highlightWith}: ${t.colors[color]}`}
      aria-pressed={current === color}
      title={t.colors[color]}
      onClick={() => onColor(color)}
      className="grid size-9 place-items-center rounded-full hover:bg-white/10 max-sm:h-11 max-sm:w-12 sm:pointer-coarse:size-11"
    >
      <span className={`size-5 rounded-full max-sm:size-6 ${SWATCH[color]} ${current === color ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : ""}`} />
    </button>
  ));
}

function Action({ icon, name, onClick }: { icon: ReactNode; name: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white/8 text-[13px] active:bg-white/20 [&_svg]:size-4">
      {icon}
      {name}
    </button>
  );
}

function NoteText({ note, onClick }: { note: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="line-clamp-3 w-full px-4 pt-1 pb-3 text-left text-sm whitespace-pre-line text-white/85">
      {note}
    </button>
  );
}
