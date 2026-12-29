export type BookErrorCode =
  | "scanned" // PDF ichida matn yo'q, faqat rasm
  | "password" // PDF parol bilan himoyalangan
  | "drm" // EPUB himoyalangan (do'kondan olingan)
  | "empty" // matn topilmadi
  | "unsupported" // PDF, EPUB yoki TXT emas
  | "broken"; // faylni ochib bo'lmadi

/** Foydalanuvchiga tushunarli xabar ko'rsatish uchun sababli xato. */
export class BookError extends Error {
  constructor(readonly code: BookErrorCode) {
    super(code);
    this.name = "BookError";
  }
}
