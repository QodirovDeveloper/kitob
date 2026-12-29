"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { TextRange } from "@/lib/marks";
import type { Segment } from "@/lib/segments";

export type Anchor = { top: number; bottom: number; center: number };
/** `done`: barmoq yoki sichqoncha qo'yib yuborilgan, belgilash panelini ko'rsatsa bo'ladi. */
export type Selected = { range: TextRange; anchor: Anchor; done: boolean };

/** Bitta so'z: qaysi segmentda va uning qaysi harflarida. */
type Word = { index: number; from: number; to: number };
type Span = { first: Word; last: Word };

/** Barmoqni shuncha bosib tursa, so'z tanlanadi. */
const HOLD_MS = 400;
/** Shundan kam siljish hisobga kirmaydi: qo'l qimirlab ketishi mumkin. */
export const SLOP = 8;
/** Tanlash so'zdan ko'pi bilan shuncha piksel narida boshlanadi. */
const REACH = 40;

type Options = {
  stage: RefObject<HTMLElement | null>;
  track: RefObject<HTMLElement | null>;
  segments: Segment[];
  /** Tanlov bor paytda matn yurmasin va surilmasin. */
  onSelecting: (selecting: boolean) => void;
};

/**
 * So'zlarni belgilash uchun tanlash: sichqoncha bilan tortib yoki barmoq bilan bosib turib.
 *
 * Brauzerning o'z tanlovi ataylab ishlatilmaydi. U bo'lsa, telefon va kompyuterda "Nusxa olish"
 * menyusi ham chiqadi, bizda esa kitob matnidan nusxa olinmaydi.
 */
export function useTextSelection({ stage, track, segments, onSelecting }: Options) {
  const [selected, setSelected] = useState<Selected | null>(null);

  /** Hozirgi tanlov. Telefonda yangi bosish uni davom ettirishi mumkin. */
  const span = useRef<Span | null>(null);

  const clear = useCallback(() => {
    span.current = null;
    onSelecting(false);
    setSelected(null);
  }, [onSelecting]);

  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    /** Tanlovning qimirlamaydigan uchi. `null`: hozir tanlanmayapti. */
    let fixed: Word | null = null;
    let press: { id: number; x: number; y: number; touch: boolean } | null = null;
    let timer: ReturnType<typeof setTimeout>;

    const show = (next: Span, done: boolean) => {
      if (!track.current) return;
      span.current = next;
      const anchor = toAnchor(next, track.current);
      const range = toTextRange(next, segments);
      setSelected((old) => (old && old.done === done && sameRange(old.range, range) ? old : { range, anchor, done }));
    };
    const start = (x: number, y: number) => {
      const word = track.current && wordAt(track.current, segments, x, y, REACH);
      if (!word) return;
      fixed = word;
      onSelecting(true);
      show({ first: word, last: word }, false);
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element;
      // Boshqa joy bosildi: tanlov qo'yib yuboriladi, belgilash paneli va oynalar bundan mustasno.
      if (!area.contains(target)) return void (target.closest?.("[data-toolbar], dialog") || clear());
      if (event.button !== 0 || !event.isPrimary) return;
      const { clientX: x, clientY: y } = event;
      const touch = event.pointerType !== "mouse";
      press = { id: event.pointerId, x, y, touch };
      fixed = null;
      clearTimeout(timer);
      if (touch && !span.current) timer = setTimeout(() => start(x, y), HOLD_MS);
    };
    const onMove = (event: PointerEvent) => {
      if (press?.id !== event.pointerId) return;
      if (event.buttons === 0) return onUp(event); // tugma oyna tashqarisida qo'yib yuborilgan
      const { clientX: x, clientY: y } = event;
      if (!fixed) {
        if (Math.hypot(x - press.x, y - press.y) <= SLOP) return;
        clearTimeout(timer);
        if (!press.touch) start(press.x, press.y);
        // Telefonda tanlov tayyor bo'lsa, tortish uning yaqin uchini suradi.
        else if (span.current && track.current) fixed = fartherEnd(span.current, track.current, press.x, press.y);
        if (!fixed) return void (press = null);
      }
      const word = track.current && wordAt(track.current, segments, x, y);
      if (word) show(isBefore(word, fixed) ? { first: word, last: fixed } : { first: fixed, last: word }, false);
    };
    const onUp = (event: PointerEvent) => {
      if (press?.id !== event.pointerId) return;
      clearTimeout(timer);
      if (fixed && span.current) show(span.current, true);
      press = null;
      fixed = null;
    };
    const onDouble = (event: MouseEvent) => {
      start(event.clientX, event.clientY);
      if (fixed && span.current) show(span.current, true);
      fixed = null;
    };

    document.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    area.addEventListener("dblclick", onDouble);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      area.removeEventListener("dblclick", onDouble);
    };
  }, [clear, onSelecting, segments, stage, track]);

  return { selected, clear };
}

export function rectToAnchor(rect: DOMRect): Anchor {
  return { top: rect.top, bottom: rect.bottom, center: rect.left + rect.width / 2 };
}

const isBefore = (a: Word, b: Word) => a.index < b.index || (a.index === b.index && a.from < b.from);

function sameRange(a: TextRange, b: TextRange): boolean {
  return a.text === b.text && a.start.block === b.start.block && a.start.char === b.start.char;
}

/** Nuqtaga eng yaqin so'z. Avval satr, keyin satrdagi so'z tanlanadi. */
function wordAt(track: HTMLElement, segments: Segment[], x: number, y: number, reach = Infinity): Word | null {
  let element: HTMLElement | null = null;
  let nearest = Infinity;
  for (const item of track.querySelectorAll<HTMLElement>("[data-segment]")) {
    const away = gap(y, item.getBoundingClientRect().top, item.getBoundingClientRect().bottom);
    if (away < nearest) [element, nearest] = [item, away];
  }
  const index = Number(element?.dataset.segment);
  if (!element || !segments[index]) return null;

  let best: Word | null = null;
  let score = Infinity;
  for (const match of segments[index].text.matchAll(/\S+/g)) {
    const word = { index, from: match.index, to: match.index + match[0].length };
    for (const rect of rectsOf(element, word)) {
      const [dx, dy] = [gap(x, rect.left, rect.right), gap(y, rect.top, rect.bottom)];
      if (dx > reach || dy > reach || dy * 1000 + dx >= score) continue;
      score = dy * 1000 + dx;
      best = word;
    }
  }
  return best;
}

const gap = (value: number, low: number, high: number) => Math.max(0, low - value, value - high);

/** Tanlovning nuqtadan uzoqroq uchi. */
function fartherEnd({ first, last }: Span, track: HTMLElement, x: number, y: number): Word {
  const away = (word: Word, end: "first" | "last") => {
    const rects = rectsIn(track, word);
    const rect = end === "first" ? rects[0] : rects.at(-1);
    return rect ? Math.hypot((end === "first" ? rect.left : rect.right) - x, (rect.top + rect.bottom) / 2 - y) : Infinity;
  };
  return away(first, "first") > away(last, "last") ? first : last;
}

function rectsIn(track: HTMLElement, word: Word): DOMRect[] {
  const element = track.querySelector<HTMLElement>(`[data-segment="${word.index}"]`);
  return element ? rectsOf(element, word) : [];
}

function rectsOf(element: HTMLElement, { from, to }: Word): DOMRect[] {
  const range = document.createRange();
  // Belgilangan abzasda matn bir necha tugunga bo'lingan, harf raqami bo'yicha keraklisini topamiz.
  const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let before = 0;
  let started = false;
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (!started && from < before + length) {
      range.setStart(node, from - before);
      started = true;
    }
    if (started && to <= before + length) {
      range.setEnd(node, to - before);
      return [...range.getClientRects()];
    }
    before += length;
  }
  return [];
}

function toAnchor({ first, last }: Span, track: HTMLElement): Anchor {
  const rects = [...rectsIn(track, first), ...rectsIn(track, last)];
  const top = Math.min(...rects.map((rect) => rect.top));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));
  const oneLine = bottom - top < rects[0].height * 1.5;
  const [left, right] = [Math.min(...rects.map((rect) => rect.left)), Math.max(...rects.map((rect) => rect.right))];
  return { top, bottom, center: oneLine ? (left + right) / 2 : window.innerWidth / 2 };
}

function toTextRange({ first, last }: Span, segments: Segment[]): TextRange {
  const chosen = segments.slice(first.index, last.index + 1);
  let { from } = first;
  let { to } = last;
  // Bitta so'z tanlansa, yonidagi vergul yoki qo'shtirnoq kirmaydi.
  if (first.index === last.index && first.from === last.from) {
    const word = chosen[0].text.slice(from, to);
    const bare = /[\p{L}\p{N}](?:.*[\p{L}\p{N}])?(?:(?<=[gGoO])['`´ʻʼ‘’])?/u.exec(word);
    if (bare) {
      from += bare.index;
      to = from + bare[0].length;
    }
  }
  const text = chosen
    .map((segment, i) => (i === 0 ? "" : segment.continued ? " " : "\n") + segment.text.slice(i === 0 ? from : 0, i === chosen.length - 1 ? to : undefined))
    .join("");
  const place = (segment: Segment, char: number) => ({ block: segment.block, char: segment.at + char });
  return { start: place(chosen[0], from), end: place(chosen[chosen.length - 1], to), text };
}
