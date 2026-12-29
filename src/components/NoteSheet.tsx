"use client";

import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import type { Highlight } from "@/lib/marks";
import { FIELD, PrimaryButton, Sheet } from "./ui";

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
        <blockquote className="line-clamp-3 font-serif text-base whitespace-pre-line text-paper/75">{mark.text}</blockquote>
        <textarea
          id="note-text"
          data-autofocus
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t.noteText}
          aria-label={t.noteText}
          className={`${FIELD} h-28 resize-none`}
        />
        <PrimaryButton type="submit">{t.save}</PrimaryButton>
      </form>
    </Sheet>
  );
}
