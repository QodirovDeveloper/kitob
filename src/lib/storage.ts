import type { Book, BookInfo } from "./types";

/**
 * Kitoblar va o'qish joyi shu qurilmada saqlanadi: matn IndexedDB da, progress localStorage da.
 * Keyin akkaunt qo'shilsa, shu fayldagi funksiyalarni serverga ulash kifoya, qolgan kod o'zgarmaydi.
 */
const DB_NAME = "reading-rain";
const STORE = "books";

/** Brauzer xotiraga ruxsat bermasa (masalan, maxfiy oyna), kitob hech bo'lmasa shu sahifada tursin. */
const memory = new Map<string, Book>();

export async function saveBook(book: Book): Promise<void> {
  memory.set(book.id, book);
  await run("readwrite", (store) => store.put(book)).catch(warn);
}

export async function getBook(id: string): Promise<Book | undefined> {
  return memory.get(id) ?? (await run<Book | undefined>("readonly", (store) => store.get(id)).catch(warn));
}

export async function deleteBook(id: string): Promise<void> {
  memory.delete(id);
  await run("readwrite", (store) => store.delete(id)).catch(warn);
  writeLocal(progressKey(id), null);
  writeLocal(`reading-rain:marks:${id}`, null);
}

export async function listBooks(): Promise<BookInfo[]> {
  const saved = (await run<Book[]>("readonly", (store) => store.getAll()).catch(warn)) ?? [];
  const books = new Map([...memory, ...saved.map((book) => [book.id, book] as const)]);
  return [...books.values()]
    .map(({ id, title, author, source, addedAt }) => ({ id, title, author, source, addedAt }))
    .sort((a, b) => lastOpened(b) - lastOpened(a));
}

export type Progress = {
  /** Kitob boshidan nechanchi harf. Shrift yoki ekran o'zgarsa ham to'g'ri qoladi. */
  offset: number;
  percent: number;
  at: number;
};

export function getProgress(id: string): Progress | undefined {
  return readLocal<Progress>(progressKey(id));
}

export function saveProgress(id: string, offset: number, percent: number) {
  writeLocal(progressKey(id), { offset, percent, at: Date.now() } satisfies Progress);
}

export function readLocal<T>(key: string): T | undefined {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeLocal(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Xotira yopiq yoki to'lgan: ilova saqlamasdan ishlayveradi.
  }
}

const progressKey = (id: string) => `reading-rain:progress:${id}`;
const lastOpened = (book: BookInfo) => getProgress(book.id)?.at ?? book.addedAt;

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        db.close();
        resolve(request.result as T);
      };
      transaction.onerror = transaction.onabort = () => {
        db.close();
        reject(transaction.error);
      };
    };
  });
}

function warn(error: unknown): undefined {
  console.warn("Saqlab bo'lmadi:", error);
}
