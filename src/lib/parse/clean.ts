import type { Block, Chapter } from "../types";

/** Ortiqcha bo'shliq va ko'rinmas belgilarni olib tashlaydi. */
export function cleanText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\u00AD/g, "") // yumshoq defis
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B\uFEFF]/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

const CHAPTER_WORD =
  "chapter|part|prologue|epilogue|глава|часть|пролог|эпилог|bob|qism|bo[‘'’ʻ`]lim|fasl|muqaddima|xotima|so[‘'’ʻ`]ngso[‘'’ʻ`]z|боб|қисм|бўлим|фасл|муқаддима|хотима|сўнгсўз";

const STARTS_WITH_WORD = new RegExp(`^(${CHAPTER_WORD})(?=$|[\\s.:\\d])`, "iu");
const NUMBER_THEN_WORD = new RegExp(`^(\\d{1,3}|[IVXLC]{1,7})\\s*[-–.]?\\s*(${CHAPTER_WORD})(?=$|[\\s.:])`, "iu");

/** "Chapter 3", "Глава 2", "1-bob", "II қисм" kabi qisqa satrlar. */
export function looksLikeChapter(text: string): boolean {
  if (text.length > 80 || /[,;]$/.test(text)) return false;
  return STARTS_WITH_WORD.test(text) || NUMBER_THEN_WORD.test(text);
}

/** Mundarijasi yo'q kitoblarda sarlavhalarning o'zi mundarija bo'ladi. */
export function chaptersFromHeadings(blocks: Block[]): Chapter[] {
  const chapters: Chapter[] = [];
  blocks.forEach((block, index) => {
    if (block.kind !== "heading") return;
    const previous = chapters.at(-1);
    // Ketma-ket kelgan sarlavhalar ("1-bob" + "Yomg'ir") bitta bo'lim.
    if (previous && previous.block === index - 1) {
      previous.title += ` · ${block.text}`;
      return;
    }
    chapters.push({ title: block.text, block: index });
  });
  return chapters;
}

export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() || name;
}
