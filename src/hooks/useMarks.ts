"use client";

import { useCallback, useState } from "react";
import {
  addHighlight,
  loadMarks,
  storeMarks,
  toggleBookmark,
  type Color,
  type Highlight,
  type Mark,
  type TextRange,
} from "@/lib/marks";
import type { Segment } from "@/lib/segments";
import type { Block } from "@/lib/types";

/** Shu kitobning xatcho'plari, rangli belgilari va eslatmalari. Har o'zgarishda qurilmaga yoziladi. */
export function useMarks(bookId: string, blocks: Block[]) {
  const [marks, setMarks] = useState<Mark[]>(() => loadMarks(bookId));

  const update = useCallback(
    (next: Mark[]) => {
      setMarks(next);
      storeMarks(bookId, next);
    },
    [bookId],
  );

  return {
    marks,
    highlight(range: TextRange, color: Color): Highlight {
      const result = addHighlight(blocks, marks, range, color);
      update(result.marks);
      return result.added;
    },
    change: (id: string, change: Partial<Pick<Highlight, "color" | "note">>) =>
      update(marks.map((mark) => (mark.id === id && mark.kind === "highlight" ? { ...mark, ...change } : mark))),
    remove: (id: string) => update(marks.filter((mark) => mark.id !== id)),
    toggleBookmark: (segment: Segment) => update(toggleBookmark(marks, segment)),
  };
}
