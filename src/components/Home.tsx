"use client";

import { Loader2, Moon, Settings2, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { BookError, parseFile, parseText, type BookErrorCode } from "@/lib/parse";
import { SAMPLE_TEXT, SAMPLE_TITLE } from "@/lib/sample";
import { deleteBook, getBook, getProgress, listBooks, saveBook } from "@/lib/storage";
import type { Book, BookInfo, BookSource, ParsedBook } from "@/lib/types";
import { Brand } from "./Brand";
import { PasteSheet } from "./PasteSheet";
import { SettingsSheet } from "./SettingsSheet";
import { IconButton } from "./ui";

type Props = {
  onOpen: (book: Book) => void;
  /** Foydalanuvchi biror narsani bosdi: endi ovozni yoqish mumkin. */
  onInteract: () => void;
};

export function Home({ onOpen, onInteract }: Props) {
  const { t, night } = useSettings();
  const [books, setBooks] = useState<BookInfo[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<BookErrorCode | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sheet, setSheet] = useState<"paste" | "settings" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => listBooks().then(setBooks), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = async (parsed: ParsedBook, source: BookSource) => {
    const book: Book = { ...parsed, source, id: createId(), addedAt: Date.now() };
    await saveBook(book);
    onOpen(book);
  };

  const openFile = async (file: File | undefined) => {
    if (!file || loading) return;
    onInteract();
    setError(null);
    setLoading(file.name);
    try {
      const { source, ...parsed } = await parseFile(file);
      await add(parsed, source);
    } catch (reason) {
      setError(reason instanceof BookError ? reason.code : "broken");
    } finally {
      setLoading(null);
    }
  };

  const openSaved = async (id: string) => {
    onInteract();
    const book = await getBook(id);
    if (book) onOpen(book);
    else void refresh();
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void openFile(event.dataTransfer.files[0]);
  };

  return (
    <div
      className="appear absolute inset-0 overflow-y-auto"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {dragging && <div className="pointer-events-none fixed inset-3 z-10 rounded-2xl border-2 border-dashed border-white/60 bg-accent/15" />}

      <div className="behind-sheet mx-auto flex min-h-full max-w-lg flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10 transition-opacity">
        <header className="flex items-center">
          <Brand label={t.home} />
          <div className="ml-auto flex gap-1">
            <IconButton label={t.night} aria-pressed={night} onClick={() => updateSettings({ night: !night })}>
              <Moon className={night ? "text-amber-200" : ""} fill={night ? "currentColor" : "none"} />
            </IconButton>
            <IconButton label={t.settings} onClick={() => setSheet("settings")}>
              <Settings2 />
            </IconButton>
          </div>
        </header>

        <section className="mt-[16vh] flex sm:mt-[20vh] flex-col items-center text-center">
          <h1 className="text-2xl font-medium text-balance sm:text-3xl">{t.tagline}</h1>
          {loading ? (
            <div role="status" className="mt-8 flex max-w-full flex-col items-center gap-2 text-sm">
              <Loader2 className="size-5 animate-spin" />
              {t.loading}
              <span className="max-w-full truncate text-white/60">{loading}</span>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-7 flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-[15px] max-sm:h-13 max-sm:w-full max-sm:max-w-xs max-sm:text-base font-medium transition hover:brightness-110 active:scale-[0.98]"
              >
                <Upload className="size-[18px]" />
                {t.dropButton}
              </button>
              <p className="mt-3 text-[13px] text-white/65">{t.dropHint}</p>
              <div className="mt-4 flex w-full max-w-xs justify-center gap-2 text-sm text-white/80 max-sm:mt-5 max-sm:text-[15px]">
                <button type="button" onClick={() => setSheet("paste")} className="h-11 rounded-full px-3 hover:text-white max-sm:flex-1 max-sm:bg-white/10 sm:hover:underline">
                  {t.pasteButton}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInteract();
                    void add(parseText(SAMPLE_TEXT, SAMPLE_TITLE), "text");
                  }}
                  className="h-11 rounded-full px-3 hover:text-white max-sm:flex-1 max-sm:bg-white/10 sm:hover:underline"
                >
                  {t.sampleButton}
                </button>
              </div>
            </>
          )}
          <input
            ref={inputRef}
            id="book-file"
            type="file"
            hidden
            accept=".pdf,.epub,.txt,.md,application/pdf,application/epub+zip,text/plain"
            onChange={(event) => {
              void openFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </section>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-amber-950/75 px-4 py-3 text-center text-sm text-amber-50">
            {t.errors[error]}
          </p>
        )}

        {books.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-1 px-3 text-[13px] text-white/60">{t.library}</h2>
            <ul>
              {books.map((book) => (
                <BookRow key={book.id} book={book} onOpen={() => openSaved(book.id)} onDelete={() => deleteBook(book.id).then(refresh)} />
              ))}
            </ul>
          </section>
        )}
      </div>

      {sheet === "paste" && (
        <PasteSheet
          onClose={() => setSheet(null)}
          onSubmit={(text, title) => {
            onInteract();
            void add(parseText(text, title), "text");
          }}
        />
      )}
      {sheet === "settings" && <SettingsSheet onClose={() => setSheet(null)} />}
    </div>
  );
}

function BookRow({ book, onOpen, onDelete }: { book: BookInfo; onOpen: () => void; onDelete: () => void }) {
  const { t } = useSettings();
  const [asking, setAsking] = useState(false);
  const percent = Math.round(getProgress(book.id)?.percent ?? 0);

  return (
    <li className="flex items-center gap-1 rounded-xl pr-1 transition hover:bg-white/5">
      <button type="button" onClick={onOpen} className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-xl pl-3 text-left">
        <span className="flex-1 truncate text-[15px]">{book.title}</span>
        <span className="text-[13px] text-white/60 tabular-nums">{percent}%</span>
      </button>
      {asking ? (
        <button
          type="button"
          autoFocus
          onClick={onDelete}
          onBlur={() => setAsking(false)}
          className="h-9 rounded-full bg-red-600/85 px-3 text-[13px] font-medium"
        >
          {t.removeSure}
        </button>
      ) : (
        <IconButton label={`${t.remove}: ${book.title}`} onClick={() => setAsking(true)} className="text-white/45!">
          <Trash2 />
        </IconButton>
      )}
    </li>
  );
}

/** `crypto.randomUUID` faqat https da bor, telefondan lokal IP orqali ochilganda bo'lmaydi. */
function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
