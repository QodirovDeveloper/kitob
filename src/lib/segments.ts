import type { Block } from "./types";

/**
 * Ekranda yoritiladigan eng kichik bo'lak. Uzun abzas bir necha segmentga bo'linadi,
 * aks holda butun ekran bir xil yorqin bo'lib, qayerda o'qiyotganing bilinmay qoladi.
 */
export type Segment = {
  kind: Block["kind"];
  text: string;
  block: number;
  /** Shu abzasning davomi: oldidagi oraliq kichikroq bo'ladi. */
  continued: boolean;
  /** Segment abzasning nechanchi harfidan boshlanadi. */
  at: number;
  /** Kitob boshidan shu segmentgacha bo'lgan harflar soni. */
  start: number;
};

const MAX_LENGTH = 240;

export function toSegments(blocks: Block[]): Segment[] {
  const segments: Segment[] = [];
  let start = 0;
  blocks.forEach((block, index) => {
    const parts = block.kind === "heading" ? [block.text] : splitLong(block.text);
    let cursor = 0;
    parts.forEach((text, part) => {
      const at = Math.max(cursor, block.text.indexOf(text, cursor));
      segments.push({ kind: block.kind, text, block: index, continued: part > 0, at, start });
      cursor = at + text.length;
      start += text.length;
    });
  });
  return segments;
}

export function totalLength(segments: Segment[]): number {
  const last = segments.at(-1);
  return last ? last.start + last.text.length : 0;
}

/** Harf o'rniga mos segmentni topadi (ikkilik qidiruv). */
export function segmentAt(segments: Segment[], offset: number): number {
  let low = 0;
  let high = segments.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (segments[middle].start <= offset) low = middle;
    else high = middle - 1;
  }
  return low;
}

function splitLong(text: string): string[] {
  if (text.length <= MAX_LENGTH * 1.3) return [text];

  if (text.includes("\n")) return splitVerse(text);

  // Gap oxirida bo'lamiz; gapning o'zi juda uzun bo'lsa, vergulda yoki so'z orasida.
  const sentences = text.split(/(?<=[.!?…]["'»”’)]*)\s+(?=[^\p{Ll}])/u).flatMap(splitSentence);
  const parts: string[] = [];
  for (const sentence of sentences) {
    const last = parts.at(-1);
    if (last !== undefined && last.length + sentence.length < MAX_LENGTH) parts[parts.length - 1] = `${last} ${sentence}`;
    else parts.push(sentence);
  }
  return parts;
}

function splitSentence(sentence: string): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > MAX_LENGTH * 1.5) {
    const slice = rest.slice(0, MAX_LENGTH);
    const comma = Math.max(...[", ", "; ", ": ", " – ", " — "].map((mark) => slice.lastIndexOf(mark)));
    const cut = comma > MAX_LENGTH * 0.4 ? comma + 1 : slice.lastIndexOf(" ");
    if (cut <= 0) break;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return [...parts, rest];
}

/** She'r: qatorlar buzilmaydi, faqat to'rttadan guruhlanadi. */
function splitVerse(text: string): string[] {
  const lines = text.split("\n");
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i += 4) parts.push(lines.slice(i, i + 4).join("\n"));
  return parts;
}
