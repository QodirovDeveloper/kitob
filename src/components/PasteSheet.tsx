"use client";

import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import { FIELD, PrimaryButton, Sheet } from "./ui";

export function PasteSheet({ onClose, onSubmit }: { onClose: () => void; onSubmit: (text: string, title: string) => void }) {
  const { t } = useSettings();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");

  return (
    <Sheet title={t.pasteTitle} closeLabel={t.close} onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim()) onSubmit(text, title);
        }}
      >
        <input id="paste-title" className={FIELD} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.pasteName} aria-label={t.pasteName} />
        <textarea
          id="paste-text"
          className={`${FIELD} h-[38dvh] resize-none`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.pasteText}
          aria-label={t.pasteText}
          data-autofocus
        />
        <PrimaryButton type="submit" disabled={!text.trim()}>
          {t.pasteStart}
        </PrimaryButton>
      </form>
    </Sheet>
  );
}
