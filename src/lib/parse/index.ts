import type { BookSource, ParsedBook } from "../types";
import { titleFromFileName } from "./clean";
import { BookError } from "./errors";
import { decodeText, parseText } from "./text";

export { BookError, type BookErrorCode } from "./errors";
export { parseText } from "./text";

/**
 * Faylni o'qib, matnini ajratib beradi. Hammasi brauzerda bo'ladi, fayl hech qayerga ketmaydi.
 * PDF va EPUB kutubxonalari og'ir, shuning uchun faqat kerak bo'lganda yuklanadi.
 */
export async function parseFile(file: File): Promise<ParsedBook & { source: BookSource }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const source = detectSource(bytes, file.name);
  const fallbackTitle = titleFromFileName(file.name);

  try {
    if (source === "pdf") {
      const { parsePdf } = await import("./pdf");
      return { source, ...(await parsePdf(bytes, fallbackTitle)) };
    }
    if (source === "epub") {
      const { parseEpub } = await import("./epub");
      return { source, ...parseEpub(bytes, fallbackTitle) };
    }
    return { source, ...parseText(decodeText(bytes), fallbackTitle) };
  } catch (error) {
    if (error instanceof BookError) throw error;
    console.error(error);
    throw new BookError("broken");
  }
}

/** Kengaytma yolg'on bo'lishi mumkin, shuning uchun avval faylning birinchi baytlariga qaraymiz. */
function detectSource(bytes: Uint8Array, name: string): BookSource {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  if (head.includes("%PDF-")) return "pdf";
  if (head.startsWith("PK") && (/\.epub$/i.test(name) || head.includes("application/epub+zip"))) return "epub";
  if (/\.(txt|md)$/i.test(name)) return "text";
  throw new BookError("unsupported");
}
