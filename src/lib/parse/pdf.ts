import type { PDFDocumentProxy } from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api";
import type { Block, Chapter, ParsedBook } from "../types";
import { chaptersFromHeadings, cleanText, looksLikeChapter } from "./clean";
import { BookError } from "./errors";

/** PDF da abzas degan tushuncha yo'q, faqat joylashuvi bor bo'laklar. Ularni avval satrga yig'amiz. */
type Line = {
  text: string;
  x: number;
  end: number;
  y: number;
  size: number;
  page: number;
};

export async function parsePdf(bytes: Uint8Array, fallbackTitle: string): Promise<ParsedBook> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).href;

  const task = pdfjs.getDocument({ data: bytes });
  try {
    const pdf = await task.promise.catch((error: Error) => {
      throw error.name === "PasswordException" ? new BookError("password") : error;
    });

    const lines: Line[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      lines.push(...toLines(items.filter((item): item is TextItem => "str" in item), number));
      page.cleanup();
    }

    const letters = lines.reduce((sum, line) => sum + line.text.length, 0);
    // Skaner qilingan kitobda matn umuman bo'lmaydi yoki faqat sahifa raqamlari bo'ladi.
    if (letters < pdf.numPages * 12) throw new BookError("scanned");

    const { blocks, pageStart } = toBlocks(removeHeadersAndFooters(lines, pdf.numPages));
    if (blocks.length === 0) throw new BookError("scanned");

    const { info } = await pdf.getMetadata().catch(() => ({ info: {} as Record<string, unknown> }));
    const meta = info as { Title?: string; Author?: string };
    return {
      title: realName(meta.Title) ?? fallbackTitle,
      author: realName(meta.Author),
      blocks,
      chapters: (await chaptersFromOutline(pdf, blocks, pageStart)) ?? chaptersFromHeadings(blocks),
    };
  } finally {
    await task.destroy();
  }
}

type Piece = { text: string; x: number; width: number; y: number; size: number };

function toLines(items: TextItem[], page: number): Line[] {
  const rows: Piece[][] = [];
  for (const item of items) {
    const [a, b, , d, x, y] = item.transform as number[];
    if (!item.str || Math.abs(b) > Math.abs(a)) continue; // bo'sh yoki yonboshlagan (suv belgisi)
    const piece = { text: item.str, x, width: item.width, y, size: Math.abs(d) || item.height };
    const row = rows.at(-1);
    if (row && Math.abs(row[0].y - y) < Math.max(row[0].size, piece.size) * 0.5) row.push(piece);
    else rows.push([piece]);
  }

  return rows.flatMap((row) => {
    const pieces = row.filter((piece) => piece.text.trim()).sort((p, q) => p.x - q.x || q.width - p.width);
    if (pieces.length === 0) return [];
    const longest = pieces.reduce((best, piece) => (piece.text.length > best.text.length ? piece : best));
    return [{ ...joinPieces(pieces), y: longest.y, size: longest.size, page }];
  });
}

function joinPieces(pieces: Piece[]): Pick<Line, "text" | "x" | "end"> {
  let text = "";
  let end = pieces[0].x;
  for (const piece of pieces) {
    const { x, width, size } = piece;
    if (x < end - size) {
      // Ba'zi dasturlar tinish belgilarini harflar ustiga alohida chizadi. Bunday bo'lakni
      // joylashuviga qarab eng yaqin so'z oxiriga qo'yamiz.
      const near = ((x - pieces[0].x) / (end - pieces[0].x)) * text.length;
      const ends = [...text.matchAll(/\S(?=\s|$)/g)].map((match) => match.index + 1);
      const at = ends.reduce((best, i) => (Math.abs(i - near) < Math.abs(best - near) ? i : best), text.length);
      text = text.slice(0, at) + piece.text.trim() + text.slice(at);
      continue;
    }
    const needsSpace = text && x - end > size * 0.18 && !/\s$/.test(text) && !/^\s/.test(piece.text);
    text += (needsSpace ? " " : "") + piece.text;
    end = Math.max(end, x + width);
  }
  return { text: text.trim(), x: pieces[0].x, end };
}

/** Har sahifada takrorlanadigan yozuvlar va sahifa raqamlari o'qishga xalal beradi. */
function removeHeadersAndFooters(lines: Line[], pageCount: number): Line[] {
  if (pageCount < 2) return lines;
  const pages = groupByPage(lines);
  const edges: Line[] = [];
  for (const pageLines of pages.values()) {
    const sorted = [...pageLines].sort((a, b) => b.y - a.y);
    edges.push(...new Set([sorted[0], sorted.at(-1)!]));
  }

  const shape = (line: Line) => line.text.replace(/\d+/g, "#").toLowerCase();
  const counts = new Map<string, number>();
  for (const line of edges) counts.set(shape(line), (counts.get(shape(line)) ?? 0) + 1);

  const isPageNumber = (text: string) => /^[-–—.\s]*(\d{1,4}|[ivxlc]{1,7})[-–—.\s]*$/i.test(text);
  const repeated = Math.max(3, pageCount * 0.15);
  const drop = new Set(edges.filter((line) => isPageNumber(line.text) || counts.get(shape(line))! >= repeated));
  return lines.filter((line) => !drop.has(line));
}

function groupByPage(lines: Line[]): Map<number, Line[]> {
  const pages = new Map<number, Line[]>();
  for (const line of lines) pages.set(line.page, [...(pages.get(line.page) ?? []), line]);
  return pages;
}

/** Satrlarni abzaslarga yig'adi: oraliq, chekinish, harf o'lchami va qisqa oxirgi satrga qarab. */
function toBlocks(lines: Line[]): { blocks: Block[]; pageStart: Map<number, number> } {
  const bodySize = mostCommon(lines.map((line) => [Math.round(line.size * 2) / 2, line.text.length]));
  const body = lines.filter((line) => Math.abs(line.size - bodySize) < bodySize * 0.1);
  const left = mostCommon(body.map((line) => [Math.round(line.x), line.text.length]));
  const right = percentile(body.map((line) => line.end), 0.9);
  const gaps = body.slice(1).map((line, i) => (line.page === body[i].page ? body[i].y - line.y : 0));
  const leading = percentile(gaps.filter((gap) => gap > 0), 0.5) || bodySize * 1.3;

  const isHeading = (line: Line) =>
    line.text.length < 120 && (line.size > bodySize * 1.15 || (looksLikeChapter(line.text) && line.end < right - bodySize * 3));

  const blocks: Block[] = [];
  const pageStart = new Map<number, number>();
  let previous: Line | undefined;

  for (const line of lines) {
    const kind = isHeading(line) ? "heading" : "text";
    const current = blocks.at(-1);
    const startsNew = !previous || !current || current.kind !== kind || isBreak(previous, line, kind);
    if (startsNew) blocks.push({ kind, text: line.text });
    else current.text = joinLines(current.text, line.text);

    if (!pageStart.has(line.page)) pageStart.set(line.page, blocks.length - 1);
    previous = line;
  }

  function isBreak(prev: Line, line: Line, kind: Block["kind"]): boolean {
    const gap = prev.y - line.y;
    if (Math.abs(prev.size - line.size) > prev.size * 0.12) return true;
    if (kind === "heading") return prev.page !== line.page || gap > line.size * 1.9 || gap < 0;

    const indented = line.x > left + bodySize * 0.8 && line.x < left + bodySize * 5 && prev.x <= left + bodySize * 0.5;
    const endsSentence = /[.!?…:»”"')]$/.test(prev.text);
    if (prev.page !== line.page || gap < 0) return indented || (endsSentence && prev.end < right - bodySize * 2);

    const shortLine = prev.end < right - (right - left) * 0.12;
    return gap > leading * 1.35 || indented || (shortLine && endsSentence);
  }

  return {
    blocks: blocks.map((block) => ({ ...block, text: cleanText(block.text) })),
    pageStart,
  };
}

/** Satr oxirida bo'g'in ko'chirilgan bo'lsa ("ki-" + "tob"), so'zni qayta ulaydi. */
function joinLines(text: string, next: string): string {
  if (text.endsWith("\u00AD")) return text.slice(0, -1) + next;
  if (/\p{L}-$/u.test(text) && /^\p{Ll}/u.test(next)) return text.slice(0, -1) + next;
  return `${text} ${next}`;
}

/** PDF ichidagi tayyor mundarija (bookmarks). */
async function chaptersFromOutline(
  pdf: PDFDocumentProxy,
  blocks: Block[],
  pageStart: Map<number, number>,
): Promise<Chapter[] | undefined> {
  const outline = await pdf.getOutline().catch(() => null);
  if (!outline?.length) return undefined;

  const chapters: Chapter[] = [];
  for (const item of outline) {
    try {
      const dest = typeof item.dest === "string" ? await pdf.getDestination(item.dest) : item.dest;
      if (!dest) continue;
      const page = (typeof dest[0] === "number" ? dest[0] : await pdf.getPageIndex(dest[0])) + 1;
      const from = nearestStart(pageStart, page);
      if (from === undefined) continue;
      const title = cleanText(item.title);
      const until = nearestStart(pageStart, page + 1) ?? blocks.length;
      const exact = blocks.findIndex((b, i) => i >= from && i <= until && sameText(b.text, title));
      chapters.push({ title, block: exact >= 0 ? exact : from });
    } catch {
      // Buzilgan havola: shu bandni tashlab ketamiz.
    }
  }
  chapters.sort((a, b) => a.block - b.block);
  return chapters.length > 1 ? chapters : undefined;
}

function nearestStart(pageStart: Map<number, number>, page: number): number | undefined {
  const last = Math.max(...pageStart.keys());
  for (let p = page; p <= last; p++) if (pageStart.has(p)) return pageStart.get(p);
  return undefined;
}

function sameText(a: string, b: string): boolean {
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return plain(a) !== "" && plain(a) === plain(b);
}

function realName(title: string | undefined): string | undefined {
  const text = cleanText(title ?? "");
  const isJunk = text.length < 2 || /^(microsoft word|untitled|\(?anonymous\)?$|без имени|документ\d*$)/i.test(text) || /\.\w{2,4}$/.test(text);
  return isJunk ? undefined : text;
}

/** Eng ko'p uchragan qiymat, og'irligi (harflar soni) bilan. */
function mostCommon(pairs: [value: number, weight: number][]): number {
  const totals = new Map<number, number>();
  for (const [value, weight] of pairs) totals.set(value, (totals.get(value) ?? 0) + weight);
  return [...totals].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

function percentile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
}
