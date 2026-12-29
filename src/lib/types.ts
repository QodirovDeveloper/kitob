export type Block = {
  kind: "heading" | "text";
  text: string;
};

export type Chapter = {
  title: string;
  /** `Book.blocks` ichidagi indeks: bo'lim shu yerdan boshlanadi. */
  block: number;
};

/** Fayldan ajratib olingan toza matn. Parserlarning hammasi shuni qaytaradi. */
export type ParsedBook = {
  title: string;
  author?: string;
  blocks: Block[];
  chapters: Chapter[];
};

export type BookSource = "pdf" | "epub" | "text";

export type Book = ParsedBook & {
  id: string;
  source: BookSource;
  addedAt: number;
};

/** Ro'yxatda ko'rsatish uchun yengil variant (matnsiz). */
export type BookInfo = Pick<Book, "id" | "title" | "author" | "source" | "addedAt">;
