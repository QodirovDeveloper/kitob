"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import type { TextRange } from "@/lib/marks";
import type { Segment } from "@/lib/segments";

export type Anchor = { top: number; bottom: number; center: number };
export type Selected = { range: TextRange; anchor: Anchor };

/** Telefonda tanlov chegarasi surilayotganda oyna miltillamasin. */
const SETTLE_MS = 180;

/** O'quvchi matnni tanlaganda (sichqoncha bilan yoki bosib turib) qaysi so'zlar tanlanganini aytadi. */
export function useTextSelection(track: RefObject<HTMLElement | null>, segments: Segment[]) {
  const [selected, setSelected] = useState<Selected | null>(null);

  const clear = useCallback(() => {
    document.getSelection()?.removeAllRanges();
    setSelected(null);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let mouseDown = false;

    const read = () => {
      const selection = document.getSelection();
      if (!track.current || !selection || selection.isCollapsed || selection.rangeCount === 0) {
        setSelected(null);
        return;
      }
      const range = selection.getRangeAt(0);
      const words = toTextRange(range, track.current, segments);
      setSelected(words && { range: words, anchor: toAnchor(range.getBoundingClientRect()) });
    };
    const onChange = () => {
      clearTimeout(timer);
      if (!mouseDown) timer = setTimeout(read, SETTLE_MS);
    };
    const onDown = (event: PointerEvent) => {
      mouseDown = event.pointerType === "mouse";
    };
    const onUp = () => {
      mouseDown = false;
      onChange();
    };

    document.addEventListener("selectionchange", onChange);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
    };
  }, [segments, track]);

  return { selected, clear };
}

export function toAnchor(rect: DOMRect): Anchor {
  return { top: rect.top, bottom: rect.bottom, center: rect.left + rect.width / 2 };
}

/** Brauzer tanlovini (DOM) kitobdagi joyga aylantiradi. */
function toTextRange(range: Range, track: HTMLElement, segments: Segment[]): TextRange | null {
  const elements = [...track.querySelectorAll<HTMLElement>("[data-segment]")].filter((element) => range.intersectsNode(element));
  const parts: { segment: Segment; from: number; to: number }[] = [];

  for (const element of elements) {
    const segment = segments[Number(element.dataset.segment)];
    if (!segment) continue;
    const from = element.contains(range.startContainer) ? lengthBefore(element, range.startContainer, range.startOffset) : 0;
    const to = element.contains(range.endContainer) ? lengthBefore(element, range.endContainer, range.endOffset) : segment.text.length;
    if (to > from) parts.push({ segment, from, to });
  }
  const first = parts[0];
  const last = parts.at(-1);
  if (!first || !last) return null;

  const text = parts.map(({ segment, from, to }, i) => (i === 0 ? "" : segment.continued ? " " : "\n") + segment.text.slice(from, to)).join("");
  if (!text.trim()) return null;
  return {
    start: { block: first.segment.block, char: first.segment.at + first.from },
    end: { block: last.segment.block, char: last.segment.at + last.to },
    text,
  };
}

function lengthBefore(element: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.setEnd(node, offset);
  return range.toString().length;
}
