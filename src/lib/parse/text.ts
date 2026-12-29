import type { Block, ParsedBook } from "../types";
import { chaptersFromHeadings, cleanText, looksLikeChapter } from "./clean";
import { BookError } from "./errors";

/** TXT fayl baytlarini matnga aylantiradi. Eski kirill fayllar windows-1251 bo'ladi. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1251").decode(bytes);
  }
}

export function parseText(raw: string, title?: string): ParsedBook {
  const paragraphs = splitParagraphs(raw.replace(/\r\n?/g, "\n"));
  if (paragraphs.length === 0) throw new BookError("empty");

  const blocks: Block[] = paragraphs.map((text, index) => {
    const markdown = /^#{1,4}\s+(.+)$/.exec(text);
    if (markdown) return { kind: "heading", text: markdown[1] };
    return { kind: isHeading(text, index, paragraphs) ? "heading" : "text", text };
  });

  const firstHeading = blocks[0].kind === "heading" ? blocks[0].text : undefined;
  return {
    title: title?.trim() || firstHeading || shorten(blocks[0].text),
    blocks,
    chapters: chaptersFromHeadings(blocks),
  };
}

function splitParagraphs(raw: string): string[] {
  const hasBlankLines = /\n[^\S\n]*\n/.test(raw.trim());
  if (!hasBlankLines) return raw.split("\n").map(cleanText).filter(Boolean);

  return raw
    .split(/\n(?:[^\S\n]*\n)+/)
    .map((part) => {
      const lines = part.split("\n").filter((line) => line.trim());
      // Qatorlari bir xil uzunlikda kesilgan matn (Gutenberg uslubi) bitta abzasga yig'iladi,
      // qisqa qatorlar esa she'r bo'lishi mumkin, ular o'z holicha qoladi.
      const longest = Math.max(0, ...lines.map((line) => line.length));
      const isWrapped = longest > 55 && lines.slice(0, -1).every((line) => line.length > longest * 0.6);
      return cleanText(lines.join(isWrapped ? " " : "\n"));
    })
    .filter(Boolean);
}

function isHeading(text: string, index: number, all: string[]): boolean {
  if (index === all.length - 1 || text.includes("\n")) return false;
  if (looksLikeChapter(text)) return true;
  const short = text.length <= 70 && !/[.!?…,;:]$/.test(text) && !/^[-–—"«“]/.test(text);
  if (!short) return false;
  const isUpper = text === text.toUpperCase() && text !== text.toLowerCase();
  return index === 0 || isUpper;
}

function shorten(text: string): string {
  const line = text.split("\n")[0];
  return line.length <= 48 ? line : `${line.slice(0, 48).replace(/\s+\S*$/, "")}…`;
}
