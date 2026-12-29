"use client";

import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import type { Highlight } from "@/lib/marks";
import { Sheet } from "./ui";

type Props = { mark: Highlight; onSave: (note: string | undefined) => void; onClose: () => void };

export function NoteSheet({ mark, onSave, onClose }: Props) {
  const { t } = useSettings();
  const [note, setNote] = useState(mark.note ?? "");
  return (
    <Sheet title={t.note} closeLabel={t.close} onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(note.trim() || undefined);
        }}
      >
        <blockquote className="line-clamp-3 text-sm whitespace-pre-line text-white/65">{mark.text}</blockquote>
        <textarea
          id="note-text"
          data-autofocus
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t.noteText}
          aria-label={t.noteText}
          className="h-28 w-full resize-none rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-base placeholder:text-white/60"
        />
        <button type="submit" className="h-11 rounded-full bg-accent text-[15px] font-medium">
          {t.save}
        </button>
      </form>
    </Sheet>
  );
}
