import type { Segment } from "./segments";
import { readLocal, writeLocal } from "./storage";
import type { Block } from "./types";

/**
 * Kitobdagi joy: qaysi abzas va uning nechanchi harfi. Ekran, shrift yoki til o'zgarsa ham
 * shu joy o'zgarmaydi, shuning uchun belgilar doim o'z so'zlarida qoladi.
 */
export type Place = { block: number; char: number };

export const COLORS = ["yellow", "green", "blue", "pink"] as const;
export type Color = (typeof COLORS)[number];

type Base = { id: string; start: Place; text: string; at: number };
export type Bookmark = Base & { kind: "bookmark" };
export type Highlight = Base & { kind: "highlight"; end: Place; color: Color; note?: string };
export type Mark = Bookmark | Highlight;

/** Tanlangan yoki topilgan matn bo'lagi. */
export type TextRange = { start: Place; end: Place; text: string };

const key = (bookId: string) => `reading-rain:marks:${bookId}`;

export const loadMarks = (bookId: string): Mark[] => readLocal<Mark[]>(key(bookId)) ?? [];
export const storeMarks = (bookId: string, marks: Mark[]) => writeLocal(key(bookId), marks.length > 0 ? marks : null);

export function comparePlaces(a: Place, b: Place): number {
  return a.block - b.block || a.char - b.char;
}

const sorted = (marks: Mark[]) => [...marks].sort((a, b) => comparePlaces(a.start, b.start));

/** Ustma-ust tushgan belgilar bittaga birlashadi, izohlari ham yo'qolmaydi. */
export function addHighlight(blocks: Block[], marks: Mark[], range: TextRange, color: Color): { marks: Mark[]; added: Highlight } {
  const touches = (mark: Mark): mark is Highlight =>
    mark.kind === "highlight" && comparePlaces(mark.start, range.end) < 0 && comparePlaces(range.start, mark.end) < 0;
  const old = marks.filter(touches);
  const places = [range, ...old].flatMap(({ start, end }) => [start, end]).sort(comparePlaces);
  const start = places[0];
  const end = places[places.length - 1];
  const added: Highlight = {
    kind: "highlight",
    id: createMarkId(),
    start,
    end,
    text: old.length > 0 ? textBetween(blocks, start, end) : range.text,
    color,
    note: old.map((mark) => mark.note).filter(Boolean).join("\n") || undefined,
    at: Date.now(),
  };
  return { added, marks: sorted([...marks.filter((mark) => !touches(mark)), added]) };
}

function textBetween(blocks: Block[], start: Place, end: Place): string {
  return blocks
    .slice(start.block, end.block + 1)
    .map(({ text }, i) => text.slice(i === 0 ? start.char : 0, start.block + i === end.block ? end.char : undefined))
    .join("\n");
}

/** Shu segmentda xatcho'p bo'lsa oladi, bo'lmasa qo'yadi. */
export function toggleBookmark(marks: Mark[], segment: Segment): Mark[] {
  const existing = marks.filter((mark) => isBookmarkIn(mark, segment));
  if (existing.length > 0) return marks.filter((mark) => !existing.includes(mark));
  const start = { block: segment.block, char: segment.at };
  return sorted([...marks, { kind: "bookmark", id: createMarkId(), start, text: segment.text.slice(0, 120), at: Date.now() }]);
}

export function isBookmarkIn(mark: Mark, segment: Segment): boolean {
  return (
    mark.kind === "bookmark" &&
    mark.start.block === segment.block &&
    mark.start.char >= segment.at &&
    mark.start.char < segment.at + Math.max(1, segment.text.length)
  );
}

/** Joyni kitob boshidan sanalgan harf raqamiga aylantiradi (progress chizig'i shuni ishlatadi). */
export function toOffset(segments: Segment[], place: Place): number {
  let low = 0;
  let high = segments.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const segment = segments[middle];
    if (comparePlaces({ block: segment.block, char: segment.at }, place) <= 0) low = middle;
    else high = middle - 1;
  }
  const segment = segments[low];
  if (!segment) return 0;
  return segment.start + Math.min(segment.text.length, Math.max(0, place.char - segment.at));
}

/** Segment ichidagi bo'laklar: qaysi qismi oddiy, qaysi qismi belgilangan, qidiruvda topilgan yoki hozir tanlangan. */
export type Piece = { text: string; mark?: Highlight; found?: boolean; selected?: boolean; starts?: boolean; ends?: boolean };

export function toPieces(segment: Segment, marks: Mark[], found: TextRange | null, selected: TextRange | null): Piece[] {
  const length = segment.text.length;
  /** Oraliqning shu segmentga tushgan qismi, segment boshidan sanab. */
  const clip = (range: { start: Place; end: Place }): [number, number] | null => {
    const place = (p: Place) => (p.block < segment.block ? 0 : p.block > segment.block ? length : p.char - segment.at);
    const from = Math.min(length, Math.max(0, place(range.start)));
    const to = Math.min(length, Math.max(0, place(range.end)));
    return to > from ? [from, to] : null;
  };

  const highlights = marks.flatMap((mark) => {
    const area = mark.kind === "highlight" ? clip(mark) : null;
    return area ? [{ mark: mark as Highlight, area }] : [];
  });
  const foundArea = found && clip(found);
  const selectedArea = selected && clip(selected);
  if (highlights.length === 0 && !foundArea && !selectedArea) return [{ text: segment.text }];

  const edges = [0, length, ...highlights.flatMap(({ area }) => area), ...(foundArea ?? []), ...(selectedArea ?? [])];
  const cuts = [...new Set(edges)].sort((a, b) => a - b);
  return cuts.slice(1).map((to, i) => {
    const from = cuts[i];
    const isIn = (area: [number, number] | null) => (area ? area[0] <= from && area[1] >= to : false);
    return {
      text: segment.text.slice(from, to),
      mark: highlights.find(({ area }) => isIn(area))?.mark,
      found: isIn(foundArea),
      selected: isIn(selectedArea),
      starts: isIn(selectedArea) && selected?.start.block === segment.block && selected.start.char === segment.at + from,
      ends: isIn(selectedArea) && selected?.end.block === segment.block && selected.end.char === segment.at + to,
    };
  });
}

function createMarkId(): string {
  return Math.random().toString(36).slice(2, 10);
}
