"use client";

import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import { Sheet } from "./ui";

export function PasteSheet({ onClose, onSubmit }: { onClose: () => void; onSubmit: (text: string, title: string) => void }) {
  const { t } = useSettings();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const field = "w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-base placeholder:text-white/60";

  return (
    <Sheet title={t.pasteTitle} closeLabel={t.close} onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim()) onSubmit(text, title);
        }}
      >
        <input id="paste-title" className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.pasteName} aria-label={t.pasteName} />
        <textarea
          id="paste-text"
          className={`${field} h-[38dvh] resize-none`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.pasteText}
          aria-label={t.pasteText}
          data-autofocus
        />
        <button type="submit" disabled={!text.trim()} className="h-11 rounded-full bg-accent text-[15px] font-medium transition disabled:cursor-default disabled:opacity-40">
          {t.pasteStart}
        </button>
      </form>
    </Sheet>
  );
}
