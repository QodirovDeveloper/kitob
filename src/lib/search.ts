import type { TextRange } from "./marks";
import type { Block } from "./types";

export type SearchResult = TextRange & { before: string; after: string };

const LIMIT = 100;
const AROUND = 45;

/**
 * Kitob ichidan qidirish. Katta-kichik harf va tutuq belgisining turi farq qilmaydi:
 * "yomg'ir" deb yozilsa, "Yomg‘ir" ham, "yomgʻir" ham topiladi.
 */
export function searchBook(blocks: Block[], query: string): SearchResult[] {
  const wanted = fold(query.trim());
  if (wanted.length < 2) return [];

  const results: SearchResult[] = [];
  for (const [block, { text }] of blocks.entries()) {
    const folded = fold(text);
    for (let char = folded.indexOf(wanted); char >= 0; char = folded.indexOf(wanted, char + wanted.length)) {
      const end = char + wanted.length;
      results.push({
        start: { block, char },
        end: { block, char: end },
        text: text.slice(char, end),
        before: (char > AROUND ? "…" : "") + text.slice(Math.max(0, char - AROUND), char),
        after: text.slice(end, end + AROUND) + (end + AROUND < text.length ? "…" : ""),
      });
      if (results.length >= LIMIT) return results;
    }
  }
  return results;
}

/** Uzunlik o'zgarmaydi, shuning uchun topilgan joy asl matnda ham o'sha joy. */
function fold(text: string): string {
  const lower = text.toLowerCase();
  return (lower.length === text.length ? lower : text).replace(/[‘’ʻʼ`´]/g, "'").replace(/ё/g, "е");
}
